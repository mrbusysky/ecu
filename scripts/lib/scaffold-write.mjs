/** File ownership checks shared by plugin creation and module extension. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

function inspect(target) {
  const info = fs.lstatSync(target, { throwIfNoEntry: false });
  if (info?.isSymbolicLink() || (info?.isFile() && info.nlink !== 1)) {
    throw new Error('Refusing linked path ' + target);
  }
  return info;
}

function safeDirectory(dir) {
  const parent = path.dirname(dir);
  // macOS maps its system temporary directories to /private.
  if (parent === dir || (process.platform === 'darwin' && ['/var', '/tmp'].includes(dir))) return;
  safeDirectory(parent);
  const info = inspect(dir);
  if (info && !info.isDirectory()) throw new Error('Expected a directory at ' + dir);
}

function collision(target) {
  const parent = path.dirname(target);
  const name = path.basename(target).toLowerCase();
  if (!inspect(parent)) return null;
  return fs.readdirSync(parent).find((entry) => entry.toLowerCase() === name);
}

export function requireNewDirectory(dir) {
  safeDirectory(dir);
  const parent = path.dirname(dir);
  const existing = collision(parent);
  if (existing && existing !== path.basename(parent)) throw new Error('Case collision at ' + parent);
  if (collision(dir)) throw new Error(dir + ' already exists. Choose a new path.');
}

// Unreal discovers plugins in category subfolders, stopping at a plugin descriptor.
function* discover(dir, plugins) {
  if (!inspect(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const suffix = plugins ? '.uplugin' : '.build.cs';
  const matches = entries.filter(e => e.isFile() && e.name.toLowerCase().endsWith(suffix));
  for (const entry of matches) yield path.join(dir, entry.name);
  if (plugins && matches.length) return;
  for (const entry of entries) {
    if (!entry.isDirectory() || /^(?:\.git|\.vs|Intermediate|Saved|Binaries|DerivedDataCache)$/i.test(entry.name)) continue;
    yield* discover(path.join(dir, entry.name), plugins);
  }
}

function pluginHost(plugin) {
  for (let dir = path.dirname(plugin); dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (path.basename(dir).toLowerCase() !== 'plugins') continue;
    const root = path.dirname(dir);
    const projects = fs.readdirSync(root).filter(name => /\.uproject$/i.test(name));
    if (projects.length > 1) throw new Error('Ambiguous host project in ' + root);
    if (projects.length) return path.join(root, projects[0]);
  }
}

/** Check declared names and rules before previewing or writing. */
export function requireAvailableNames({ project, existingPlugin, pluginName, modules }) {
  const names = new Set(modules.map(name => name.toLowerCase()));
  const host = project ?? pluginHost(existingPlugin);
  const descriptors = new Set(existingPlugin ? [existingPlugin] : []);
  if (host) {
    descriptors.add(host);
    for (const plugin of discover(path.join(path.dirname(host), 'Plugins'), true)) {
      if (path.parse(plugin).name.toLowerCase() === pluginName?.toLowerCase())
        throw new Error('Plugin name collision with ' + plugin);
      descriptors.add(plugin);
    }
  }
  for (const file of descriptors) {
    const { data } = readDescriptor(file);
    for (const module of data.Modules ?? []) {
      if (names.has(module.Name.toLowerCase())) throw new Error('Module name collision with ' + module.Name + ' in ' + file);
    }
    for (const rule of discover(path.join(path.dirname(file), 'Source'), false)) {
      if (names.has(path.basename(rule).slice(0, -'.build.cs'.length).toLowerCase()))
        throw new Error('Module name collision with ' + rule);
    }
  }
}

function targetsFor(root, files) {
  safeDirectory(root);
  const used = new Set();
  return files.map(({ relPath, content }) => {
    const parts = relPath.split(/[\\/]/);
    if (parts.some((part) => !part || part === '.' || part === '..' || part.includes(':'))) {
      throw new Error('Refusing path outside ' + root + ': ' + relPath);
    }
    let target = root;
    for (const part of parts) {
      target = path.join(target, part);
      const existing = collision(target);
      if (existing && existing !== part) throw new Error('Case collision at ' + target);
      inspect(target);
    }
    const key = target.toLowerCase();
    if (used.has(key)) throw new Error('File collision at ' + target);
    used.add(key);
    if (inspect(target)) throw new Error(target + ' already exists.');
    return { target, content };
  });
}

function makeParents(dir, created) {
  if (inspect(dir)) return;
  makeParents(path.dirname(dir), created);
  fs.mkdirSync(dir);
  created.push({ target: dir, identity: inspect(dir) });
}

function undo({ target, content, identity }) {
  safeDirectory(path.dirname(target));
  const current = inspect(target);
  if (!current) return;
  if (current.ino !== identity.ino || current.dev !== identity.dev) throw new Error('Path replaced');
  if (content === undefined) fs.rmdirSync(target);
  else if (fs.readFileSync(target, 'utf8') === content) fs.unlinkSync(target);
  else throw new Error('File changed');
}

/** Create exclusively, replacing a descriptor only after all sources are present. */
export function writeNewFiles(rootDir, files, { dryRun, finalize } = {}) {
  const targets = targetsFor(path.resolve(rootDir), files);
  if (dryRun) return [];
  const created = [];
  try {
    for (const file of targets) {
      const parent = path.dirname(file.target);
      safeDirectory(parent);
      makeParents(parent, created);
      fs.writeFileSync(file.target, file.content, { flag: 'wx' });
      created.push({ ...file, identity: inspect(file.target) });
    }
    finalize?.();
    return targets.map((file) => file.target);
  } catch (error) {
    const retained = [];
    for (const file of created.reverse()) {
      try { undo(file); } catch { retained.push(file.target); }
    }
    if (retained.length) error.message += '. Inspect retained paths: ' + retained.join(', ');
    throw error;
  }
}

export function readDescriptor(file) {
  safeDirectory(path.dirname(file));
  const stat = inspect(file);
  if (!stat?.isFile()) throw new Error('Missing descriptor ' + file);
  const bytes = fs.readFileSync(file);
  const text = bytes.toString('utf8');
  if (!Buffer.from(text).equals(bytes)) throw new Error('Expected UTF-8 descriptor ' + file);
  const data = JSON.parse(text.replace(/^\uFEFF/, ''));
  if (!Number.isInteger(data?.FileVersion)) throw new Error('Invalid descriptor ' + file);
  return { data, text, hash: createHash('sha256').update(bytes).digest('hex'), mode: stat.mode };
}

export function assertWritable(file, original, expectedHash) {
  if (original.hash !== expectedHash) throw new Error('Descriptor changed since preview. Inspect ' + file);
  if (!(original.mode & 0o222)) throw new Error('Read-only descriptor ' + file);
  fs.accessSync(file, fs.constants.W_OK);
}

/** Find the top-level array in already parsed JSON, ignoring brackets inside strings and nested fields. */
function modulesEnd(text) {
  let depth = 0;
  let inside = false;
  let end;
  for (const { 0: token, index } of text.matchAll(/"(?:[^"\\]|\\.)*"|[[\]{}]/g)) {
    if (token.startsWith('"')) {
      if (depth === 1 && token === '"Modules"' && /^\s*:/.test(text.slice(index + token.length))) {
        if (end !== undefined) throw new Error('Ambiguous Modules in descriptor.');
        inside = true;
      }
    } else if (token === '[' || token === '{') depth++;
    else if (--depth === 1 && inside) {
      end = index;
      inside = false;
    }
  }
  if (end === undefined) throw new Error('Cannot locate the Modules array safely.');
  return end;
}

/** Splice only the new entry, retaining BOM, line endings and opaque vendor fields. */
export function moduleEdit({ data, text }, entry) {
  const end = data.Modules ? modulesEnd(text) : text.lastIndexOf('}');
  const prefix = text.slice(0, end).trimEnd();
  const newline = text.includes('\r\n') ? '\r\n' : '\n';
  const indent = text.match(/\n([ \t]+)"/)?.[1] ?? '\t';
  const comma = data.Modules?.length === 0 ? '' : ',';
  const addition = data.Modules ? JSON.stringify(entry) : '"Modules": [' + JSON.stringify(entry) + ']';
  const content = prefix + comma + newline + indent.repeat(data.Modules ? 2 : 1) + addition + text.slice(prefix.length);
  const expected = { ...data, Modules: [...(data.Modules ?? []), entry] };
  if (!isDeepStrictEqual(JSON.parse(content.trim()), expected)) throw new Error('Unexpected descriptor change.');
  return content;
}

export function replaceDescriptor(file, original, content) {
  const target = file + '.' + randomUUID() + '.tmp';
  safeDirectory(path.dirname(file));
  fs.writeFileSync(target, content, { flag: 'wx', mode: original.mode & 0o777 });
  const identity = inspect(target);
  try {
    assertWritable(file, readDescriptor(file), original.hash);
    fs.renameSync(target, file);
  } catch (error) {
    undo({ target, content, identity });
    throw error;
  }
}
