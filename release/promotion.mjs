import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { REPO, version } from '../cli/version.mjs';
import { safe } from '../cli/files.mjs';
import { findOnPath } from '../scripts/lib/which.mjs';
import { github } from './gates.mjs';
import { releasePaths } from './metadata.mjs';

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

// GitHub Actions signs every release commit. Either it or the sync app may open the PRs.
export const releaseBots = Object.freeze(['github-actions[bot]', 'mrbusysky-ecu-sync[bot]']);
export const isReleaseBot = (login) => releaseBots.includes(login);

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
      (!isReleaseBot(pr.user?.login) ||
        pr.base?.ref !== 'dev' ||
        pr.head?.ref !== branch ||
        pr.head?.sha !== old ||
        pr.head?.repo?.full_name !== REPO))
  )
    throw new Error('Unexpected promotion PR or head');
  return pr;
}

function verifiedParent(commit, old, git, dev) {
  if (
    commit.sha !== old ||
    commit.commit?.verification?.verified !== true ||
    commit.author?.login !== 'github-actions[bot]'
  )
    throw new Error('Unexpected promotion branch author');
  const previous = /^chore: release ECU (\S+)$/.exec(commit.commit.message)?.[1];
  const allowed = previous && releasePaths(previous);
  const parent = commit.parents?.[0]?.sha;
  if (
    !allowed ||
    commit.parents?.length !== 1 ||
    !shaPattern.test(parent) ||
    commit.files?.length !== allowed.size ||
    !commit.files.every((file) => ['added', 'modified'].includes(file.status) && allowed.delete(file.filename)) ||
    git('merge-base', parent, dev).trim() !== parent
  )
    throw new Error('Unexpected promotion branch history or files');
  return parent;
}

// A later request can cross midnight. Replay only the generated version heading
// with the signed commit's UTC date, as the publication verifier does.
function matchesFile(git, commit, file, next) {
  const actual = Buffer.from(git('show', commit.sha + ':' + file.path));
  const expected = Buffer.from(file.contents, 'base64');
  if (actual.equals(expected)) return true;
  if (file.path !== 'CHANGELOG.md' || !commit.commit.committer?.date) return false;
  const date = new Date(commit.commit.committer.date).toISOString().slice(0, 10);
  const heading = '## [Unreleased]\n\n## [' + next + '] - ';
  const text = expected.toString('utf8');
  const offset = text.indexOf(heading);
  if (offset < 0) return false;
  const start = offset + heading.length;
  return actual.equals(Buffer.from(text.slice(0, start) + date + text.slice(start + 10)));
}

async function existingProposal({ api, git, dev, files, next }, old, pr, { title, marker }) {
  if (!old) return false;
  const commit = await api('commits/' + old);
  const parent = verifiedParent(commit, old, git, dev);
  const identical =
    parent === dev &&
    commit.commit.message === title &&
    files.length === releasePaths(next).size &&
    files.every((file) => matchesFile(git, commit, file, next));
  if (pr && (!identical || pr.base.sha !== dev || pr.title !== title || !pr.body?.includes(marker)))
    throw new Error('Stale proposal. Review and close it before requesting another release.');
  return identical;
}

async function stageProposal({ api, write, publish, dev, main, files, next, temp }, title, old) {
  await ensureCurrent(api, dev, main);
  await write('git/refs', { ref: 'refs/heads/' + temp, sha: dev });
  let head = dev;
  try {
    await ensureCurrent(api, dev, main);
    head = await signedCommit(temp, dev, title, files, write);
    if (await openPromotion(api, old)) throw new Error('A proposal opened while signing. Review it first.');
    await ensureCurrent(api, dev, main);
    publish({ temp, head, old, dev, next });
    return head;
  } finally {
    publish({ temp, head, cleanup: true });
  }
}

export async function promote(input) {
  const { api, write, git, main, dev, next } = input;
  await ensureCurrent(api, dev, main);
  if (git('merge-base', main, dev).trim() !== main) throw new Error('Sync main into dev before promotion');
  const old = git('for-each-ref', '--format=%(objectname)', 'refs/remotes/origin/' + branch).trim();
  const pr = await openPromotion(api, old);
  const details = promotionDetails(next, dev, main);
  const identical = await existingProposal(input, old, pr, details);
  if (pr) return pr;
  const { title, body } = details;
  const head = identical ? old : await stageProposal(input, title, old);
  if ((await api('git/ref/heads/' + branch)).object.sha !== head || (await openPromotion(api, head)))
    throw new Error('Promotion branch or PR changed. Inspect the signed proposal before retrying.');
  await ensureCurrent(api, dev, main);
  return (input.open ?? write)('pulls', { title, body, head: branch, base: 'dev', draft: false });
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

export async function submitDraft(root, env, git, main, { next, head: dev }, open) {
  if (
    env.GITHUB_ACTIONS !== 'true' ||
    env.GITHUB_EVENT_NAME !== 'workflow_dispatch' ||
    env.GITHUB_RUN_ATTEMPT !== '1' ||
    !/^\d+$/.test(env.GITHUB_RUN_ID)
  )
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
    open,
  });
  fs.appendFileSync(
    env.GITHUB_STEP_SUMMARY,
    '[Release PR #' + pr.number + '](https://github.com/' + REPO + '/pull/' + pr.number + ') into dev.\n',
  );
  return pr;
}
