/** Only copy regular, unlinked inputs. UAT may clear -Package and write into -Plugin. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';

function regular(file) {
  const stat = fs.lstatSync(file, { bigint: true });
  if (stat.isSymbolicLink() || (stat.isFile() && stat.nlink !== 1n))
    throw new Error('Linked path in package workflow: ' + file);
  if (!stat.isFile() && !stat.isDirectory()) throw new Error('Special file: ' + file);
  return stat;
}

function* ancestors(dir) {
  for (;;) {
    yield dir;
    if (path.dirname(dir) === dir) break;
    dir = path.dirname(dir);
  }
}

export function checked(file) {
  const absolute = path.resolve(file);
  for (const item of ancestors(absolute)) regular(item);
  return fs.realpathSync.native(absolute);
}

export function enclosingProject(dir, output = false) {
  const boundaries = [fs.realpathSync.native(os.tmpdir()), os.homedir()];
  for (const parent of ancestors(dir)) {
    if (boundaries.includes(parent)) break;
    const entries = fs.readdirSync(parent);
    if (output && (entries.some(name => /\.uplugin$/i.test(name)) ||
        fs.existsSync(path.join(parent, 'Engine/Build/Build.version'))))
      throw new Error('Package destination inside a plugin or engine');
    const projects = entries.filter(name => /\.uproject$/i.test(name));
    if (projects.length > 1) throw new Error('Ambiguous project in ' + parent);
    if (projects.length) return checked(path.join(parent, projects[0]));
  }
  return null;
}

export function inside(root, file) {
  const rel = path.relative(root.toLowerCase(), file.toLowerCase());
  return !path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep);
}

export function freshOutput(file, roots) {
  const absolute = path.resolve(file);
  const parent = checked(path.dirname(absolute));
  const output = path.join(parent, path.basename(absolute));
  const leaf = path.basename(output);
  if (!leaf || /[:*?"<>|]|[. ]$/.test(leaf) || /^(con|nul|prn|aux|com\d|lpt\d)(\.|$)/i.test(leaf))
    throw new Error('Invalid output folder name');
  if (fs.lstatSync(output, { throwIfNoEntry: false }) ||
      fs.readdirSync(parent).some(name => name.toLowerCase() === leaf.toLowerCase()))
    throw new Error('Package destination already exists: ' + output);
  if (roots.some(root => inside(root, output)) || enclosingProject(parent, true))
    throw new Error('Package destination inside a project, plugin or engine');
  return output;
}

function generated(relative) {
  return /^(?:Intermediate|Saved|DerivedDataCache|\.git|\.vs)(\/|$)/i.test(relative) ||
    /^Binaries\/(Win64|Linux|Mac)\/((lib)?Unreal(Editor|Game)[.-]|[^/]+\.modules$)/i.test(relative);
}

function digest(file, buffer) {
  const hash = createHash('sha256');
  const fd = fs.openSync(file, 'r');
  try {
    let size;
    while ((size = fs.readSync(fd, buffer)) > 0) hash.update(buffer.subarray(0, size));
    return hash.digest('hex');
  } finally {
    fs.closeSync(fd);
  }
}

export function packageHash(files) {
  const hash = createHash('sha256');
  for (const [key, { sha256 }] of files) hash.update(JSON.stringify([key, sha256]));
  return hash.digest('hex');
}

export function inventory(root, input = false) {
  checked(root);
  const files = new Map();
  const buffer = Buffer.allocUnsafe(256 * 1024);
  function walk(dir) {
    const names = fs.readdirSync(dir).sort();
    if (new Set(names.map(name => name.toLowerCase())).size !== names.length)
      throw new Error('Ambiguous package files in ' + dir);
    for (const name of names) {
      const file = path.join(dir, name);
      const key = path.relative(root, file).split(path.sep).join('/');
      const stat = regular(file);
      if (input && generated(key)) continue;
      if (stat.isDirectory()) walk(file);
      else {
        const sha256 = digest(file, buffer);
        files.set(key, { bytes: Number(stat.size), sha256 });
      }
    }
  }
  walk(root);
  return { root, files, hash: packageHash(files) };
}

// Claim every directory and file exclusively, including the final deliverable.
export function copyVerified(source, destination) {
  fs.mkdirSync(destination);
  const created = new Set([destination]);
  for (const key of source.files.keys()) {
    const file = path.join(source.root, key);
    const target = path.join(destination, key);
    regular(file);
    const missing = [];
    for (const dir of ancestors(path.dirname(target))) {
      if (created.has(dir)) break;
      missing.push(dir);
    }
    for (const dir of missing.reverse()) {
      fs.mkdirSync(dir);
      created.add(dir);
    }
    checked(path.dirname(target));
    fs.copyFileSync(file, target, fs.constants.COPYFILE_EXCL);
  }
  if (inventory(destination).hash !== source.hash)
    throw new Error('Package inputs changed during copy: ' + source.root);
}

export function withWorkspace(output, build) {
  const dir = fs.mkdtempSync(path.join(path.dirname(output), '.ecu-plugin-'));
  const original = regular(dir);
  function cleanup() {
    const current = regular(dir);
    if (checked(dir) !== dir || current.dev !== original.dev || current.ino !== original.ino)
      throw new Error('Package workspace changed. Inspect manually: ' + dir);
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
  try {
    return build(dir);
  } finally {
    cleanup();
  }
}
