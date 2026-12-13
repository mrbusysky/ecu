import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { inventory } from './validate.mjs';
import { findOnPath } from '../scripts/lib/which.mjs';
import { windowsPowerShell } from '../scripts/lib/editor-host.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const pins = JSON.parse(fs.readFileSync(new URL('tools.json', import.meta.url), 'utf8'));
const suffix = process.platform === 'win32' ? '.exe' : '';

function tool(name) {
  const files = pins[name].files;
  const hash = (files.all ?? files[process.platform + '-' + process.arch])?.[1];
  const base = path.join(root, '.tools', name + '-' + hash);
  const file = name === 'PSScriptAnalyzer' ? name + '.psd1' : name + suffix;
  if (fs.existsSync(base)) {
    const rel = fs.readdirSync(base, { recursive: true }).find((p) => path.basename(p) === file);
    if (rel) return path.join(base, rel);
  }
  throw new Error('Missing ' + name + '. Run pnpm run tools:setup.');
}

function analyzerHost() {
  const pwsh = findOnPath('pwsh');
  if (pwsh) return pwsh;
  // The pinned PSScriptAnalyzer also supports Windows PowerShell 5.1.
  if (process.platform === 'win32' && fs.existsSync(windowsPowerShell())) return windowsPowerShell();
  throw new Error('Install PowerShell 7 (pwsh) and add it to PATH to run lint:powershell.');
}

function run(exe, args) {
  const result = spawnSync(exe, args, { cwd: root, stdio: 'inherit', windowsHide: true });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(path.basename(exe) + ' failed');
}

async function workflows() {
  // The Windows lifecycle runner needs only Node and the pinned analyzer.
  const { parse } = await import('yaml');
  const files = [...inventory()].filter((f) => /\.ya?ml$/.test(f));
  for (const file of files) {
    // The two-document pnpm lockfile has a dedicated validator in quality/lockfile.ts.
    if (file === 'pnpm-lock.yaml') continue;
    const doc = parse(fs.readFileSync(path.join(root, file), 'utf8'));
    if (!doc || typeof doc !== 'object') throw new Error('Invalid YAML in ' + file);
  }
  const jobs = files.filter((f) => path.posix.dirname(f) === '.github/workflows');
  if (!jobs.length) throw new Error('No workflow files');
  run(tool('actionlint'), ['-shellcheck', tool('shellcheck'), ...jobs]);
}

switch (process.argv[2]) {
  case 'shell':
    run(tool('shellcheck'), ['install.sh']);
    run(tool('shfmt'), ['-i', '2', '-d', 'install.sh']);
    break;
  case 'powershell':
    run(analyzerHost(), [
      '-NoProfile',
      '-NonInteractive',
      '-File',
      path.join(root, 'quality/analyze.ps1'),
      tool('PSScriptAnalyzer'),
    ]);
    break;
  case 'workflows':
    await workflows();
    break;
  default:
    throw new Error('Expected shell, powershell or workflows');
}
