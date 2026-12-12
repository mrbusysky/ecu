/**
 * Finds the modules of an Unreal project or plugin: the .uproject, every .uplugin under it, and each
 * module's Build.cs with its dependencies. File reads go through `readFile`, so a caller can scan an
 * earlier state of some files (the Stop hook compares before and after a session).
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseBuildCs } from './build-cs.mjs';

const SKIPPED_DIRS = new Set([
  'binaries', 'intermediate', 'saved', 'deriveddatacache', 'content', 'resources', 'config',
  '.git', '.vs', '.idea', 'node_modules', 'thirdparty',
]);
const MAX_DEPTH = 8;
const EXTERNAL_MODULE = /\bModuleType\s*\.\s*External\b/;

/** Reads a file as text, or null when it can't be read. */
export function readFileOrNull(file) {
  try {
    return fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  } catch {
    return null;
  }
}

function listDir(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

function walk(dir, depth, visit) {
  if (depth > MAX_DEPTH) return;
  const entries = listDir(dir);
  if (visit(dir, entries) === false) return;
  for (const entry of entries) {
    if (entry.isDirectory() && !SKIPPED_DIRS.has(entry.name.toLowerCase())) walk(path.join(dir, entry.name), depth + 1, visit);
  }
}

function filesEnding(entries, dir, suffix) {
  return entries.filter((e) => e.isFile() && e.name.toLowerCase().endsWith(suffix)).map((e) => path.join(dir, e.name));
}

/** .uplugin files under `dir`. A plugin's own folders aren't searched for more plugins. */
function findPlugins(dir) {
  const found = [];
  walk(dir, 0, (current, entries) => {
    const here = filesEnding(entries, current, '.uplugin');
    found.push(...here);
    return here.length === 0;
  });
  return found;
}

/** { ModuleName: Build.cs path } under a Source folder. */
function findBuildFiles(sourceDir) {
  const found = {};
  walk(sourceDir, 0, (current, entries) => {
    for (const file of filesEnding(entries, current, '.build.cs')) found[path.basename(file).slice(0, -'.build.cs'.length)] = file;
  });
  return found;
}

/** The descriptors to scan for a project or plugin folder: { root, project, plugins }. */
export function findDescriptors(root) {
  const entries = listDir(root);
  const project = filesEnding(entries, root, '.uproject')[0] ?? null;
  const ownPlugin = filesEnding(entries, root, '.uplugin')[0] ?? null;
  if (ownPlugin && !project) return { root, project: null, plugins: [ownPlugin] };
  return { root, project, plugins: findPlugins(path.join(root, 'Plugins')) };
}

function parseDescriptor(file, readFile) {
  const text = readFile(file);
  if (text === null || text.trim() === '') return { modules: [], plugins: [], problem: null, missing: text === null };
  try {
    const json = JSON.parse(text);
    const modules = (Array.isArray(json.Modules) ? json.Modules : []).filter((m) => typeof m?.Name === 'string');
    const plugins = (Array.isArray(json.Plugins) ? json.Plugins : [])
      .filter((p) => typeof p?.Name === 'string' && p.Enabled !== false)
      .map((p) => p.Name);
    return { modules, plugins, problem: null };
  } catch (error) {
    return { modules: [], plugins: [], problem: `${path.basename(file)} is not valid JSON: ${error.message}` };
  }
}

function ownerOf(file, kind, readFile) {
  const descriptor = parseDescriptor(file, readFile);
  const dir = path.dirname(file);
  return {
    name: path.basename(file).replace(/\.(uproject|uplugin)$/i, ''),
    kind,
    file,
    pluginDeps: new Set(descriptor.plugins),
    listed: descriptor.modules,
    buildFiles: findBuildFiles(path.join(dir, 'Source')),
    problem: descriptor.problem,
  };
}

function moduleOf(name, owner, type, readFile) {
  const found = owner.buildFiles[name] ?? null;
  const text = found ? readFile(found) : null;
  return { name, type, owner: owner.name, ownerKind: owner.kind, buildFile: text === null ? null : found, deps: text === null ? [] : parseBuildCs(text) };
}

/**
 * { owners, modules, unlisted, unreadable } for a project or plugin folder.
 * `modules` maps each listed module name to { name, type, owner, ownerKind, buildFile, deps }.
 */
export function scanModules(root, { readFile = readFileOrNull } = {}) {
  const { project, plugins } = findDescriptors(path.resolve(root));
  const owners = [
    ...(project ? [ownerOf(project, 'project', readFile)] : []),
    ...plugins.map((file) => ownerOf(file, 'plugin', readFile)),
  ];
  const modules = new Map();
  const unlisted = [];
  for (const owner of owners) {
    for (const listed of owner.listed) modules.set(listed.Name, moduleOf(listed.Name, owner, listed.Type ?? 'Runtime', readFile));
    const names = new Set(owner.listed.map((m) => m.Name));
    for (const [name, file] of Object.entries(owner.buildFiles)) {
      const text = readFile(file);
      if (names.has(name) || text === null || EXTERNAL_MODULE.test(text)) continue;
      unlisted.push({ name, owner: owner.name, buildFile: file });
    }
  }
  const unreadable = owners.filter((owner) => owner.problem).map((owner) => ({ owner: owner.name, file: owner.file, problem: owner.problem }));
  return { owners, modules, unlisted, unreadable };
}
