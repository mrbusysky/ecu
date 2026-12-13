import { setTimeout as delay } from 'node:timers/promises';
import { REPO, version } from '../cli/version.mjs';
import { reuseMain } from '../quality/sync.mjs';
import { releasePaths } from './metadata.mjs';

const workflows = ['.github/workflows/ci.yml', '.github/workflows/submissions.yml'];

function expectedPull(pr, sync) {
  return (
    pr.number === sync.number &&
    pr.state === 'open' &&
    pr.draft === false &&
    pr.user?.login === sync.author &&
    pr.user.type === 'Bot' &&
    pr.head?.repo?.full_name === REPO &&
    pr.base?.repo?.full_name === REPO &&
    pr.head.ref === 'main' &&
    pr.base.ref === 'dev' &&
    pr.head.sha === sync.main &&
    pr.base.sha === sync.dev &&
    (sync.releaseTag
      ? sync.releaseBase === sync.dev &&
        sync.releaseTag.startsWith('v') &&
        pr.changed_files === releasePaths(version(sync.releaseTag.slice(1))).size
      : pr.changed_files === 0)
  );
}

// A green push on main isn't evidence that the new PR has run its own checks.
async function checksPassed(pr, api) {
  const runs = await api('actions/runs?event=pull_request&head_sha=' + pr.head.sha + '&per_page=100');
  if (runs.total_count !== runs.workflow_runs.length) throw new Error('Incomplete workflow history');
  const current = runs.workflow_runs.filter(
    (run) =>
      run.created_at >= pr.created_at &&
      run.event === 'pull_request' &&
      run.head_sha === pr.head.sha &&
      run.head_branch === 'main' &&
      run.head_repository?.full_name === REPO &&
      run.pull_requests?.some(
        (pull) => pull.number === pr.number && pull.head.sha === pr.head.sha && pull.base.sha === pr.base.sha,
      ),
  );
  if (!workflows.every((path) => current.some((run) => run.path === path))) return false;
  if (current.some((run) => run.status !== 'completed')) return false;
  if (current.some((run) => run.conclusion !== 'success')) throw new Error('Unsuccessful PR checks');
  return true;
}

async function verified(pr, sync, api) {
  if (pr.mergeable !== true || !(await checksPassed(pr, api))) return false;
  if (sync.releaseTag) {
    const release = await api('releases/tags/' + sync.releaseTag);
    if (release.tag_name !== sync.releaseTag || release.draft !== false || !release.published_at) return false;
  }
  return reuseMain(pr, pr.merge_commit_sha, api, { identicalBranches: !sync.releaseTag });
}

// Only the PR created by this invocation reaches this function. Never enable
// deferred auto-merge, which could survive a change to either branch.
export async function finishSync(sync, { api, review, app, wait = delay }) {
  const route = 'pulls/' + sync.number;
  const manual = 'Review sync PR #' + sync.number + ' manually.';
  const evidence = sync.releaseTag ? 'generated metadata for ' + sync.releaseTag : 'identical branch trees';
  let approved = false;
  for (let attempt = 0; attempt < 45; attempt++) {
    const pr = await api(route);
    if (!expectedPull(pr, sync) || pr.mergeable === false) return manual;
    if (await verified(pr, sync, api)) {
      const approval = await review(route + '/reviews', {
        commit_id: sync.main,
        event: 'APPROVE',
        body: 'Verified ' + evidence + ', current revisions and successful CI.',
      });
      approved = approval.state === 'APPROVED' && approval.commit_id === sync.main;
      break;
    }
    await wait(10000);
  }
  if (!approved) return manual;

  // GitHub recalculates mergeability asynchronously after the independent review.
  for (let attempt = 0; attempt < 6; attempt++) {
    await wait(3000);
    const pr = await api(route);
    if (!expectedPull(pr, sync)) return manual;
    if (pr.mergeable_state !== 'clean') continue;
    if (!(await verified(pr, sync, api))) return manual;
    const result = await app(route + '/merge', { sha: sync.main, merge_method: 'merge' }, 'PUT');
    if (result.merged !== true) throw new Error(manual);
    return 'Merged sync PR #' + sync.number + ' after checking ' + evidence + ' and CI.';
  }
  return manual;
}
