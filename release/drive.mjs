import { setTimeout as delay } from 'node:timers/promises';
import { REPO } from '../cli/version.mjs';
import { openMainPromotion, verifyPromotion } from './branches.mjs';
import { checksPassed } from './sync.mjs';

const sha = /^[a-f0-9]{40}$/;

// Drive one release bot PR: wait for its own checks, verify it again against the
// current branches, approve the exact head with GitHub Actions and merge it with
// the app. Any change or failure stops before the merge and leaves the PR open.
// Never enable deferred auto-merge, which could outlive a change to either branch.
export async function drivePull(
  number,
  // Two PRs at 25 minutes each stay inside the 60-minute Prepare job.
  { api, review, app, checks = checksPassed, verify = verifyPromotion, wait = delay, polls = 150 },
) {
  const route = 'pulls/' + number;
  const manual = ' Review PR #' + number + ' manually, then run Prepare ECU release again.';
  let pr = await api(route);
  const head = pr.head?.sha;
  const branch = pr.head?.ref;
  const current = (pull) =>
    pull.state === 'open' &&
    pull.draft === false &&
    pull.head?.sha === head &&
    pull.head?.ref === branch &&
    pull.head?.repo?.full_name === REPO &&
    pull.base?.repo?.full_name === REPO;
  if (!sha.test(head) || !current(pr)) throw new Error('Unexpected release PR #' + number + '.' + manual);
  for (let poll = 0; ; poll++) {
    if (await checks(pr, api, branch)) break;
    if (poll >= polls) throw new Error('Checks on PR #' + number + ' did not finish in time.' + manual);
    await wait(10000);
    pr = await api(route);
    if (!current(pr)) throw new Error('PR #' + number + ' changed while its checks ran.' + manual);
  }
  await verify(pr, api);
  const approval = await review(route + '/reviews', {
    commit_id: head,
    event: 'APPROVE',
    body: 'Verified the signed release, current branches and successful checks.',
  });
  if (approval.state !== 'APPROVED' || approval.commit_id !== head)
    throw new Error('Approval failed on PR #' + number + '.' + manual);
  // GitHub recalculates mergeability asynchronously after the review.
  for (let attempt = 0; attempt < 10; attempt++) {
    await wait(3000);
    pr = await api(route);
    if (!current(pr)) throw new Error('PR #' + number + ' changed before merging.' + manual);
    if (pr.mergeable_state !== 'clean') continue;
    await verify(pr, api);
    const result = await app(route + '/merge', { sha: head, merge_method: 'merge' }, 'PUT');
    if (result.merged !== true || !sha.test(result.sha))
      throw new Error('Merge failed on PR #' + number + '.' + manual);
    return result.sha;
  }
  throw new Error('PR #' + number + ' did not become mergeable.' + manual);
}

// After the release PR merges into dev, open the dev to main PR with the app and
// drive it the same way. The release workflow then tags and publishes from main.
export async function drivePromotion(
  dev,
  { api, review, app, report, wait = delay, open = openMainPromotion, drive = drivePull },
) {
  const main = (await api('branches/main')).commit.sha;
  const { status } = await api('compare/' + main + '...' + dev);
  if (status === 'identical' || status === 'behind') {
    report('Main already contains dev ' + dev + '. Nothing to promote.');
    return null;
  }
  // GitHub can take a moment to list the merged release PR.
  let pr;
  for (let attempt = 0; ; attempt++) {
    try {
      pr = await open(dev, main, api, app);
      break;
    } catch (error) {
      if (attempt >= 5 || !/Cannot identify/.test(error.message)) throw error;
      await wait(5000);
    }
  }
  report('Dev to main PR #' + pr.number + ' opened. Waiting for its checks.');
  const merged = await drive(pr.number, { api, review, app, wait });
  report('Merged PR #' + pr.number + ' into main as `' + merged + '`. The ECU release workflow publishes it.');
  return { number: pr.number, merged };
}
