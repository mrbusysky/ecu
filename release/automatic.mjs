import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest, safe } from '../cli/files.mjs';
import { newer, REPO } from '../cli/version.mjs';
import { currentRun, github, verify, reviewNotes, requireCI } from './gates.mjs';
import { archiveName, check, generatedMetadata, releaseEdits, releasePaths } from './metadata.mjs';
import { draftNotes } from './plan.mjs';
import { history, reader } from './history.mjs';
import { checkPromotion, verifiedPreparation } from './branches.mjs';
import { promotionDetails } from './promotion.mjs';
import { recommend } from './bump.mjs';

function requireRun(env, run, sha) {
  if (
    env.GITHUB_ACTIONS !== 'true' ||
    env.GITHUB_EVENT_NAME !== 'workflow_run' ||
    env.GITHUB_REPOSITORY !== REPO ||
    env.GITHUB_REF !== 'refs/heads/main' ||
    env.ECU_AUTO_RELEASE_ENABLED !== 'true' ||
    !/^[a-f0-9]{40}$/.test(sha) ||
    run?.event !== 'push' ||
    run.head_branch !== 'main' ||
    run.head_repository?.full_name !== REPO ||
    run.head_sha !== sha ||
    run.path !== '.github/workflows/ci.yml' ||
    run.status !== 'completed' ||
    run.conclusion !== 'success'
  )
    throw new Error('Expected successful main CI with automation enabled');
}

function requirePull(candidates, sha, parent, v, git) {
  const head = git('rev-parse', '--verify', 'HEAD^2').trim();
  if (
    git('rev-list', '--parents', '-1', sha).trim() !== [sha, parent, head].join(' ') ||
    git('merge-base', parent, head).trim() !== parent ||
    git('rev-parse', 'HEAD^{tree}').trim() !== git('rev-parse', 'HEAD^2^{tree}').trim()
  )
    throw new Error('Unexpected promotion history or merge tree');
  const [pr] = candidates;
  if (candidates.length !== 1 || !pr.merged_at || pr.merge_commit_sha !== sha)
    throw new Error('Expected exactly one merged release PR');
  checkPromotion(pr, head, parent, promotionDetails(v, head, parent, 'main'));
  return head;
}

// A workflow_run receives the default branch tip. Never check out upstream PR code.
async function inspectPromotion({ env, run, v, root, git, api }) {
  const sha = env.GITHUB_SHA;
  requireRun(env, run, sha);
  if (git('rev-parse', '--verify', 'HEAD').trim() !== sha || (await api('branches/main')).commit.sha !== sha)
    throw new Error('The main tip changed since CI');
  const pulls = await api('commits/' + sha + '/pulls');
  const candidates = pulls.filter(
    (pr) => pr.user?.login === 'github-actions[bot]' || pr.body?.includes('Prepare ECU ' + v + ' from dev '),
  );
  if (!candidates.length) return null;
  const parent = git('rev-parse', '--verify', 'HEAD^1').trim();
  const promoted = requirePull(candidates, sha, parent, v, git);
  const { source: dev, metadata, next } = await verifiedPreparation(promoted, parent, api);
  if (next !== v) throw new Error('Prepared version differs from promotion');
  const current = (await api('branches/dev')).commit.sha;
  if (current !== promoted && current !== sha && git('merge-base', sha, current).trim() !== sha)
    throw new Error('Stale promotion. Reconcile dev and main before publishing.');
  const paths = git('diff', '--no-renames', '--name-only', dev, sha, '--').trim().split('\n');
  const allowed = releasePaths(v);
  if (paths.length !== allowed.size || paths.some((file) => !allowed.has(file)))
    throw new Error('Unexpected release paths');
  const previous = JSON.parse(git('show', parent + ':package.json')).version;
  const { commits } = history(previous, git, undefined, dev);
  const plan = recommend(previous, commits);
  if (!plan.ready || plan.next !== v) throw new Error('Version differs from the reviewed recommendation');
  reviewNotes(root, v);
  return { tag: 'v' + v, dev, metadata, promoted, plan };
}

export async function inspect(input) {
  return (await inspectPromotion(input))?.tag ?? null;
}

// Only the read-only candidate job can attest the release delta. Replay the signed
// commit's UTC date so a later review or rerun produces the same changelog.
export function matchesReleaseEdits({ root, git, v }, { dev, metadata, plan }) {
  if (!/^[a-f0-9]{40}$/.test(dev) || plan.next !== v) return false;
  const time = Number(git('show', '-s', '--format=%ct', metadata).trim());
  const date = new Date(time * 1000).toISOString().slice(0, 10);
  const edits = releaseEdits((name) => git('show', dev + ':' + name), plan.current, v, draftNotes(plan), date);
  for (const { path, content } of generatedMetadata(root)) edits.set(path, content);
  const paths = releasePaths(v);
  const delta = git('diff', '--raw', '--no-renames', dev, 'HEAD', '--').trim().split('\n');
  if (delta.length !== paths.size) return false;
  return delta.every((line) => {
    const [info, name] = line.split('\t');
    if (!paths.delete(name) || !edits.has(name)) return false;
    const [from, to, , , status] = info.split(' ');
    const added = name === 'docs/releases/' + v + '.md';
    return (
      from === (added ? ':000000' : ':100644') &&
      to === '100644' &&
      status === (added ? 'A' : 'M') &&
      fs.readFileSync(safe(root, name)).equals(Buffer.from(edits.get(name)))
    );
  });
}

export async function guard(input) {
  const { env, root, api, v } = input;
  const tag = await inspect(input);
  if (!tag || tag !== env.RELEASE_TAG) throw new Error('No matching release tag proposal');
  const name = archiveName(v);
  const hash = digest(fs.readFileSync(path.join(root, 'dist', name)));
  const sums = fs.readFileSync(path.join(root, 'dist/SHA256SUMS'), 'utf8');
  if (env.ARCHIVE_SHA !== hash || sums !== hash + '  ' + name + '\n')
    throw new Error('Unexpected archive or checksum manifest');
  if ((await api('git/ref/tags/' + tag, true)) === null) {
    await requireCI(env.GITHUB_SHA, api);
    return 'create';
  }
  await verify(v, api, env, root);
  return 'resume';
}

// Select the immutable artifact produced by the triggering main CI run only.
export async function testedArchive(run, api) {
  if (!Number.isSafeInteger(run.id) || run.id < 1) throw new Error('Missing CI run ID');
  const result = await api('actions/runs/' + run.id + '/artifacts?per_page=100');
  const matches = result.artifacts.filter((a) => a.name.startsWith('ecu-package-'));
  const [artifact] = matches;
  const hash = /^ecu-package-([a-f0-9]{64})$/.exec(artifact?.name)?.[1];
  if (
    result.total_count !== result.artifacts.length ||
    matches.length !== 1 ||
    !hash ||
    artifact.expired ||
    artifact.workflow_run?.head_sha !== run.head_sha ||
    artifact.workflow_run?.id !== run.id
  )
    throw new Error('Missing, expired or ambiguous tested CI archive');
  if ((await currentRun(run.head_sha, api)).id !== run.id)
    throw new Error('A newer main CI run replaced this tested archive');
  return hash;
}

// This lookup only informs the summary. Report a failure as unknown, never as a missing release.
async function releaseState(tag, api) {
  try {
    const release = await api('releases/tags/' + tag, true);
    if (release === null) return { state: 'absent', text: 'GitHub release ' + tag + ' is not published.' };
    if (release?.tag_name !== tag || release.draft !== false) throw new Error('unexpected release data');
    return { state: 'published', text: 'GitHub release ' + tag + ' is already published.' };
  } catch (error) {
    const reason = error.message.split('\n')[0];
    return { state: 'unknown', text: 'GitHub release ' + tag + ' state is unknown (' + reason + ').' };
  }
}

// Explain a missing bot promotion. This never authorizes a tag, even for a version change.
async function explainSkip({ env, run, v, git, api }) {
  const sha = env.GITHUB_SHA;
  const parent = git('rev-parse', '--verify', 'HEAD^1').trim();
  const previous = JSON.parse(git('show', parent + ':package.json')).version;
  const { state, text } = await releaseState('v' + v, api);
  const change = 'Version changed from ' + previous + ' to ' + v + ' at ' + sha + '.';
  let reason;
  if (previous === v) {
    reason = 'Ordinary maintenance. Version ' + v + ' is unchanged at ' + sha + '.';
    if (state === 'absent') reason += ' An earlier release may be outstanding. See docs/releases.md.';
  } else if (state === 'published') reason = change + ' No further GitHub release is needed.';
  else if (!newer(v, previous)) reason = change + ' It moved backward, so review main before any release.';
  else
    reason =
      'Pending manual release. ' +
      change +
      ' The release bot did not prepare it, so nothing was published. Follow the recovery steps in docs/releases.md.';
  return [
    'No merged ECU release PR from the release bot on this revision. No tag or release requested.',
    reason,
    text + ' npm was not checked here.',
    'Main CI: https://github.com/' + REPO + '/actions/runs/' + run.id,
  ]
    .map((line) => '- ' + line + '\n')
    .join('');
}

export async function runAutomation(mode, input) {
  const { env } = input;
  if (mode === 'guard') {
    const state = await guard(input);
    fs.appendFileSync(env.GITHUB_OUTPUT, 'state=' + state + '\n');
  } else if (mode === 'detect') {
    const promotion = await inspectPromotion(input);
    const tag = promotion?.tag;
    if (tag) {
      const hash = await testedArchive(input.run, input.api);
      fs.appendFileSync(env.GITHUB_OUTPUT, 'sha=' + hash + '\n');
      // A mismatch keeps the return PR manual without interrupting an approved release.
      let eligible;
      try {
        eligible = matchesReleaseEdits(input, promotion);
      } catch {
        eligible = false;
      }
      if (eligible) fs.appendFileSync(env.GITHUB_OUTPUT, 'sync_base=' + promotion.promoted + '\n');
      else
        fs.appendFileSync(
          env.GITHUB_STEP_SUMMARY,
          'Release metadata could not be reproduced. Review the return sync manually.\n',
        );
    }
    fs.appendFileSync(env.GITHUB_OUTPUT, 'tag=' + (tag ?? '') + '\n');
    fs.appendFileSync(
      env.GITHUB_STEP_SUMMARY,
      tag ? 'Release PR verified for ' + tag + '.\n' : await explainSkip(input),
    );
  } else throw new Error('Expected detect or guard');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.cwd();
  const env = process.env;
  const run = JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH, 'utf8')).workflow_run;
  const input = { env, run, v: check(root), root, git: reader(root), api: github };
  await runAutomation(process.argv[2], input);
}
