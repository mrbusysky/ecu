import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REPO } from '../cli/version.mjs';
import { github, mergedPull, requireCI } from './gates.mjs';
import { reader } from './history.mjs';
import { checkDraft, planRelease } from './plan.mjs';
import { ensureCurrent, submitDraft } from './promotion.mjs';

// Only the exact two-parent repair can resume a stalled proposal. A normal
// post-release sync has identical branch trees and must stay idle.
export async function verifyRepair({ main, env, git, api }) {
  const dev = git('rev-parse', 'HEAD').trim();
  if (
    env.GITHUB_REPOSITORY !== REPO ||
    env.GITHUB_EVENT_NAME !== 'workflow_dispatch' ||
    env.GITHUB_WORKFLOW_REF !== REPO + '/.github/workflows/replan.yml@refs/heads/main' ||
    env.GITHUB_REF !== 'refs/heads/main' ||
    env.GITHUB_SHA !== main ||
    env.EXPECTED_DEV !== dev ||
    env.ECU_RELEASE_PR_ENABLED !== 'true' ||
    !/^[a-f0-9]{40}$/.test(main)
  )
    throw new Error('Expected a manual repair from main for the exact dev commit');

  await ensureCurrent(api, dev, main);
  const pr = await mergedPull(dev, 'dev', api);
  const base = pr.base.sha;
  if (
    pr.head.repo.full_name !== REPO ||
    pr.head.ref !== 'main' ||
    pr.head.sha !== main ||
    !/^[a-f0-9]{40}$/.test(base) ||
    git('rev-list', '--parents', '-1', dev).trim() !== [dev, base, main].join(' ')
  )
    throw new Error('Expected a merged main to dev repair PR');

  const tree = (sha) => git('rev-parse', sha + '^{tree}').trim();
  const version = (sha) => JSON.parse(git('show', sha + ':package.json')).version;
  const merged = tree(dev);
  if (merged !== tree(base) || merged === tree(main) || version(main) !== version(dev))
    throw new Error('Expected a history-only repair with pending dev changes at the same version');
  await requireCI(main, api);
  return dev;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.resolve(process.argv[2]);
  const env = process.env;
  const main = reader(process.cwd())('rev-parse', 'HEAD').trim();
  const git = reader(root);
  const dev = await verifyRepair({ main, env, git, api: github });
  const preview = planRelease(root, [], git);
  if (!preview.ready) {
    const reason = preview.review.length
      ? 'Manual review required for ' + preview.review.join(', ')
      : 'No version change';
    fs.appendFileSync(env.GITHUB_STEP_SUMMARY, reason + '. No proposal created.\n');
  } else {
    checkDraft(git, dev);
    const plan = planRelease(root, ['--write'], git);
    if (plan.head !== dev || plan.next !== preview.next) throw new Error('Stale repair plan');
    await submitDraft(root, env, git, main, plan);
  }
}
