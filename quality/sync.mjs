import { appendFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { REPO } from '../cli/version.mjs';
import { github, requireCI } from '../release/gates.mjs';
import { ensureCurrent } from '../release/promotion.mjs';

const sha = /^[0-9a-f]{40}$/;

function matchesBranch(branch, ref) {
  return branch?.repo?.full_name === REPO && branch.ref === ref && sha.test(branch.sha);
}

function matchesTree(commit, revision, tree) {
  return commit.sha === revision && sha.test(tree) && commit.tree?.sha === tree;
}

// A release sync normally changes dev's version files. The proposed merge
// should still produce exactly the tree that passed CI on main.
export async function reuseMain(pr, merge, api = github, { identicalBranches = false } = {}) {
  const { base, head } = pr;
  if (!matchesBranch(base, 'dev') || !matchesBranch(head, 'main') || !sha.test(merge)) return false;

  const [candidate, tested] = await Promise.all([api('git/commits/' + merge), api('git/commits/' + head.sha)]);
  if (
    !matchesTree(candidate, merge, tested.tree?.sha) ||
    candidate.parents?.length !== 2 ||
    candidate.parents[0].sha !== base.sha ||
    candidate.parents[1].sha !== head.sha ||
    tested.sha !== head.sha
  )
    return false;

  // Maintenance auto-merges also require equal tips. Releases use the verified promotion base.
  if (identicalBranches) {
    const dev = await api('git/commits/' + base.sha);
    if (!matchesTree(dev, base.sha, tested.tree.sha)) return false;
  }
  await requireCI(head.sha, api);
  await ensureCurrent(api, base.sha, head.sha);
  return true;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { GITHUB_EVENT_PATH, GITHUB_SHA, GITHUB_OUTPUT, GITHUB_STEP_SUMMARY } = process.env;
  const pr = JSON.parse(readFileSync(GITHUB_EVENT_PATH, 'utf8')).pull_request;
  let reuse = false;
  try {
    reuse = await reuseMain(pr, GITHUB_SHA);
  } catch (error) {
    console.warn('Cannot verify the sync. Running full CI.', error.message);
  }
  const message = reuse
    ? 'The merge tree matches successful main CI at ' + pr.head.sha + '. Reusing its checks.'
    : 'No verified tree match. Running full CI.';
  appendFileSync(GITHUB_STEP_SUMMARY, message + '\n');
  appendFileSync(GITHUB_OUTPUT, 'reuse=' + reuse + '\n');
}
