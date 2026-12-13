import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { REPO } from '../cli/version.mjs';
import { github } from './gates.mjs';
import { releasePaths } from './metadata.mjs';
import { ensureCurrent, promotionDetails, request } from './promotion.mjs';
import { finishSync } from './sync.mjs';

const bot = 'github-actions[bot]';
const sha = /^[a-f0-9]{40}$/;

function requireBotPull(pr) {
  if (
    pr.base?.repo?.full_name !== REPO ||
    pr.base.ref !== 'main' ||
    pr.head?.repo?.full_name !== REPO ||
    pr.head.ref !== 'automation/ecu-release' ||
    pr.user?.login !== bot ||
    !sha.test(pr.head.sha)
  )
    throw new Error('Expected an ECU release bot PR into main');
}

function matchesPaths(files, next) {
  const paths = releasePaths(next);
  return (
    files?.length === paths.size &&
    files.every((f) => ['added', 'modified'].includes(f.status) && paths.delete(f.filename))
  );
}

// Only the trusted base checkout runs this check. Publication repeats the checks after merge.
export async function verifyPromotion(pr, api = github) {
  requireBotPull(pr);
  const commit = await api('commits/' + pr.head.sha);
  const dev = commit.parents?.[0]?.sha;
  const next = /^chore: release ECU (\S+)$/.exec(pr.title)?.[1];
  const { title, marker } = promotionDetails(next, dev, pr.base.sha);
  if (
    commit.sha !== pr.head.sha ||
    commit.author?.login !== bot ||
    commit.commit?.verification?.verified !== true ||
    commit.parents.length !== 1 ||
    commit.commit.message !== title ||
    !pr.body?.includes(marker) ||
    !matchesPaths(commit.files, next)
  )
    throw new Error('Expected one verified release commit with the planned metadata and PR marker');
  await ensureCurrent(api, dev, pr.base.sha);
}

// A dev push has no PR payload. Match the exact merge, regardless of title, actor or file count.
export async function isReturnSync(revision, api = github) {
  if (!sha.test(revision)) throw new Error('Invalid dev revision');
  const pulls = await api('commits/' + revision + '/pulls?per_page=100');
  const matches = pulls.filter(
    (pr) =>
      pr.merged_at &&
      pr.merge_commit_sha === revision &&
      pr.base?.repo?.full_name === REPO &&
      pr.base.ref === 'dev',
  );
  const source = matches[0]?.head;
  if (matches.length !== 1 || !source?.ref || !source.repo?.full_name)
    throw new Error('Cannot identify the merged dev PR. Retry this push before planning a release.');
  return source.repo.full_name === REPO && source.ref === 'main';
}

export async function syncDev(main, api = github, write = request, finish) {
  if (!sha.test(main)) throw new Error('Invalid main revision');
  const dev = (await api('branches/dev')).commit.sha;
  if (!sha.test(dev)) throw new Error('Invalid dev revision');
  const { status } = await api('compare/' + dev + '...' + main);
  if (status === 'identical' || status === 'behind') return 'dev already contains this revision.';
  if (status !== 'ahead' && status !== 'diverged') throw new Error('Unknown branch comparison');
  const pulls = await api('pulls?state=open&base=dev&head=mrbusysky:main');
  await ensureCurrent(api, dev, main);
  if (pulls.length) {
    if (pulls.length !== 1 || pulls[0].head?.repo?.full_name !== REPO || pulls[0].head.sha !== main)
      throw new Error('Unexpected existing sync PR. Review the open PRs into dev.');
    return 'Review existing sync PR #' + pulls[0].number;
  }
  const pr = await write('pulls', {
    head: 'main',
    base: 'dev',
    title: 'chore: sync main back into dev',
    body: [
      '## What this changes',
      '',
      'Bring main ' + main + ' into dev. Use **Create a merge commit** to preserve release history.',
      'Automatic review requires identical trees or the exact generated metadata of a published release.',
      '',
      '## Tested with',
      '',
      'Main CI passed. For manual syncs, approve workflows if prompted and review the diff and checks.',
    ].join('\n'),
  });
  if (finish) return finish({ number: pr.number, main, dev });
  return 'Review sync PR #' + pr.number;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { GITHUB_EVENT_NAME: event, GITHUB_REPOSITORY: repo, GITHUB_SHA: revision } = process.env;
  if (repo !== REPO) throw new Error('Expected the ECU repository');
  if (process.argv[2] === 'verify' && event === 'pull_request') {
    await verifyPromotion(JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).pull_request);
  } else if (process.argv[2] === 'source' && event === 'push' && process.env.GITHUB_REF === 'refs/heads/dev') {
    const sync = await isReturnSync(revision);
    fs.appendFileSync(process.env.GITHUB_OUTPUT, 'plan=' + !sync + '\n');
    if (sync)
      fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, 'Main synced into dev. Release planning skipped.\n');
  } else if (
    process.argv[2] === 'sync' &&
    event === 'workflow_run' &&
    process.env.GITHUB_REF === 'refs/heads/main'
  ) {
    const { ECU_SYNC_TOKEN: token, ECU_SYNC_SLUG: slug } = process.env;
    const app = (route, data, method) => request(route, data, method, token);
    const result =
      token && slug
        ? await syncDev(revision, github, app, (sync) =>
            finishSync(
              {
                ...sync,
                author: slug + '[bot]',
                releaseTag: process.env.ECU_SYNC_RELEASE_TAG,
                releaseBase: process.env.ECU_SYNC_RELEASE_BASE,
              },
              { api: github, review: request, app },
            ),
          )
        : await syncDev(revision);
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, result + '\n');
  } else throw new Error('Unexpected branch workflow invocation');
}
