#!/usr/bin/env node
/**
 * Regenerates ECU's Codex files from the Claude Code source, in the ECU folder itself:
 * `.codex-plugin/plugin.json`, `.agents/plugins/marketplace.json`, `hooks/codex-hooks.json` and
 * `.codex-build/`. Run it after changing any skill, agent or reference file. Usage:
 *   node build-targets.mjs [--out <folder>]   (another folder, to compare or inspect)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCli, optionalArg } from './lib/cli.mjs';
import { codexFiles, CODEX_OWNED } from './lib/targets/codex.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Writes `files` under `dir`, after removing the paths the Codex build owns there. */
function writeCodexFiles(dir, files) {
  for (const owned of CODEX_OWNED) fs.rmSync(path.join(dir, owned), { recursive: true, force: true });
  for (const file of files) {
    const target = path.join(dir, file.path);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, file.content);
  }
}

runCli((args) => {
  const out = path.resolve(optionalArg(args, 'out', ROOT));
  const files = codexFiles(ROOT);
  writeCodexFiles(out, files);
  return { codex: { dir: out, files: files.length, owned: CODEX_OWNED } };
});
