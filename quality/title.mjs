import { spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { recommend } from '../release/bump.mjs';

const title = process.env.PR_TITLE ?? process.argv[2];
if (!title?.trim() || /[\r\n]/.test(title)) throw new Error('Provide one pull request title.');
const cli = fileURLToPath(new URL('../node_modules/@commitlint/cli/cli.js', import.meta.url));
const result = spawnSync(process.execPath, [cli], {
  input: title + '\n',
  stdio: ['pipe', 'inherit', 'inherit'],
  windowsHide: true,
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;

if (result.status === 0 && (!process.env.GITHUB_BASE_REF || process.env.GITHUB_BASE_REF === 'dev')) {
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const plan = recommend(version, [{ sha: 'preview', message: title }]);
  const effect = plan.review.length ? 'manual review' : (plan.next ?? 'no bump');
  const preview = 'This title alone would propose ' + effect + ' from ' + plan.current + '.';
  console.log(preview);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, preview + '\n');
}
