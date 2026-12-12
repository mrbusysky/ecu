import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { findOnPath, windowsRegExe } from '../scripts/lib/which.mjs';
import { makeTempDir, removeDir } from './helpers.mjs';

function fakeBin(dir, name) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, name);
  fs.writeFileSync(file, '');
  fs.chmodSync(file, 0o755);
  return file;
}

test('finds a program in an absolute PATH entry', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const tool = fakeBin(path.join(root, 'bin'), 'clang-format');
  const found = findOnPath('clang-format', { env: { PATH: path.join(root, 'bin') }, platform: 'linux' });
  assert.equal(found, tool);
});

test('never uses the current folder, empty or relative PATH entries', (t) => {
  const root = makeTempDir();
  const previous = process.cwd();
  // Leave the folder before deleting it: Windows can't delete the current folder.
  t.after(() => {
    process.chdir(previous);
    removeDir(root);
  });
  fakeBin(root, 'clang-format');
  fakeBin(path.join(root, 'rel'), 'clang-format');
  process.chdir(root);
  const env = { PATH: ['', '.', 'rel', './rel'].join(path.delimiter) };
  assert.equal(findOnPath('clang-format', { env, platform: 'linux' }), null);
});

test('tries PATHEXT extensions on Windows', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const tool = fakeBin(path.join(root, 'llvm'), 'clang-format.exe');
  const env = { Path: path.join(root, 'llvm'), PATHEXT: '.COM;.EXE' };
  const found = findOnPath('clang-format', { env, platform: 'win32', delimiter: path.delimiter });
  assert.equal(found?.toLowerCase(), tool.toLowerCase());
});

test('returns null when PATH is missing', () => {
  assert.equal(findOnPath('clang-format', { env: {}, platform: 'linux' }), null);
});

test('reg.exe comes from the Windows system folder, never from PATH or the project', () => {
  assert.equal(windowsRegExe({ SystemRoot: 'C:\\Windows' }), path.win32.join('C:\\Windows', 'System32', 'reg.exe'));
  assert.equal(windowsRegExe({ windir: 'D:\\Win' }), path.win32.join('D:\\Win', 'System32', 'reg.exe'));
  assert.equal(windowsRegExe({}), path.win32.join('C:\\Windows', 'System32', 'reg.exe'));
});

test('on Windows, only .exe and .com count, and quoted PATH entries work', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const npmDir = path.join(root, 'npm');
  fakeBin(npmDir, 'clang-format');
  fakeBin(npmDir, 'clang-format.cmd');
  const llvm = path.join(root, 'LLVM bin');
  const exe = fakeBin(llvm, 'clang-format.exe');
  const env = { Path: [npmDir, `"${llvm}"`].join(path.delimiter), PATHEXT: '.COM;.EXE;.BAT;.CMD' };
  assert.equal(findOnPath('clang-format', { env, platform: 'win32', delimiter: path.delimiter }), exe);
});
