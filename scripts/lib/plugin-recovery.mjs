/** Opt-in recovery of one source plugin's Win64 intermediates. Caller owns host, idle and project-lock checks. */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { validateUnrealName } from './names.mjs';
import { readJsonFile } from './uproject.mjs';
import { windowsPowerShell } from './editor-host.mjs';
import { findOnPath } from './which.mjs';

const SCOPE = ['Intermediate', 'Build', 'Win64', 'x64'];
const CONFIGS = new Set(['Debug', 'DebugGame', 'Development', 'Shipping', 'Test']);

function ancestors(dir) {
  const result = [dir];
  while (dir !== path.dirname(dir)) {
    dir = path.dirname(dir);
    result.push(dir);
  }
  return result;
}

// Node identifies junctions and symlinks. Reject other Windows reparse tags too.
function checkWindowsPaths(ctx) {
  if (process.platform !== 'win32') return;
  const script = [
    "$ErrorActionPreference='Stop'",
    '$json=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Console]::In.ReadToEnd()))',
    '$data=ConvertFrom-Json $json',
    'foreach ($p in $data.paths) {',
    'if ([IO.File]::GetAttributes($p) -band [IO.FileAttributes]::ReparsePoint) { throw "Reparse point: $p" } }',
    'foreach ($p in $data.files) {',
    '[IO.File]::Open($p,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::None).Dispose() }',
  ].join('\n');
  execFileSync(windowsPowerShell(), ['-NoProfile', '-NonInteractive', '-Command', script], {
    cwd: os.tmpdir(), timeout: 15000, windowsHide: true, stdio: 'pipe',
    input: Buffer.from(JSON.stringify({ paths: ctx.paths, files: ctx.files.map(item => item.file) })).toString('base64'),
  });
}

export function rejectTracked(tree) {
  const start = fs.lstatSync(tree).isDirectory() ? tree : path.dirname(tree);
  for (const cwd of ancestors(start)) {
    const present = key => fs.lstatSync(path.join(cwd, key), { throwIfNoEntry: false });
    if (['.svn', '.hg', '.p4config'].some(present)) throw new Error('Cannot verify tracked files at ' + cwd);
    if (!present('.git')) continue;
    const git = findOnPath('git');
    if (!git) throw new Error('Git required to verify tracked files.');
    const args = ['--no-optional-locks', '-c', 'core.fsmonitor=false', '--literal-pathspecs',
      'ls-files', '--cached', '-z', '--', path.relative(cwd, tree)];
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
    const tracked = execFileSync(git, args, { cwd, env, stdio: 'pipe', windowsHide: true, timeout: 10000 });
    if (tracked.length) throw new Error('Refusing to change tracked files under ' + tree);
  }
}

function child(dir, name, optional = false) {
  const matches = fs.readdirSync(dir).filter(n => n.toLowerCase() === name.toLowerCase());
  if (optional && matches.length === 0) return null;
  if (matches.length !== 1 || matches[0] !== name) throw new Error('Missing or ambiguous ' + path.join(dir, name));
  return path.join(dir, name);
}

function descriptor(dir, extension, exact) {
  const names = fs.readdirSync(dir).filter(n => n.toLowerCase().endsWith(extension));
  if (names.length !== 1 || (exact && names[0] !== exact)) throw new Error('Expected one ' + extension + ' descriptor in ' + dir);
  return path.join(dir, names[0]);
}

function check(ctx, file, directory) {
  const info = fs.lstatSync(file);
  if (info.dev !== ctx.dev || info.isSymbolicLink() ||
      (directory ? !info.isDirectory() : !info.isFile() || info.nlink !== 1)) {
    throw new Error('Unsafe or linked path: ' + file);
  }
  ctx.paths.push(file);
  ctx.inventory.set(file, info);
  return info;
}

// Refuse changes during hashing or backup preparation, including new, unreviewed directory entries.
function verifyInventory(ctx) {
  for (const [file, before] of ctx.inventory) {
    const after = fs.lstatSync(file);
    if (after.isSymbolicLink() || before.ino !== after.ino || before.dev !== after.dev ||
      (before.isFile() && (after.nlink !== 1 || before.size !== after.size || before.mtimeMs !== after.mtimeMs))) {
      throw new Error('Changed path: ' + file);
    }
  }
  for (const [dir, names] of ctx.listings) {
    if (!isDeepStrictEqual(names, fs.readdirSync(dir).sort())) throw new Error('Changed directory: ' + dir);
  }
}

function hasCpp(ctx, dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).some(entry => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      check(ctx, file, true);
      return hasCpp(ctx, file);
    }
    if (!entry.name.endsWith('.cpp')) return false;
    check(ctx, file, false);
    return true;
  });
}

function sourceModules(ctx, plugin, name) {
  const file = descriptor(plugin, '.uplugin', name + '.uplugin');
  check(ctx, file, false);
  const data = readJsonFile(file);
  if (data.Installed || !Array.isArray(data.Modules) || !data.Modules.length) throw new Error('Expected a project source plugin.');
  const source = child(plugin, 'Source');
  check(ctx, source, true);
  const modules = new Set();
  for (const entry of data.Modules) {
    const moduleName = validateUnrealName(entry.Name);
    if (modules.has(moduleName)) throw new Error('Duplicate module: ' + moduleName);
    const dir = child(source, moduleName);
    check(ctx, dir, true);
    check(ctx, child(dir, moduleName + '.Build.cs'), false);
    if (!hasCpp(ctx, dir)) throw new Error('Missing source for ' + moduleName);
    modules.add(moduleName);
  }
  ctx.hash?.update(JSON.stringify(data));
  return modules;
}

// Target clean can select siblings. Verify that each affected plugin can rebuild from source.
export function verifySourcePlugin(root, name) {
  const ctx = { dev: fs.statSync(root).dev, paths: [], inventory: new Map() };
  const plugin = path.join(root, 'Plugins', name);
  check(ctx, plugin, true);
  sourceModules(ctx, plugin, name);
}

// Only the recognized UBT intermediate layout is eligible. Leave unfamiliar outputs for review.
function generated(name, moduleName) {
  if (name === 'Definitions.' + moduleName + '.h' || /^LiveCodingInfo\.json(?:\.old)?$/.test(name)) return true;
  if (/^Module\.[A-Za-z0-9_.]+\.cpp$/.test(name) || /^[A-Za-z0-9_.]+\.gen\.cpp$/.test(name)) return true;
  if (/^[A-Za-z0-9_.-]+\.(?:obj|res|dep\.json|sarif|rsp(?:\.old)?)$/.test(name)) return true;
  return ['.lib', '.exp'].some(ext => name.endsWith('-' + moduleName + ext) && /^Unreal(?:Editor|Game)-/.test(name));
}

// UBT can retain the previous unity translation unit beside its replacement.
// A .cpp.old suffix alone is not evidence that a file was generated.
function verifyUnity(file, bytes) {
  const lines = bytes.toString('utf8').replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/);
  if (lines.shift() !== '// This file is automatically generated at compile-time to include some subset of the user-created cpp files.' ||
      !lines.length || !lines.every(line => /^#include "[^"\p{Cc}]+\.cpp"$/u.test(line))) {
    throw new Error('Unexpected unity source: ' + file);
  }
}

function unityFiles(parts, names) {
  const current = `Module.${parts[2]}.cpp`;
  const pair = [current, current + '.old'];
  return parts.length === 3 && pair.every(file => names.includes(file)) ? pair : [];
}

function scan(ctx, dir, modules, parts = []) {
  const stat = check(ctx, dir, true);
  ctx.hash.update(JSON.stringify([parts, stat.dev, stat.ino]));
  const seen = new Set();
  if (parts.length === 3) ctx.scopes.push(parts.join('/'));
  const names = fs.readdirSync(dir).sort();
  const paired = unityFiles(parts, names);
  ctx.listings.set(dir, names);
  if (!names.length && parts.length > 0 && parts.length < 3) throw new Error('Unexpected empty scope: ' + dir);
  for (const name of names) {
    const file = path.join(dir, name);
    if (seen.has(name.toLowerCase())) throw new Error('Case collision: ' + file);
    seen.add(name.toLowerCase());
    const unityPair = paired.includes(name);
    if (unityPair || (parts.length === 3 && generated(name, parts[2]))) {
      const info = check(ctx, file, false);
      ctx.files.push({ file, size: info.size, ino: info.ino, mtimeMs: info.mtimeMs, ...(unityPair && { unityPair }) });
    } else if ((parts.length === 0 && /^[A-Za-z][A-Za-z0-9_]*$/.test(name)) ||
      (parts.length === 1 && CONFIGS.has(name)) || (parts.length === 2 && modules.has(name))) {
      scan(ctx, file, modules, [...parts, name]);
    } else {
      throw new Error('Unexpected intermediate: ' + file);
    }
  }
}

function digest(ctx) {
  const buffer = Buffer.allocUnsafe(256 * 1024);
  for (const item of ctx.files) {
    const fd = fs.openSync(item.file, 'r');
    try {
      const stat = fs.fstatSync(fd);
      if (stat.ino !== item.ino || stat.size !== item.size || stat.dev !== ctx.dev || stat.nlink !== 1) {
        throw new Error('Changed intermediate: ' + item.file);
      }
      ctx.hash.update(JSON.stringify(item));
      let total = 0;
      for (let n; (n = fs.readSync(fd, buffer)) > 0;) {
        if (item.unityPair) {
          if (total || n !== item.size) throw new Error('Unexpected unity source size: ' + item.file);
          verifyUnity(item.file, buffer.subarray(0, n));
        }
        ctx.hash.update(buffer.subarray(0, n));
        total += n;
      }
      if (item.unityPair && !total) throw new Error('Unexpected empty unity source: ' + item.file);
      if (total !== item.size || fs.fstatSync(fd).mtimeMs !== item.mtimeMs) throw new Error('Changed intermediate: ' + item.file);
    } finally {
      fs.closeSync(fd);
    }
  }
  return ctx.hash.digest('hex');
}

function inspect(projectDir, pluginName, guard) {
  const root = path.resolve(projectDir);
  validateUnrealName(pluginName);
  if (root === path.dirname(root) || fs.realpathSync.native(root) !== root || root.startsWith('\\\\')) {
    throw new Error('Expected a canonical local project root.');
  }
  const ctx = { ...guard, dev: fs.statSync(root).dev, paths: [], scopes: [], files: [], hash: createHash('sha256') };
  for (const dir of ancestors(root)) {
    if (dir === root || dir === path.dirname(root)) check(ctx, dir, true);
    else {
      if (!fs.lstatSync(dir).isDirectory()) throw new Error('Linked ancestor: ' + dir);
      ctx.paths.push(dir);
    }
  }
  const project = descriptor(root, '.uproject');
  check(ctx, project, false);
  ctx.hash.update(JSON.stringify(readJsonFile(project)));
  const plugins = child(root, 'Plugins');
  check(ctx, plugins, true);
  const plugin = child(plugins, pluginName);
  check(ctx, plugin, true);
  const modules = sourceModules(ctx, plugin, pluginName);
  const tree = path.join(plugin, ...SCOPE);
  let dir = plugin;
  for (const name of SCOPE) {
    dir = child(dir, name, true);
    if (!dir) {
      checkWindowsPaths(ctx);
      return { path: tree, files: 0, bytes: 0, scopes: [], digest: null };
    }
    check(ctx, dir, true);
  }
  if (fs.realpathSync.native(tree) !== tree) throw new Error('Unexpected canonical plugin output path.');
  scan(ctx, tree, modules);
  checkWindowsPaths(ctx);
  rejectTracked(tree);
  return {
    path: tree, files: ctx.files.length, bytes: ctx.files.reduce((sum, item) => sum + item.size, 0),
    scopes: ctx.scopes, digest: digest(ctx),
  };
}

export function inspectRecovery(projectDir, pluginName) {
  return inspect(projectDir, pluginName, { inventory: new Map(), listings: new Map() });
}

export function moveRecovery(projectDir, pluginName, expected) {
  const guard = { inventory: new Map(), listings: new Map() };
  const preview = inspect(projectDir, pluginName, guard);
  if (!isDeepStrictEqual(preview, expected)) throw new Error('Recovery preview changed. Review the plugin again.');
  if (!preview.digest) return { ...preview, destination: null };

  // A new sibling keeps rename on one volume. Record restore information before the only move.
  const folder = fs.mkdtempSync(path.join(path.dirname(path.resolve(projectDir)), '.ecu-recovery-'));
  verifyInventory(guard);
  const result = { ...preview, destination: path.join(folder, 'x64') };
  const manifest = path.join(folder, 'manifest.json');
  fs.writeFileSync(manifest, JSON.stringify({ version: 1, pluginName, ...result }, null, 2), { flag: 'wx', mode: 0o600 });
  if (fs.lstatSync(result.destination, { throwIfNoEntry: false })) throw new Error('Recovery destination already exists.');
  verifyInventory(guard);
  fs.renameSync(preview.path, result.destination);
  return result;
}
