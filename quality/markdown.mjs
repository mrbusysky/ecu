import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkoutFiles } from '../scripts/lib/targets/checkout.mjs';

// Lint the generated files by name. Broad dot-directory globs also include local client data.
export function markdownInputs() {
  const discovery = checkoutFiles()
    .map(({ path }) => path)
    .filter((name) => name.endsWith('.md') && !name.startsWith('docs/') && !name.startsWith('.github/'));
  return ['*.md', 'docs/**/*.md', '.github/**/*.md', 'skills/**/*.md', 'agents/**/*.md', ...discovery];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const cli = fileURLToPath(import.meta.resolve('markdownlint-cli/markdownlint.js'));
  const result = spawnSync(
    process.execPath,
    [cli, ...markdownInputs(), '--ignore', 'ECU-handoff.md', '--ignore', 'ECU-scope.md', ...process.argv.slice(2)],
    {
      cwd: fileURLToPath(new URL('../', import.meta.url)),
      stdio: 'inherit',
      windowsHide: true,
    },
  );
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
