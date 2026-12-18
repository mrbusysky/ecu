import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACKAGE, REPO } from '../cli/version.mjs';
import { github, mergedPull, requireCI, requireDevCI } from './gates.mjs';
import { testedMerge } from '../quality/evidence.mjs';
import { reader } from './history.mjs';
import { checkDraft, planRelease } from './plan.mjs';
import { ensureCurrent, isReleaseBot, request, submitDraft } from './promotion.mjs';
import { drivePromotion, drivePull } from './drive.mjs';
import { canResumeSync } from './recovery.mjs';

const sha = /^[a-f0-9]{40}$/;

function requireOwnerDispatch(env, main, dev) {
  if (
    env.GITHUB_ACTIONS !== 'true' ||
    env.GITHUB_REPOSITORY !== REPO ||
    env.GITHUB_EVENT_NAME !== 'workflow_dispatch' ||
    env.GITHUB_WORKFLOW_REF !== REPO + '/.github/workflows/replan.yml@refs/heads/main' ||
    env.GITHUB_REF !== 'refs/heads/main' ||
    env.GITHUB_REF_PROTECTED !== 'true' ||
    env.GITHUB_RUN_ATTEMPT !== '1' ||
    !/^\d+$/.test(env.GITHUB_RUN_ID) ||
    !/^[1-9]\d*$/.test(env.GITHUB_ACTOR_ID) ||
    env.GITHUB_ACTOR_ID !== env.GITHUB_REPOSITORY_OWNER_ID ||
    !env.GITHUB_ACTOR ||
    env.GITHUB_ACTOR !== env.GITHUB_TRIGGERING_ACTOR ||
    env.GITHUB_SHA !== main ||
    !sha.test(main) ||
    env.EXPECTED_DEV !== dev ||
    !sha.test(dev) ||
    env.ECU_MANUAL_RELEASE_PR_ENABLED !== 'true'
  )
    throw new Error('Expected a new owner request from protected main for the exact dev commit');
}

export async function verifyRequest({ main, env, git, api }) {
  const dev = git('rev-parse', 'HEAD').trim();
  requireOwnerDispatch(env, main, dev);
  await ensureCurrent(api, dev, main);
  if (git('merge-base', main, dev).trim() !== main)
    throw new Error('Sync main into dev before requesting a release');
  const pr = await mergedPull(dev, 'dev', api);
  const local = pr.head.repo.full_name === REPO;
  if (local && pr.head.ref === 'automation/ecu-release') throw new Error('Finish or reverse the prepared release');
  const sync = local && pr.head.ref === 'main';
  if (sync && !(await canResumeSync({ dev, main, pr, git, api, manual: true })))
    throw new Error('Review the return sync or history repair before retrying');
  const versionAt = (ref) => JSON.parse(git('show', ref + ':package.json')).version;
  if (versionAt(dev) !== versionAt(main))
    throw new Error('Resolve the pending version difference before preparing');
  if ((await api('pulls?state=open&base=main&head=mrbusysky:dev')).length)
    throw new Error('Resolve the open dev to main promotion first');
  if (!sync) await requireCI(main, api);
  await requireDevCI(dev, api);
  return pr;
}

// The dev push only previews a version. Verify the tested PR tree separately,
// including after GitHub removes links to a deleted feature branch.
export async function verifyDevChecks(pr, api, git) {
  const run = await testedMerge(pr, api, pr.head.repo.full_name);
  const sync = pr.head.repo.full_name === REPO && pr.head.ref === 'main';
  if (!run || (!sync && !run.full)) throw new Error('Check platform CI on the merged dev PR');
  const tested = await api('git/commits/' + run.sha);
  const tree = git('rev-parse', pr.merge_commit_sha + '^{tree}').trim();
  if (
    tested.sha !== run.sha ||
    !sha.test(tree) ||
    tested.tree?.sha !== tree ||
    tested.parents?.length !== 2 ||
    tested.parents[0].sha !== pr.base.sha ||
    tested.parents[1].sha !== pr.head.sha
  )
    throw new Error('The tested merge does not match the current dev tree and PR parents');
}

async function checkRegistry(current, next, fetcher) {
  const response = await fetcher('https://registry.npmjs.org/' + PACKAGE.replace('/', '%2f'), {
    signal: AbortSignal.timeout(10000),
    redirect: 'error',
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('Cannot verify the npm registry');
  const data = await response.json();
  const channel = current.includes('-') ? 'next' : 'latest';
  if (data['dist-tags']?.[channel] !== current || !data.versions?.[current] || Object.hasOwn(data.versions, next))
    throw new Error('Reconcile the npm baseline and proposed version first');
}

export async function verifyBaseline({ source, base, current, next }, { main, git, api, env, fetcher = fetch }) {
  const tag = 'v' + current;
  if (source !== 'tag' || git('merge-base', base, main).trim() !== base)
    throw new Error('Fetch the published baseline tag and sync main');
  const { object } = await api('git/ref/tags/' + tag);
  if (object?.type !== 'tag' || !sha.test(object.sha)) throw new Error('Expected an annotated baseline tag');
  const signed = await api('git/tags/' + object.sha);
  const release = await api('releases/tags/' + tag);
  if (
    signed.verification?.verified !== true ||
    signed.tag !== tag ||
    signed.object?.type !== 'commit' ||
    signed.object.sha !== base ||
    release.tag_name !== tag ||
    release.draft !== false ||
    !release.published_at
  )
    throw new Error('Resolve the incomplete or mismatched published baseline');
  if ((await api('git/ref/tags/v' + next, true)) !== null || (await api('releases/tags/v' + next, true)) !== null)
    throw new Error('The proposed tag or release already exists');
  if (env.ECU_PUBLISH_ENABLED === 'true') await checkRegistry(current, next, fetcher);
}

export async function prepareRequest({ root, main, env, git, api = github, submit = submitDraft, fetcher, open }) {
  const pr = await verifyRequest({ main, env, git, api });
  const dev = pr.merge_commit_sha;
  const preview = planRelease(root, [], git);
  if (preview.head !== dev) throw new Error('Stale release request');
  const run = 'https://github.com/' + REPO + '/actions/runs/' + env.GITHUB_RUN_ID;
  const report = (line) => fs.appendFileSync(env.GITHUB_STEP_SUMMARY, line + '\n');
  report('### ECU release request by ' + env.GITHUB_ACTOR + ' · [Run](' + run + ')');
  report('Dev `' + dev + '` · Main `' + main + '`');
  if (preview.review.length) throw new Error('Manual review required for ' + preview.review.join(', '));
  if (!preview.ready) return report('No version change. No proposal created.');
  report('Proposed version `' + preview.next + '`');
  await verifyDevChecks(pr, api, git);
  await verifyBaseline(preview, { main, git, api, env, fetcher });
  checkDraft(git, dev);
  await ensureCurrent(api, dev, main);
  const plan = planRelease(root, ['--write'], git);
  if (plan.head !== dev || plan.next !== preview.next) throw new Error('Stale release plan');
  return submit(root, env, git, main, plan, open);
}

// A request after the release PR merged resumes with the dev to main PR.
export async function preparedRelease({ main, env, git, api = github }) {
  const dev = git('rev-parse', 'HEAD').trim();
  requireOwnerDispatch(env, main, dev);
  const pr = await mergedPull(dev, 'dev', api);
  return pr.head.repo.full_name === REPO && pr.head.ref === 'automation/ecu-release' ? dev : null;
}

// Only the sync app identity may write PRs and merges. Without it, stop after opening the release PR.
export function appWriter(env) {
  const { ECU_APP_TOKEN: token, ECU_APP_SLUG: slug } = env;
  if (!token || !slug || !isReleaseBot(slug + '[bot]') || slug + '[bot]' === 'github-actions[bot]') return null;
  return (route, data, method) => request(route, data, method, token);
}

export async function runRequest({
  root,
  main,
  env,
  git,
  api = github,
  review = request,
  prepare = prepareRequest,
  pull = drivePull,
  promote = drivePromotion,
}) {
  const app = appWriter(env);
  const report = (line) => fs.appendFileSync(env.GITHUB_STEP_SUMMARY, line + '\n');
  const deps = { api, review, app, report };
  try {
    const prepared = await preparedRelease({ main, env, git, api });
    if (prepared) {
      if (!app) throw new Error('Finish or reverse the prepared release');
      return await promote(prepared, deps);
    }
    const pr = await prepare({ root, main, env, git, api, open: app ?? undefined });
    if (!pr || !app) return pr;
    report('Waiting for the checks on release PR #' + pr.number + '.');
    const dev = await pull(pr.number, { api, review, app });
    report('Merged release PR #' + pr.number + ' into dev as `' + dev + '`.');
    return await promote(dev, deps);
  } catch (error) {
    report('**Stopped:** ' + error.message);
    throw error;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.resolve(process.argv[2]);
  const main = reader(process.cwd())('rev-parse', 'HEAD').trim();
  await runRequest({ root, main, env: process.env, git: reader(root) });
}
