#!/usr/bin/env node
/**
 * Read one fresh English UE 5.9 log. No launches or writes.
 * --log <path> --started <epoch ms> --exit <process code> and one of:
 * --assets <comma-separated object paths> | --artifact <archived exe> | --map <expected long package name>
 */
import fs from 'node:fs';
import path from 'node:path';
import { runCli, requireArg } from './lib/cli.mjs';
import { validationResult } from './lib/content-validation.mjs';
import { packageResult, smokeResult } from './lib/game-package.mjs';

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
