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

function filesUnder(dir, rel) {
  const full = path.join(dir, rel);
  if (!fs.existsSync(full)) return [];
  if (fs.statSync(full).isFile()) return [rel];
  return fs.readdirSync(full).flatMap((name) => filesUnder(dir, path.join(rel, name)));
}

/**
 * Writes `files` under `dir`, then removes files left over in the paths the Codex build owns.
 * Files are overwritten in place, so nothing is deleted unless it's stale.
 */
function writeCodexFiles(dir, files) {
  const wanted = new Set(files.map((file) => path.normalize(file.path)));
  for (const file of files) {
    const target = path.join(dir, file.path);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== file.content) fs.writeFileSync(target, file.content);
  }
  const stale = CODEX_OWNED.flatMap((owned) => filesUnder(dir, owned)).filter((rel) => !wanted.has(path.normalize(rel)));
  for (const rel of stale) fs.rmSync(path.join(dir, rel));
  return stale;
}

runCli((args) => {
  const out = path.resolve(optionalArg(args, 'out', ROOT));
  const files = codexFiles(ROOT);
  const removed = writeCodexFiles(out, files);
  return { codex: { dir: out, files: files.length, removed } };
});
