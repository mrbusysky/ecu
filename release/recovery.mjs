import { REPO } from '../cli/version.mjs';
import { recommend } from './bump.mjs';
import { mergedPull, requireCI } from './gates.mjs';
import { history } from './history.mjs';
import { ensureCurrent } from './promotion.mjs';

const sha = /^[a-f0-9]{40}$/;

// A release and a maintenance promotion both return identical trees. Only
// maintenance preserves the version of the previous main commit.
async function pendingMaintenance({ dev, main, base, current, git, api }) {
  const parents = git('rev-list', '--parents', '-1', main).trim().split(' ');
  const [revision, prior, promoted] = parents;
  if (parents.length !== 3 || revision !== main || !sha.test(prior) || promoted !== base) return false;
  if (JSON.parse(git('show', prior + ':package.json')).version !== current) return false;
  if (git('merge-base', prior, base).trim() !== prior) return false;

  // Only work that already qualified before the sync can trigger a draft.
  const [sync, ...pending] = history(current, git, undefined, dev).commits;
  if (sync?.sha !== dev || !recommend(current, pending).ready) return false;
  const extra = recommend(current, [sync]);
  if (extra.changes.length || extra.review.length) return false;

  const promotion = await mergedPull(main, 'main', api);
  return (
    promotion.head.repo.full_name === REPO &&
    promotion.head.ref === 'dev' &&
    promotion.head.sha === base &&
    promotion.base.sha === prior
  );
}

// Both entry points pin the return merge. A history repair that preserved
// newer dev files still needs a manual dispatch from protected main.
export async function canResumeSync({ dev, main, pr, git, api, manual = false }) {
  const base = pr.base.sha;
  if (
    pr.head.repo.full_name !== REPO ||
    pr.head.ref !== 'main' ||
    pr.head.sha !== main ||
    ![dev, main, base].every((value) => sha.test(value)) ||
    git('rev-list', '--parents', '-1', dev).trim() !== [dev, base, main].join(' ')
  )
    return false;
  const tree = (revision) => git('rev-parse', revision + '^{tree}').trim();
  const merged = tree(dev);
  if (!sha.test(merged) || merged !== tree(base)) return false;
  const identical = merged === tree(main);
  if (!identical && !manual) return false;
  const current = JSON.parse(git('show', dev + ':package.json')).version;
  if (JSON.parse(git('show', main + ':package.json')).version !== current) return false;
  if (identical && !(await pendingMaintenance({ dev, main, base, current, git, api }))) return false;
  await requireCI(main, api);
  await ensureCurrent(api, dev, main);
  return true;
}
