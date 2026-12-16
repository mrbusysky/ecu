import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { antigravityFiles } from '../scripts/lib/targets/antigravity.mjs';
import { portableFiles } from '../scripts/lib/targets/portable.mjs';
import { codexBuild } from '../scripts/lib/targets/codex.mjs';
import { claudeText } from '../scripts/lib/targets/text.mjs';
import { CODEX_DIR } from '../scripts/lib/targets/common.mjs';
import { uniqueProject } from '../scripts/lib/uproject.mjs';
import { isPortable, skillDir } from './targets.mjs';
import { bundleDir, isBundle, nativeFiles, nativePaths } from './native.mjs';
import { version } from './version.mjs';

export const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
export const json = (data) => JSON.stringify(data, null, 2) + '\n';
export const read = (file) => {
  try {
    return fs.readFileSync(file);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    return null;
  }
};
export function readJson(file, fallback = null) {
  const bytes = read(file);
  return bytes === null ? fallback : JSON.parse(bytes);
}
export function safe(base, rel) {
  const parts = rel.split('/');
  if (!parts.every((p) => /^[a-z0-9_.-]+$/i.test(p) && !p.endsWith('.'))) throw new Error('Unsafe managed path');
  let file = base;
  for (const part of ['', ...parts]) {
    file = path.join(file, part);
    if (fs.lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink())
      throw new Error('Refusing linked path ' + file);
  }
  return file;
}
export function atomic(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    fs.writeFileSync(tmp, data, { flag: 'wx', mode: 0o600 });
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

const unrealRoot = 'Skills/ECU';

export function installScope(home, folder, unreal = false) {
  // Keep rollback data outside the project. Never trust a checkout's installation journal.
  let project;
  if (folder) {
    if (!fs.lstatSync(folder).isDirectory()) throw new Error('Use an existing, unlinked project directory');
    project = fs.realpathSync(folder);
    if (project === fs.realpathSync(home) || project === path.parse(project).root)
      throw new Error('Choose a project folder outside the home or filesystem root itself');
  }
  // Engine skills have their own journal so removing them never removes a client's copy.
  let dir = safe(home, project ? '.ecu/projects/' + digest(project) : '.ecu');
  if (unreal) {
    if (!project) throw new Error('Unreal skills require --project FOLDER');
    uniqueProject(project);
    dir = safe(dir, 'unreal');
  }
  return { home, project, unreal: unreal ? safe(project, unrealRoot) : undefined, dir };
}

export function layout(home, folder, unreal = false) {
  const scope = installScope(home, folder, unreal);
  const { dir } = scope;
  return {
    ...scope,
    current: safe(home, '.ecu/current'),
    agy: safe(home, '.gemini/config/plugins/ecu'),
    state: safe(dir, 'install-state.json'),
    journal: safe(dir, 'pending.json'),
    config: safe(dir, 'config.json'),
    cache: safe(dir, 'cache/releases.json'),
  };
}
export function skillLocation(paths, id, parts = [], bundled = false) {
  const root = bundled ? bundleDir(id) + '/skills' : skillDir(id, paths.project);
  return safe(paths.project ?? paths.home, [root, ...parts].join('/'));
}
export function location(paths, key) {
  if (paths.unreal) {
    if (!key.startsWith(unrealRoot + '/') || !/^ecu-[a-z0-9-]+\//.test(key.slice(unrealRoot.length + 1)))
      throw new Error('Invalid Unreal skill path');
    return safe(paths.project, key);
  }
  const [group, ...parts] = key.split('/');
  if (isPortable(group)) {
    if (paths.project && parts[0] === 'native') {
      const file = parts.slice(1).join('/');
      if (!nativePaths(group).includes(file)) throw new Error('Invalid native path');
      return safe(paths.project, file);
    }
    const bundled = paths.project && isBundle(group) && parts[0] === 'bundle';
    if ((!bundled && parts[0] !== 'skills') || !/^ecu-[a-z0-9-]+$/.test(parts[1]) || parts.length < 3)
      throw new Error('Invalid skill path');
    return skillLocation(paths, group, parts.slice(1), bundled);
  }
  if (paths.project) throw new Error('Invalid project target');
  if (!['current', 'agy'].includes(group)) throw new Error('Invalid managed root');
  return safe(paths[group], parts.join('/'));
}

// Old archives and migrated checkouts have none of these files. Never copy an entire assets directory.
const agyManifest = '.antigravity-plugin/plugin.json';
const agyFiles = [agyManifest, '.antigravity-plugin/hooks.json', 'hooks.json', 'assets/icon.png'];

// Both the release packer and installer use the same explicit distribution boundary.
export function payload(root, includeCli = false) {
  const names = ['LICENSE', 'README.md', 'package.json'];
  if (fs.existsSync(safe(root, agyManifest))) names.push(...agyFiles);
  for (const name of [
    'install.sh',
    'install.ps1',
    'COMPATIBILITY.md',
    'docs/installation.md',
    'docs/troubleshooting.md',
  ]) {
    if (fs.existsSync(safe(root, name))) names.push(name);
  }
  const folders = [
    '.agents/plugins',
    '.claude-plugin',
    '.codex-plugin',
    'agents',
    'hooks',
    'scripts',
    'skills',
    'templates',
  ];
  if (includeCli) folders.push('cli');
  if (!readJson(safe(root, 'package.json')).private) folders.push(CODEX_DIR);
  for (const folder of folders) {
    for (const p of fs.readdirSync(safe(root, folder), { recursive: true })) {
      const key = folder + '/' + p.split(path.sep).join('/');
      const file = safe(root, key);
      if (fs.statSync(file).isDirectory()) continue;
      if (/(?:^|\/)ECU-(?:scope|handoff)\.md$/i.test(key) || !/\.(?:mjs|md|tmpl|json|toml|yaml|png)$/.test(key))
        throw new Error('Unexpected payload ' + key);
      names.push(key);
    }
  }
  return names.sort();
}

// Both managed marketplaces share one tree. Preserve the exact build from published archives,
// but render a checkout from source without trusting or writing any local build products.
export function* distribution(root, names) {
  const checkout = readJson(safe(root, 'package.json')).private;
  for (const name of names) {
    const bytes = fs.readFileSync(safe(root, name));
    const render = checkout && /^(skills|agents)\/.*\.md$/.test(name);
    yield [name, render ? Buffer.from(claudeText(bytes.toString('utf8'))) : bytes];
  }
  if (checkout) {
    for (const { path, content } of codexBuild(root)) yield [path, Buffer.from(content)];
  }
}

export function sourceVersion(root) {
  const v = version(readJson(safe(root, 'package.json')).version);
  const manifests = ['.claude-plugin/plugin.json', '.codex-plugin/plugin.json'];
  if (fs.existsSync(safe(root, agyManifest))) manifests.push(agyManifest);
  for (const f of manifests) {
    const item = readJson(safe(root, f));
    if (item.name !== 'ecu' || item.version !== v) throw new Error('Inconsistent ECU manifest ' + f);
  }
  if (readJson(safe(root, '.agents/plugins/marketplace.json')).plugins[0].version !== v)
    throw new Error('Marketplace version mismatch');
  return v;
}
export function snapshot(root, selected, native = []) {
  const v = sourceVersion(root);
  const files = {};
  const names = new Set(payload(root, fs.existsSync(path.join(root, 'cli/ecu.mjs'))));
  if (selected.includes('codex') || selected.includes('claude')) {
    for (const [n, content] of distribution(root, names)) {
      let bytes = content;
      if (n.endsWith('/marketplace.json')) {
        const market = JSON.parse(bytes);
        market.name = 'ecu-managed';
        bytes = Buffer.from(json(market));
      }
      files['current/' + n] = bytes.toString('base64');
    }
  }
  function include(items, groups) {
    for (const item of items) {
      if (item.from && !names.has(item.from)) throw new Error('Unexpected runtime file ' + item.from);
      const bytes = item.from ? fs.readFileSync(safe(root, item.from)) : Buffer.from(item.content);
      const encoded = bytes.toString('base64');
      for (const group of groups) {
        const rel =
          native.includes(group) && isBundle(group) ? item.path.replace(/^skills\//, 'bundle/') : item.path;
        const key = group === 'unreal' ? rel.replace(/^skills\//, unrealRoot + '/') : group + '/' + rel;
        files[key] = encoded;
      }
    }
  }
  if (selected.includes('antigravity')) include(antigravityFiles(root), ['agy']);
  const clients = selected.filter((id) => id === 'unreal' || isPortable(id));
  if (clients.length) include(portableFiles(root), clients);
  for (const id of native) {
    if (!clients.includes(id)) throw new Error('Native target is not selected');
    include(
      nativeFiles(id, v, (file) => fs.readFileSync(safe(root, file), 'utf8')),
      [id],
    );
  }
  const source = readJson(path.join(root, 'package.json')).private ? 'checkout' : 'package';
  return { version: v, source, targets: selected, ...(native.length && { native }), files };
}
