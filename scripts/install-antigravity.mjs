#!/usr/bin/env node
/**
 * Installs ECU into Antigravity: converts the Claude Code source into an Antigravity plugin (skills,
 * subagents, the Unreal standard as a rule, hooks) and writes it to ~/.gemini/config/plugins/ecu,
 * where every Antigravity product loads global plugins. Replaces an earlier ECU install there, but
 * never another plugin's folder. Usage:
 *   node install-antigravity.mjs [--out <folder>] [--dry-run]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCli, optionalArg } from './lib/cli.mjs';
import { antigravityFiles } from './lib/targets/antigravity.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function isEcuPlugin(dir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, 'plugin.json'), 'utf8')).name === 'ecu';
  } catch {
    return false;
  }
}

/** Empties `dir` when it is new, empty, or an earlier ECU install; refuses anything else. */
function resetDir(dir) {
  if (fs.existsSync(dir) && fs.readdirSync(dir).length > 0 && !isEcuPlugin(dir)) {
    throw new Error(`${dir} exists and isn't an ECU install. Move it away, or choose another --out folder.`);
  }
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

runCli((args) => {
  const dir = path.resolve(optionalArg(args, 'out', path.join(os.homedir(), '.gemini', 'config', 'plugins', 'ecu')));
  const files = antigravityFiles(ROOT);
  if (args['dry-run']) return { dir, dryRun: true, files: files.length };
  resetDir(dir);
  for (const file of files) {
    const target = path.join(dir, file.path);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (file.from) fs.copyFileSync(path.join(ROOT, file.from), target);
    else fs.writeFileSync(target, file.content);
  }
  return { dir, installed: files.length, next: 'Run `agy plugin validate` on this folder, then start a new Antigravity session.' };
});
