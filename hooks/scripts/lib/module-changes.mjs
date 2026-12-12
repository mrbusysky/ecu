/**
 * The module-dependency problems a session added: problems found in the project now that weren't
 * found when the session's Build.cs, .uplugin and .uproject files are read as they were before
 * Claude first edited them. Problems that were already there are never reported.
 */
import path from 'node:path';
import { checkModules } from '../../../scripts/lib/module-checks.mjs';
import { readFileOrNull } from '../../../scripts/lib/module-scan.mjs';

const MODULE_FILE = /\.(build\.cs|uplugin|uproject)$/i;

/** True for the files that describe modules: Build.cs, .uplugin and .uproject. */
export function isModuleFile(file) {
  return MODULE_FILE.test(file);
}

function keyOf(file, platform) {
  const resolved = path.resolve(file);
  return platform === 'win32' ? resolved.toLowerCase() : resolved;
}

/** New problems, most severe first. `files` is sessionFiles() output; non-module files are ignored. */
export function newModuleProblems(root, files, { platform = process.platform } = {}) {
  const changed = files.filter((f) => isModuleFile(f.file));
  if (changed.length === 0) return [];
  const before = new Map(changed.map((f) => [keyOf(f.file, platform), f.before]));
  const readBefore = (file) => {
    const key = keyOf(file, platform);
    // An empty snapshot means the file didn't exist before the session.
    return before.has(key) ? before.get(key) || null : readFileOrNull(file);
  };
  const old = new Set(checkModules(root, { readFile: readBefore }).problems.map((p) => p.key));
  return checkModules(root).problems.filter((p) => !old.has(p.key));
}
