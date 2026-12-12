/**
 * Finds programs by absolute path only. On Windows, running a bare name can pick up a copy in the
 * current folder, and hooks run in the project folder, so a downloaded project could plant one.
 */
import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_SYSTEM_ROOT = 'C:\\Windows';
/** Only real executables: .bat/.cmd shims and extensionless shell scripts can't run without a shell. */
const WINDOWS_EXTENSIONS = ['.exe', '.com'];

function isExecutableFile(file) {
  try {
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
}

function pathEntries(env, delimiter) {
  const value = env.PATH ?? env.Path ?? '';
  return value
    .split(delimiter)
    .map((entry) => entry.trim().replace(/^"(.*)"$/, '$1'))
    .filter((entry) => entry && path.isAbsolute(entry));
}

/** Absolute path of `name` from absolute PATH entries only, or null. */
export function findOnPath(name, { env = process.env, platform = process.platform, delimiter = path.delimiter } = {}) {
  const extensions = platform === 'win32' ? WINDOWS_EXTENSIONS : [''];
  for (const dir of pathEntries(env, delimiter)) {
    for (const extension of extensions) {
      const candidate = path.join(dir, `${name}${extension}`);
      if (isExecutableFile(candidate)) return candidate;
    }
  }
  return null;
}

/** The real reg.exe in the Windows system folder. */
export function windowsRegExe(env = process.env) {
  const systemRoot = env.SystemRoot || env.windir || DEFAULT_SYSTEM_ROOT;
  return path.win32.join(systemRoot, 'System32', 'reg.exe');
}
