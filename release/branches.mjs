import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REPO } from '../cli/version.mjs';
import { github, mergedPull } from './gates.mjs';
import { releasePaths } from './metadata.mjs';
import { ensureCurrent, isReleaseBot, promotionDetails, request } from './promotion.mjs';
import { reader } from './history.mjs';
import { planRelease } from './plan.mjs';
import { canResumeSync } from './recovery.mjs';
import { finishSync } from './sync.mjs';

const bot = 'github-actions[bot]';
const sha = /^[a-f0-9]{40}$/;

function requireBotPull(pr, head, base) {
  if (
    pr.base?.repo?.full_name !== REPO ||
    pr.base.ref !== base ||
    pr.head?.repo?.full_name !== REPO ||
    pr.head.ref !== head ||
    !isReleaseBot(pr.user?.login) ||
    !sha.test(pr.head.sha) ||
    !sha.test(pr.base.sha)
  )
    throw new Error('Expected an ECU release bot PR from ' + head + ' into ' + base);
}

function matchesPaths(files, next) {
  const paths = releasePaths(next);
  return (
    files?.length === paths.size &&
    files.every((f) => ['added', 'modified'].includes(f.status) && paths.delete(f.filename))
  );
}

async function verifyMetadata(pr, main, api) {
  requireBotPull(pr, 'automation/ecu-release', 'dev');
  const commit = await api('commits/' + pr.head.sha);
  const source = pr.base.sha;
  const next = /^chore: release ECU (\S+)$/.exec(pr.title)?.[1];
  const { title, marker } = promotionDetails(next, source, main);
  if (
    commit.sha !== pr.head.sha ||
    commit.author?.login !== bot ||
    commit.commit?.verification?.verified !== true ||
    !sha.test(commit.commit.tree?.sha) ||
    commit.parents?.length !== 1 ||
    commit.parents[0].sha !== source ||
    commit.commit.message !== title ||
    !pr.body?.includes(marker) ||
    !matchesPaths(commit.files, next)
  )
    throw new Error('Expected one verified release commit with the planned metadata and PR marker');
  return { next, source, metadata: commit.sha, tree: commit.commit.tree.sha };
}

// The dev merge must preserve the exact signed tree, including file modes.
export async function verifiedPreparation(dev, main, api) {
  // After promotion the commit is also on main. Look up the metadata PR by
  // its own branches and exact merge SHA, independently of the main PR.
  if (!sha.test(dev) || !sha.test(main)) throw new Error('Invalid promotion revisions');
  const pulls = await api('pulls?state=closed&base=dev&head=mrbusysky:automation/ecu-release&per_page=100');
  const matches = pulls.filter((pr) => pr.merged_at && pr.merge_commit_sha === dev);
  if (matches.length !== 1) throw new Error('Cannot identify the merged metadata PR into dev');
  const [pr] = matches;
  const prepared = await verifyMetadata(pr, main, api);
  const merge = await api('git/commits/' + dev);
  if (
    merge.sha !== dev ||
    merge.parents?.length !== 2 ||
    merge.parents[0].sha !== prepared.source ||
    merge.parents[1].sha !== prepared.metadata ||
    merge.tree?.sha !== prepared.tree
  )
    throw new Error('Expected a merge commit into dev preserving the signed metadata tree');
  return prepared;
}

export function checkPromotion(pr, dev, main, details) {
  requireBotPull(pr, 'dev', 'main');
  if (
    pr.head.sha !== dev ||
    pr.base.sha !== main ||
    pr.title !== details.title ||
    !pr.body?.includes(details.marker)
  )
    throw new Error('Stale or unexpected dev to main release PR');
}

export async function verifyPromotion(pr, api = github) {
  const main = (await api('branches/main')).commit.sha;
  if (pr.base.ref === 'dev') {
    await verifyMetadata(pr, main, api);
    await ensureCurrent(api, pr.base.sha, main);
  } else {
    requireBotPull(pr, 'dev', 'main');
    const dev = pr.head.sha;
    const { next } = await verifiedPreparation(dev, main, api);
    checkPromotion(pr, dev, main, promotionDetails(next, dev, main, 'main'));
    await ensureCurrent(api, dev, main);
  }
}

export async function openMainPromotion(dev, main, api = github, write = request) {
  const { next } = await verifiedPreparation(dev, main, api);
  const details = promotionDetails(next, dev, main, 'main');
  const pulls = await api('pulls?state=open&base=main&head=mrbusysky:dev');
  await ensureCurrent(api, dev, main);
  if (pulls.length > 1) throw new Error('Ambiguous dev to main PRs');
  if (pulls.length) {
    checkPromotion(pulls[0], dev, main, details);
    return pulls[0];
  }
  return write('pulls', { title: details.title, body: details.body, head: 'dev', base: 'main', draft: false });
}

export async function devRoute(revision, api = github, git = reader(process.cwd())) {
  const pr = await mergedPull(revision, 'dev', api);
  const local = pr.head.repo.full_name === REPO;
  if (local && pr.head.ref === 'main') {
    const resume = await canResumeSync({ dev: revision, main: pr.head.sha, pr, git, api });
    return resume ? 'plan' : 'sync';
  }
  if (local && pr.head.ref === 'automation/ecu-release') {
    requireBotPull(pr, 'automation/ecu-release', 'dev');
    return 'promote';
  }
  const versionAt = (ref) => JSON.parse(git('show', ref + ':package.json')).version;
  return versionAt(revision) === versionAt('refs/remotes/origin/main') ? 'plan' : 'hold';
}

// A hand-made dev to main PR must not ship features without a release. Maintenance
// promotions with nothing to release still pass; the bot opens release promotions.
export function pendingRelease(root, git = reader(root), plan = planRelease) {
  const versionAt = (ref) => JSON.parse(git('show', ref + ':package.json')).version;
  if (versionAt('HEAD') !== versionAt('refs/remotes/origin/main'))
    return 'Dev holds a prepared version that main does not have yet. Finish it with Prepare ECU release.';
  const preview = plan(root, [], git);
  if (preview.review.length)
    return 'The release planner cannot classify ' + preview.review.join(', ') + '. Fix the history first.';
  if (preview.next)
    return 'Dev CI proposes ECU ' + preview.next + '. Run Prepare ECU release instead of promoting by hand.';
  return null;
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
      'Automatic review requires identical trees and successful CI.',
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
  if (process.argv[2] === 'guard' && event === 'pull_request') {
    const reason = pendingRelease(path.resolve(process.argv[3]));
    if (reason) {
      console.log('::error::' + reason);
      process.exitCode = 1;
    }
  } else if (process.argv[2] === 'verify' && event === 'pull_request') {
    await verifyPromotion(JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).pull_request);
  } else if (process.argv[2] === 'source' && event === 'push' && process.env.GITHUB_REF === 'refs/heads/dev') {
    const route = await devRoute(revision);
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      'plan=' + (route === 'plan') + '\npromote=' + (route === 'promote') + '\n',
    );
    if (route === 'hold')
      fs.appendFileSync(
        process.env.GITHUB_STEP_SUMMARY,
        'Dev and main versions differ. Complete or reverse the pending release before planning again.\n',
      );
    if (route === 'sync')
      fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, 'Main synced into dev. Release planning skipped.\n');
    if (route === 'promote')
      fs.appendFileSync(
        process.env.GITHUB_STEP_SUMMARY,
        'Release metadata merged. Prepare ECU release opens and merges the dev to main PR.\n',
      );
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
