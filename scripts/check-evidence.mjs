#!/usr/bin/env node
/**
 * Preflight a UE 5.9 Blueprint list or read one fresh English log. No launches or writes.
 * --project <uproject> --allowlist <project-relative.txt> --assets <independently approved object paths>
 * --log <path> --started <epoch ms> --exit <process code> and one of:
 * --assets <comma-separated object paths> | --artifact <archived exe> | --map <expected long package name>
 */
import fs from 'node:fs';
import path from 'node:path';
import { runCli, requireArg } from './lib/cli.mjs';
import { checkedPath } from './lib/build-plan.mjs';
import { uniqueProject } from './lib/uproject.mjs';
import { validationResult } from './lib/content-validation.mjs';
import { packageResult, smokeResult } from './lib/game-package.mjs';

function blueprintScope(args) {
  if (process.argv.length !== 8 || Object.keys(args).length !== 3)
    throw new Error('Specify only --project, --allowlist and --assets once each.');
  const project = uniqueProject(requireArg(args, 'project', 'Game.uproject'));
  const list = requireArg(args, 'allowlist', 'Saved/Consumers.txt');
  const approved = requireArg(args, 'assets', '/Game/Item.Item').split(',');
  if (!/^(?:[\w-]+\/)*[\w-]+\.txt$/i.test(list))
    throw new Error('Expected a project-relative .txt path with simple names.');
  const file = checkedPath(path.dirname(project), ...list.split('/'));
  const stat = fs.lstatSync(file);
  if (!stat.isFile() || stat.nlink !== 1 || !stat.size || stat.size > 64 * 1024)
    throw new Error('Expected a nonempty, unlinked allowlist up to 64 KiB.');

  // UE prefixes ProjectDir, reads ANSI lines and compares GetObjectPathString().
  // A failed open can leave the filter disabled. Never fall back to an unfiltered run.
  const assets = fs.readFileSync(file, 'latin1').split(/\r\n?|\n/);
  if (assets.at(-1) === '') assets.pop();
  if (!assets.length || assets.length > 32 || assets.some(name => !/^\/(?:\w+\/)+(\w+)\.\1$/.test(name)))
    throw new Error('Expected 1–32 exact Blueprint object paths, one per line.');
  const wanted = new Set(approved);
  const unique = new Set(assets.map(name => name.toLowerCase()));
  if (approved.length !== assets.length || unique.size !== assets.length || assets.some(name => !wanted.has(name)))
    throw new Error('Allowlist must match the approved Blueprint identities exactly, without duplicates.');
  return { project, allowListArgument: '-AllowListFile=' + list, assets, compiled: false };
}

function freshFile(file, started, artifact = false) {
  const stat = fs.lstatSync(file);
  // Archived binaries can preserve their original modification time.
  if (!stat.isFile() || !stat.size || Math.floor(stat.birthtimeMs) < started ||
      (!artifact && Math.floor(stat.mtimeMs) < started)) throw new Error('Missing, empty or stale evidence: ' + file);
  if (!artifact && stat.size > 64 * 1024 * 1024) throw new Error('Inspect this large log manually.');
}

function evaluate(args, text, exit, started) {
  if (args.assets !== undefined) {
    const assets = requireArg(args, 'assets', '/Game/Item.Item').split(',');
    if (assets.some((name) => !/^\/[^,\\\r\n]+\/[^/.,]+\.[^/.,]+$/.test(name))) {
      throw new Error('Supply exact object paths, not folders.');
    }
    return validationResult(text, exit, assets);
  }
  if (args.map !== undefined) return smokeResult(text, exit, requireArg(args, 'map', '/Game/Maps/Lobby'));
  const result = packageResult(text, exit);
  if (result.verdict === 'passed') {
    const artifact = requireArg(args, 'artifact', 'Game.exe');
    if (path.extname(artifact).toLowerCase() !== '.exe') throw new Error('Expected a Win64 executable.');
    freshFile(artifact, started, true);
  }
  return result;
}

runCli((args) => {
  if (args.allowlist !== undefined) return blueprintScope(args);
  const modes = ['assets', 'map', 'artifact'];
  if (process.argv.length !== 10 || Object.keys(args).length !== 4) throw new Error('Expected four distinct options.');
  if (modes.filter((key) => args[key] !== undefined).length !== 1) throw new Error('Choose one evidence mode.');
  const file = requireArg(args, 'log', 'run.log');
  const started = Number(requireArg(args, 'started', 'epoch milliseconds'));
  const rawExit = requireArg(args, 'exit', '0');
  if (!/^-?\d+$/.test(rawExit)) throw new Error('Expected an integer exit code.');
  const exit = Number(rawExit);
  if (!Number.isSafeInteger(started) || started < 1e12 || started > Date.now() || !Number.isInteger(exit)) {
    throw new Error('Invalid start time or process exit code.');
  }
  freshFile(file, started);
  const bytes = fs.readFileSync(file);
  const text = bytes.toString(bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf16le' : 'utf8').replace(/^\uFEFF/, '');
  const result = evaluate(args, text, exit, started);
  if (result.verdict !== 'passed') process.exitCode = 1;
  return { file, exit, ...result };
});
