/** Formats edited C++ files with clang-format, but only when the project has its own config. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { findOnPath } from '../../../scripts/lib/which.mjs';

const CPP_EXTENSIONS = new Set(['.h', '.hpp', '.cpp', '.inl']);
const CONFIG_NAMES = ['.clang-format', '_clang-format'];
const FORMAT_TIMEOUT_MS = 20000;

export function shouldFormat(filePath) {
  return typeof filePath === 'string' && CPP_EXTENSIONS.has(path.extname(filePath).toLowerCase());
}

function samePath(a, b, platform) {
  return platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
}

/** The nearest clang-format config from `startDir` up to `stopDir` (inclusive), or null. */
export function findClangFormatConfig(startDir, stopDir, platform = process.platform) {
  let dir = path.resolve(startDir);
  const stop = stopDir ? path.resolve(stopDir) : null;
  for (;;) {
    for (const name of CONFIG_NAMES) {
      const candidate = path.join(dir, name);
      if (fs.existsSync(candidate)) return candidate;
    }
    const parent = path.dirname(dir);
    if ((stop && samePath(dir, stop, platform)) || parent === dir) return null;
    dir = parent;
  }
}

/**
 * Runs clang-format in place. It is found through absolute PATH entries only and run from the temp
 * folder, so a clang-format planted in a project can't run. Returns false when missing or failing.
 */
export function formatFile(filePath, { env = process.env } = {}) {
  const clangFormat = findOnPath('clang-format', { env });
  if (!clangFormat) return false;
  const result = spawnSync(clangFormat, ['-i', '--style=file', filePath], {
    timeout: FORMAT_TIMEOUT_MS,
    windowsHide: true,
    cwd: os.tmpdir(),
  });
  return !result.error && result.status === 0;
}
