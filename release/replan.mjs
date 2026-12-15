import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REPO } from '../cli/version.mjs';
import { github, mergedPull } from './gates.mjs';
import { reader } from './history.mjs';
import { checkDraft, planRelease } from './plan.mjs';
import { submitDraft } from './promotion.mjs';
import { canResumeSync } from './recovery.mjs';

// Manual retries also cover a history repair that preserved newer dev changes.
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

  const pr = await mergedPull(dev, 'dev', api);
  if (!(await canResumeSync({ dev, main, pr, git, api, manual: true })))
    throw new Error('Expected a history-only repair or a maintenance sync with an outstanding release');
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
