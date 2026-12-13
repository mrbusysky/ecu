#!/usr/bin/env node
/**
 * Regenerates Codex files, Antigravity metadata and checkout setup skills.
 *   node build-targets.mjs [--out <folder>]   (another folder, to compare or inspect)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCli, optionalArg } from './lib/cli.mjs';
import { codexFiles, CODEX_OWNED } from './lib/targets/codex.mjs';
import { antigravityMetadata } from './lib/targets/antigravity.mjs';
import { checkoutFiles, isCheckoutFile } from './lib/targets/checkout.mjs';
import { atomic, read, safe } from '../cli/files.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function filesUnder(dir, rel) {
  const full = safe(dir, rel.split(path.sep).join('/'));
  if (!fs.existsSync(full)) return [];
  if (fs.statSync(full).isFile()) return [rel];
  return fs.readdirSync(full).flatMap((name) => filesUnder(dir, path.join(rel, name)));
}

/**
 * Writes the named outputs. Only the Codex build owns entire directories.
 * Files are overwritten in place, so nothing is deleted unless it's stale.
 */
function writeFiles(dir, files, owned = []) {
  const wanted = new Set(files.map((file) => path.normalize(file.path)));
  for (const file of files) {
    const target = safe(dir, file.path);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (!fs.existsSync(target) || !fs.readFileSync(target).equals(Buffer.from(file.content)))
      fs.writeFileSync(target, file.content);
  }
  const stale = owned.flatMap((rel) => filesUnder(dir, rel)).filter((rel) => !wanted.has(path.normalize(rel)));
  for (const rel of stale) fs.rmSync(path.join(dir, rel));
  return stale;
}

runCli((args) => {
  const out = path.resolve(optionalArg(args, 'out', ROOT));
  const files = codexFiles(ROOT);
  const metadata = antigravityMetadata(ROOT);
  const checkout = checkoutFiles();
  // These directories can also contain personal client settings. Only update our own files.
  const changed = checkout.filter((file) => {
    const prior = read(safe(out, file.path));
    if (!prior) return true;
    if (prior.equals(Buffer.from(file.content))) return false;
    if (!isCheckoutFile(file.path, prior.toString('utf8')))
      throw new Error('Refusing unmanaged file ' + file.path);
    return true;
  });
  for (const file of [...files, ...metadata]) safe(out, file.path);
  const removed = writeFiles(out, files, CODEX_OWNED);
  writeFiles(out, metadata);
  for (const file of changed) atomic(safe(out, file.path), file.content);
  return {
    codex: { dir: out, files: files.length, removed },
    antigravity: { dir: out, files: metadata.length },
    checkout: { dir: out, files: checkout.length, changed: changed.length },
  };
});
