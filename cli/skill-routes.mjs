import fs from 'node:fs';
import { digest, installScope, safe, snapshot } from './files.mjs';
import { bundleDir } from './native.mjs';
import { isBundle, isPortable, skillDir } from './targets.mjs';
import { version } from './version.mjs';
import { CODEX_DIR, parseFrontmatter } from '../scripts/lib/targets/text.mjs';

// The installed files are evidence only. Never follow a path supplied by their text.
function regularFile(file, limit = 128 * 1024) {
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return null;
  if (!stat.isFile() || stat.nlink !== 1) throw new Error('Refusing linked or non-file skill data at ' + file);
  if (stat.size > limit) throw new Error('Refusing oversized skill data at ' + file);
  return stat;
}

function bounded(root, key, limit) {
  const file = safe(root, key);
  const stat = regularFile(file, limit);
  if (!stat) return null;
  const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
  try {
    const open = fs.fstatSync(fd);
    const bytes = Buffer.alloc(stat.size + 1);
    if (open.dev !== stat.dev || open.ino !== stat.ino || fs.readSync(fd, bytes) !== stat.size)
      throw new Error('Skill data changed during inspection at ' + file);
    return bytes.subarray(0, stat.size);
  } finally {
    fs.closeSync(fd);
  }
}

function record(scope) {
  const bytes = bounded(scope.dir, 'install-state.json', 2 * 1024 * 1024);
  if (!bytes) return null;
  try {
    const info = JSON.parse(bytes);
    if (info && typeof info === 'object' && !Array.isArray(info)) return info;
  } catch {
    // JSON parser messages may include local content.
  }
  throw new Error('Invalid ECU installation record at ' + scope.dir);
}

function cacheVersions(home, folder) {
  const dir = safe(home, folder);
  if (!fs.existsSync(dir)) return [];
  const versions = [];
  const handle = fs.opendirSync(dir);
  try {
    for (let count = 0, item; (item = handle.readSync()); count++) {
      if (count >= 64) throw new Error('Too many ECU cache entries at ' + dir);
      try {
        version(item.name);
      } catch {
        continue;
      }
      if (item.isSymbolicLink()) throw new Error('Refusing linked ECU cache under ' + dir);
      if (item.isDirectory()) versions.push(item.name);
    }
  } finally {
    handle.closeSync();
  }
  return versions.sort();
}

function pluginRoots(home, id, state) {
  if (id === 'antigravity') {
    return [
      {
        kind: 'plugin',
        base: safe(home, '.gemini/config/plugins/ecu'),
        manifest: 'plugin.json',
        folder: 'skills',
        prefix: 'agy/skills',
        state,
      },
    ];
  }
  const folder = id === 'codex' ? CODEX_DIR + '/skills' : 'skills';
  const plugin = { folder, manifest: '.' + id + '-plugin/plugin.json', prefix: 'current/' + folder };
  const roots = [{ ...plugin, kind: 'managed', base: safe(home, '.ecu/current'), state }];
  for (const market of ['managed', 'local']) {
    const parent = '.' + id + '/plugins/cache/ecu-' + market + '/ecu';
    for (const v of cacheVersions(home, parent))
      roots.push({ ...plugin, kind: market + '-cache', base: safe(home, parent + '/' + v), cacheVersion: v });
  }
  return roots;
}

function rootsFor(home, options, shared) {
  const { target, project, unreal } = options;
  const local = project && installScope(home, project, unreal);
  if (unreal) {
    const prefix = 'Skills/ECU';
    return [
      { kind: 'unreal', base: local.project, folder: prefix, prefix, state: record(local) },
      { kind: 'neighbor', base: local.project, folder: 'Skills', prefix },
    ];
  }
  const user = record(installScope(home));
  const roots = isPortable(target) ? [] : pluginRoots(home, target, user);
  if (!shared && !isPortable(target)) return roots;
  const projectState = local && record(local);
  const clients = shared ? [target, 'zed'].filter(isPortable) : [target];
  for (const id of clients) {
    const prefix = id + '/skills';
    const label = id === target ? '' : 'shared-';
    roots.push({ kind: label + 'user', base: home, folder: skillDir(id), prefix, state: user });
    if (!local) continue;
    const base = local.project;
    roots.push({ kind: label + 'project', base, folder: skillDir(id, true), prefix, state: projectState });
    if (isBundle(id))
      roots.push({
        kind: 'bundle',
        base,
        folder: bundleDir(id) + '/skills',
        prefix,
        recordedPrefix: id + '/bundle',
        state: projectState,
      });
  }
  return roots;
}

// Only literal direct references from the generated entry determine which guides are opened.
function links(text) {
  const literal = /`((?:<ecu>|<skills>|\$\{CLAUDE_PLUGIN_ROOT\})\/[\w./-]+\/(?:references\/[\w-]+|SKILL)\.md)`/g;
  return [...new Set(Array.from(text.matchAll(literal), (match) => match[1]))].sort();
}

function correctRoute(actual, expected) {
  try {
    return (
      parseFrontmatter(actual).data.name === parseFrontmatter(expected).data.name &&
      links(actual).join('\n') === links(expected).join('\n')
    );
  } catch {
    return false;
  }
}

function entriesFor(files, prefix, skill) {
  const entries = new Map();
  for (const key of Object.keys(files)) {
    if (!key.startsWith(prefix + '/') || !key.endsWith('/SKILL.md')) continue;
    const entry = key.slice(prefix.length + 1);
    const name = entry.split('/')[0].replace(/^ecu-/, '');
    if (!skill || name === skill) entries.set(name, entry);
  }
  return entries;
}

function checkRecord(copy, report, key, bytes, prefix) {
  const checksum = copy.state?.checksums?.[prefix + '/' + key];
  if (checksum) {
    report.checkedFiles++;
    if (!bytes || digest(bytes) !== checksum) report.modified.push(key);
  }
}

function checkManifest(copy, report) {
  const { base, manifest, folder, cacheVersion } = copy;
  const bytes = bounded(base, manifest);
  if (!bytes && !cacheVersion && !report.installedVersion) return false;
  checkRecord(copy, report, manifest, bytes, copy.prefix.split('/')[0]);
  try {
    const plugin = JSON.parse(bytes);
    report.declaredVersion = version(plugin.version);
    const skills = plugin.skills ?? './skills/';
    if (
      plugin.name === 'ecu' &&
      (!cacheVersion || cacheVersion === report.declaredVersion) &&
      typeof skills === 'string' &&
      skills.replace(/\/$/, '') === './' + folder
    )
      return true;
  } catch {
    // Report the path alone. A broken manifest should not hide other copies.
  }
  report.incorrectRoutes.push(manifest);
  return true;
}

function checkFile(copy, report, files, key, bytes, missing) {
  const encoded = files[copy.prefix + '/' + key];
  checkRecord(copy, report, key, bytes, copy.recordedPrefix ?? copy.prefix);
  if (!bytes) report[missing].push(key);
  else if (bytes.toString('base64') !== encoded) {
    report.different.push(key);
    if (
      missing !== 'missingPolicies' &&
      !correctRoute(bytes.toString(), Buffer.from(encoded, 'base64').toString())
    )
      report.incorrectRoutes.push(key);
  }
}

function checkPolicy(copy, report, files, entry, present) {
  const policy = entry.replace(/SKILL\.md$/, 'agents/openai.yaml');
  if (files[copy.prefix + '/' + policy]) {
    checkFile(copy, report, files, policy, bounded(report.root, policy), 'missingPolicies');
  } else if (present && regularFile(safe(report.root, policy))) {
    // Local metadata may affect selection. Its contents and effect are unknown.
    report.unexpectedPolicies.push(policy);
  }
}

function inspectCopy(copy, files, entries, candidates) {
  const { base, folder, prefix, manifest, kind, state } = copy;
  const root = safe(base, folder);
  const recorded = copy.recordedPrefix ?? prefix;
  const owned = Object.keys(state?.checksums ?? {}).some((k) => k.startsWith(recorded + '/'));
  const report = {
    kind,
    root,
    installedVersion: owned ? version(state.version) : null,
    declaredVersion: null,
    cacheVersion: copy.cacheVersion,
    checkedFiles: 0,
    modified: [],
    missingEntries: [],
    missingGuides: [],
    missingPolicies: [],
    unexpectedPolicies: [],
    different: [],
    incorrectRoutes: [],
  };
  if (entries.size === 1) report.entry = entries.values().next().value;
  const known = manifest ? checkManifest(copy, report) : owned || kind === 'unreal';
  let found = false;
  const guides = new Set();
  for (const [name, key] of entries) {
    const bytes = bounded(root, key);
    if (!known && !bytes) continue;
    found = true;
    checkFile(copy, report, files, key, bytes, 'missingEntries');
    checkPolicy(copy, report, files, key, Boolean(bytes));
    if (bytes && kind !== 'managed') candidates.get(name).push(root);
    const expected = Buffer.from(files[prefix + '/' + key], 'base64').toString();
    for (const link of links(expected)) {
      const guide = link.replace(/^(?:<skills>|.*\/skills)\//, '');
      if (guide.includes('/references/') && files[prefix + '/' + guide]) guides.add(guide);
    }
  }
  if (!found) return null;
  for (const key of guides) checkFile(copy, report, files, key, bounded(root, key), 'missingGuides');
  return report;
}

export function skillRoutes(home, source, options) {
  const client = options.unreal ? 'unreal' : options.target;
  const shared = client === 'codex' || client === 'deepseek';
  const reference = snapshot(source, shared ? [client, 'zed'] : [client]);
  const candidates = new Map();
  const roots = [];
  const problems = [];
  for (const copy of rootsFor(home, options, shared)) {
    const entries = entriesFor(reference.files, copy.prefix, options.skill);
    if (!entries.size) continue;
    for (const name of entries.keys()) if (!candidates.has(name)) candidates.set(name, []);
    if (copy.kind === 'managed' && !copy.state?.targets?.includes(client)) continue;
    const report = inspectCopy(copy, reference.files, entries, candidates);
    if (!report) continue;
    roots.push(report);
    const issues = [
      'modified',
      'different',
      'missingEntries',
      'missingGuides',
      'missingPolicies',
      'incorrectRoutes',
    ];
    if (issues.some((field) => report[field].length))
      problems.push({ root: report.root, issue: 'Review skill file differences before changing this copy' });
  }
  if (!candidates.size) throw new Error('Unknown ECU skill for this client');
  if (![...candidates.values()].some((paths) => paths.length))
    problems.push({ issue: 'No client skill entry found' });
  const competing = [...candidates]
    .filter(([, paths]) => paths.length > 1)
    .map(([skill, roots]) => ({ skill, roots }));
  return {
    client,
    skill: options.skill ?? null,
    source: reference.source,
    sourceVersion: reference.version,
    roots,
    competing,
    problems,
    activeSkill: 'unknown',
    nextCheck: options.unreal
      ? 'Compare the exact registry key and returned Skill file path with the project entry.'
      : 'Check the skill name and file path listed in the current client session against these roots.',
  };
}
