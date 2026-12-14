import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { REPO, version } from '../cli/version.mjs';
import { safe } from '../cli/files.mjs';
import { findOnPath } from '../scripts/lib/which.mjs';
import { github } from './gates.mjs';
import { reader } from './history.mjs';
import { releasePaths } from './metadata.mjs';
import { planRelease } from './plan.mjs';

const branch = 'automation/ecu-release';
const ref = 'refs/heads/' + branch;
const shaPattern = /^[0-9a-f]{40}$/;

export function promotionDetails(next, dev, main, target = 'dev') {
  if (!shaPattern.test(dev) || !shaPattern.test(main)) throw new Error('Invalid promotion revisions');
  const title = 'chore: release ECU ' + version(next);
  const marker = 'Prepare ECU ' + next + ' from dev ' + dev + ' onto main ' + main + '.';
  const body = [
    '## What this changes',
    '',
    marker,
    '',
    target === 'main'
      ? 'Review all dev changes. Merging approves signing and publication after main CI when enabled. npm has separate controls.'
      : 'Review the version files and release notes. Merging into dev opens a separate dev to main PR when enabled.',
    'Use **Create a merge commit**. Check that both branches are current.',
    '',
    '## Tested with',
    '',
    'Release planning and metadata validation. Approve workflows if prompted and wait for all PR checks.',
  ].join('\n');
  return { title, marker, body };
}

export function additions(root, next) {
  return [...releasePaths(next)].map((name) => ({
    path: name,
    contents: fs.readFileSync(safe(root, name)).toString('base64'),
  }));
}

// Create a GitHub-signed commit directly on the dev snapshot. The public PR
// branch never points at an intermediate tree with an unprepared version.
async function signedCommit(temp, dev, title, files, request) {
  const response = await request('graphql', {
    query:
      'mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid } } }',
    variables: {
      input: {
        branch: { repositoryNameWithOwner: REPO, branchName: temp },
        expectedHeadOid: dev,
        message: { headline: title },
        fileChanges: { additions: files },
      },
    },
  });
  const head = response.data?.createCommitOnBranch?.commit?.oid;
  if (!shaPattern.test(head)) throw new Error('Missing signed promotion commit');
  return head;
}

export async function request(route, data, method = 'POST', token = process.env.GH_TOKEN) {
  const url = 'https://api.github.com/' + (route === 'graphql' ? route : 'repos/' + REPO + '/' + route);
  const response = await fetch(url, {
    method,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(30000),
    redirect: 'error',
  });
  if (!response.ok) throw new Error('Promotion request failed for ' + route + ' (' + response.status + ')');
  return response.json();
}

export async function ensureCurrent(api, dev, main) {
  if ((await api('branches/dev')).commit.sha !== dev || (await api('branches/main')).commit.sha !== main)
    throw new Error('Branches changed. Re-run planning on the latest dev after syncing main.');
}

async function openPromotion(api, old) {
  const pulls = await api('pulls?state=open&head=mrbusysky:' + branch);
  const [pr] = pulls;
  if (
    pulls.length > 1 ||
    (pr &&
      (pr.user?.login !== 'github-actions[bot]' ||
        pr.base?.ref !== 'dev' ||
        pr.head?.ref !== branch ||
        pr.head?.sha !== old ||
        pr.head?.repo?.full_name !== REPO))
  )
    throw new Error('Unexpected promotion PR or head');
  return pr;
}

export async function promote({ api, write, git, publish, main, dev, files, next, temp }) {
  await ensureCurrent(api, dev, main);
  if (git('merge-base', main, dev).trim() !== main) throw new Error('Sync main into dev before promotion');
  const old = git('for-each-ref', '--format=%(objectname)', 'refs/remotes/origin/' + branch).trim();
  const pr = await openPromotion(api, old);
  const { title, body, marker } = promotionDetails(next, dev, main);
  if (old && git('merge-base', main, old).trim() !== old) {
    const commit = await api('commits/' + old);
    if (!commit.commit.verification.verified || commit.author?.login !== 'github-actions[bot]')
      throw new Error('Unexpected promotion branch author');
    // A retry must not invalidate reviews or restart CI for the same signed proposal.
    if (
      pr?.base.sha === dev &&
      pr.title === title &&
      pr.body?.includes(marker) &&
      commit.sha === old &&
      commit.commit.message === title &&
      commit.parents?.length === 1 &&
      commit.parents[0].sha === dev &&
      files.length === releasePaths(next).size &&
      files.every((file) => Buffer.from(git('show', old + ':' + file.path)).toString('base64') === file.contents)
    )
      return pr;
  }
  await write('git/refs', { ref: 'refs/heads/' + temp, sha: dev });
  let head = dev;
  try {
    head = await signedCommit(temp, dev, title, files, write);
    await ensureCurrent(api, dev, main);
    publish({ temp, head, old, dev, next });
  } finally {
    publish({ temp, head, cleanup: true });
  }
  if (pr) return write('pulls/' + pr.number, { title, body }, 'PATCH');
  return write('pulls', { title, body, head: branch, base: 'dev', draft: false });
}

function publisher(root) {
  const executable = findOnPath('git');
  const git = (...args) =>
    execFileSync(executable, ['-c', 'credential.helper=!gh auth git-credential', ...args], {
      cwd: root,
      timeout: 60000,
      encoding: 'utf8',
      windowsHide: true,
    });
  return (input) => updateRef(git, input);
}

export function updateRef(git, { temp, head, old, dev, next, cleanup }) {
  const staging = 'refs/heads/' + temp;
  if (cleanup) return git('push', '--force-with-lease=' + staging + ':' + head, 'origin', ':' + staging);
  git('fetch', '--no-tags', 'origin', staging);
  const parents = git('rev-list', '--parents', '-1', head).trim();
  const files = git('diff', '--no-renames', '--name-only', dev, head).trim().split('\n');
  const allowed = releasePaths(next);
  if (parents !== head + ' ' + dev || files.length !== allowed.size || files.some((f) => !allowed.has(f)))
    throw new Error('Unexpected promotion commit');
  git('push', '--force-with-lease=' + ref + ':' + old, 'origin', head + ':' + ref);
}

export async function submitDraft(root, env, git, main, { next, head: dev }) {
  if (env.GITHUB_ACTIONS !== 'true' || !/^\d+$/.test(env.GITHUB_RUN_ID) || !/^\d+$/.test(env.GITHUB_RUN_ATTEMPT))
    throw new Error('Expected a GitHub Actions promotion');
  const pr = await promote({
    api: github,
    write: request,
    git,
    publish: publisher(root),
    main,
    dev,
    files: additions(root, next),
    next,
    temp: 'automation/prepare-' + env.GITHUB_RUN_ID + '-' + env.GITHUB_RUN_ATTEMPT,
  });
  fs.appendFileSync(env.GITHUB_STEP_SUMMARY, 'Review metadata PR #' + pr.number + ' into dev.\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.resolve(process.argv[2]);
  const git = reader(root);
  const main = reader(process.cwd())('rev-parse', 'HEAD').trim();
  await submitDraft(root, process.env, git, main, planRelease(root, ['--ci', '--write'], git));
}
