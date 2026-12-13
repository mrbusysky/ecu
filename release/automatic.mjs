import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest, safe } from '../cli/files.mjs';
import { REPO } from '../cli/version.mjs';
import { github, verify, reviewNotes, requireCI } from './gates.mjs';
import { archiveName, check, generatedMetadata, releaseEdits, releasePaths } from './metadata.mjs';
import { draftNotes } from './plan.mjs';
import { history, reader } from './history.mjs';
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

function promotionHistory(git, parent) {
  const head = git('rev-parse', '--verify', 'HEAD^2').trim();
  const [tip, dev, extra] = git('rev-list', '--parents', '-1', head).trim().split(' ');
  if (
    tip !== head ||
    extra ||
    !dev ||
    git('merge-base', parent, dev).trim() !== parent ||
    git('rev-parse', 'HEAD^{tree}').trim() !== git('rev-parse', 'HEAD^2^{tree}').trim()
  )
    throw new Error('Unexpected promotion history or merge tree');
  return { head, dev };
}

function requirePull(candidates, sha, parent, v, git) {
  const { head, dev } = promotionHistory(git, parent);
  const { title, marker } = promotionDetails(v, dev, parent);
  const [pr] = candidates;
  if (
    candidates.length !== 1 ||
    !pr.merged_at ||
    pr.merge_commit_sha !== sha ||
    pr.base?.ref !== 'main' ||
    pr.base.repo?.full_name !== REPO ||
    pr.head.repo?.full_name !== REPO ||
    pr.user?.login !== 'github-actions[bot]' ||
    pr.head.sha !== head ||
    pr.title !== title ||
    !pr.body?.includes(marker)
  )
    throw new Error('Expected the merged bot release PR for the previous main revision');
  return dev;
}

// A workflow_run receives the default branch tip. Never check out upstream PR code.
async function inspectPromotion({ env, run, v, root, git, api }) {
  const sha = env.GITHUB_SHA;
  requireRun(env, run, sha);
  if (git('rev-parse', '--verify', 'HEAD').trim() !== sha || (await api('branches/main')).commit.sha !== sha)
    throw new Error('The main tip changed since CI');
  const pulls = await api('commits/' + sha + '/pulls');
  const candidates = pulls.filter((pr) => pr.head?.ref === 'automation/ecu-release');
  if (!candidates.length) return null;
  const parent = git('rev-parse', '--verify', 'HEAD^1').trim();
  const dev = requirePull(candidates, sha, parent, v, git);
  const commit = await api('commits/' + candidates[0].head.sha);
  if (commit.author?.login !== 'github-actions[bot]' || !commit.commit.verification.verified)
    throw new Error('Expected verified bot metadata commit');
  const current = (await api('branches/dev')).commit.sha;
  if (current !== dev && current !== sha && git('merge-base', sha, current).trim() !== sha)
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
  return { tag: 'v' + v, dev, plan };
}

export async function inspect(input) {
  return (await inspectPromotion(input))?.tag ?? null;
}

// Only the read-only candidate job can attest the release delta. Replay the signed
// commit's UTC date so a later review or rerun produces the same changelog.
export function matchesReleaseEdits({ root, git, v }, { dev, plan }) {
  if (!/^[a-f0-9]{40}$/.test(dev) || plan.next !== v) return false;
  const time = Number(git('show', '-s', '--format=%ct', 'HEAD^2').trim());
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
  return hash;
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
      if (eligible) fs.appendFileSync(env.GITHUB_OUTPUT, 'sync_base=' + promotion.dev + '\n');
      else
        fs.appendFileSync(
          env.GITHUB_STEP_SUMMARY,
          'Release metadata could not be reproduced. Review the return sync manually.\n',
        );
    }
    fs.appendFileSync(env.GITHUB_OUTPUT, 'tag=' + (tag ?? '') + '\n');
    fs.appendFileSync(
      env.GITHUB_STEP_SUMMARY,
      tag
        ? 'Release PR verified for ' + tag + '.\n'
        : 'No merged ECU release PR on this revision. No tag or release requested.\n',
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
