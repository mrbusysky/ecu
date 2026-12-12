#!/usr/bin/env node
/**
 * For Codex: copies ECU's agents (.codex-build/codex-agents/*.toml) into a project's .codex/agents/ or the
 * user's ~/.codex/agents/, writing ECU's real folder in place of `<ecu>`. Never overwrites a changed
 * file without --force.
 * Usage: node install-codex-agents.mjs [--project <folder>] [--user] [--force] [--dry-run]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCli, optionalArg } from './lib/cli.mjs';

const ECU_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.join(ECU_ROOT, '.codex-build', 'codex-agents');

function plannedFiles(targetDir) {
  if (!fs.existsSync(SOURCE)) throw new Error(`${SOURCE} not found. Run node scripts/build-targets.mjs in the ECU folder first.`);
  return fs.readdirSync(SOURCE).filter((name) => name.endsWith('.toml')).sort().map((name) => ({
    target: path.join(targetDir, name),
    content: fs.readFileSync(path.join(SOURCE, name), 'utf8').replaceAll('<ecu>', ECU_ROOT),
  }));
}

runCli((args) => {
  const targetDir = args.user
    ? path.join(os.homedir(), '.codex', 'agents')
    : path.join(path.resolve(optionalArg(args, 'project', process.cwd())), '.codex', 'agents');
  const files = plannedFiles(targetDir);
  if (args['dry-run']) return { dir: targetDir, dryRun: true, files: files.map((f) => path.basename(f.target)) };
  const changed = files.filter((f) => fs.existsSync(f.target) && fs.readFileSync(f.target, 'utf8') !== f.content);
  if (changed.length > 0 && !args.force) {
    throw new Error(`These agents in ${targetDir} differ from ECU's: ${changed.map((f) => path.basename(f.target)).join(', ')}. Re-run with --force to replace them.`);
  }
  fs.mkdirSync(targetDir, { recursive: true });
  for (const file of files) fs.writeFileSync(file.target, file.content);
  return { dir: targetDir, written: files.map((f) => path.basename(f.target)), replaced: changed.map((f) => path.basename(f.target)) };
});
