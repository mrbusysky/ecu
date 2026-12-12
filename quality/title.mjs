import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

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
