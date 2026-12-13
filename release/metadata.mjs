import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { codexMetadata } from '../scripts/lib/targets/codex.mjs';
import { antigravityFiles, antigravityMetadata } from '../scripts/lib/targets/antigravity.mjs';
import { atomic, json, readJson, sourceVersion, safe } from '../cli/files.mjs';
import { newer, REPO, version } from '../cli/version.mjs';

const read = (root, name) => fs.readFileSync(path.join(root, name), 'utf8');
const badge = (v) => 'badge/version-' + v.replaceAll('-', '--') + '-informational" alt="Version ' + v + '"';
export function archiveName(v) {
  return 'ecu-' + version(v) + '.tgz';
}

function archiveExamples(text, v) {
  const section = text.match(/^### Install from a GitHub release\n[\s\S]*?(?=^### )/m)?.[0];
  if (!section) throw new Error('Missing GitHub archive examples');
  const link = '[v' + v + '](https://github.com/' + REPO + '/releases/tag/v' + v + ')';
  const rendered = section
    .replace(/\[v[\w.-]+\]\(https:\/\/github\.com\/[^/]+\/[^/]+\/releases\/tag\/v[\w.-]+\)/, link)
    .replace(/ecu-\d[\w.-]*\.tgz/g, archiveName(v));
  if (!rendered.includes(link) || !rendered.includes(archiveName(v)))
    throw new Error('Missing archive link or filename');
  return text.replace(section, () => rendered);
}

export function releasePaths(v) {
  return new Set([
    'package.json',
    '.claude-plugin/plugin.json',
    '.antigravity-plugin/plugin.json',
    '.codex-plugin/plugin.json',
    '.agents/plugins/marketplace.json',
    'README.md',
    'CHANGELOG.md',
    'docs/releases/' + v + '.md',
  ]);
}

export function generatedMetadata(root) {
  return [...codexMetadata(root), ...antigravityMetadata(root)];
}

export function check(root) {
  const v = sourceVersion(root);
  const marketplace = readJson(path.join(root, '.claude-plugin/marketplace.json'));
  if (!marketplace.plugins.some((p) => p.name === 'ecu' && p.source === './' && (!p.version || p.version === v)))
    throw new Error('Claude marketplace drift');
  const pkg = readJson(path.join(root, 'package.json'));
  if (
    !/^pnpm@\d+\.\d+\.\d+$/.test(pkg.packageManager) ||
    fs.existsSync(path.join(root, 'package-lock.json')) ||
    !read(root, 'pnpm-lock.yaml').trim()
  )
    throw new Error('Expected a single pinned pnpm lockfile');
  if (pkg.private !== true || Object.keys(pkg.dependencies ?? {}).length)
    throw new Error('Keep the repository private to npm and dependency-free');
  const readme = read(root, 'README.md');
  if (!readme.includes(badge(v))) throw new Error('README version badge drift');
  if (archiveExamples(readme, v) !== readme) throw new Error('README archive version drift');
  if (!read(root, 'CHANGELOG.md').includes('## [' + v + '] - ')) throw new Error('Missing changelog version');
  for (const file of generatedMetadata(root)) {
    if (!fs.readFileSync(safe(root, file.path)).equals(Buffer.from(file.content)))
      throw new Error('Generated file drift ' + file.path);
  }
  const agy = antigravityFiles(root).find((f) => f.path === 'plugin.json');
  if (JSON.parse(agy.content).version !== v) throw new Error('Antigravity version drift');
  return v;
}

function changes(text, old, v, fallback, date) {
  const [prefix, sections] = text.split('## [Unreleased]\n');
  if (!sections) throw new Error('Missing Unreleased heading');
  const index = sections.search(/^## \[/m);
  const body = sections.slice(0, index).trim() || fallback;
  if (index < 0 || !/^- /m.test(body)) throw new Error('Add release notes under Unreleased first');
  const base = 'https://github.com/' + REPO;
  const links =
    '[Unreleased]: ' + base + '/compare/v' + v + '...HEAD\n[' + v + ']: ' + base + '/releases/tag/v' + v;
  const log =
    prefix + '## [Unreleased]\n\n## [' + v + '] - ' + date + '\n\n' + body + '\n\n' + sections.slice(index);
  if (!log.includes('[' + old + ']')) throw new Error('Missing prior version');
  // Changelog sections sit beneath a version heading. Standalone notes need that level too.
  const notesBody = /^### /m.test(body) ? '## Release notes\n\n' + body : body;
  return {
    changelog: log.replace(/^\[Unreleased\]: .*$/m, links),
    notes: '# ECU ' + v + '\n\n' + notesBody + '\n',
  };
}

// Use the same renderer when preparing a release and replaying it from the approved dev revision.
export function releaseEdits(readSource, old, v, fallback, date = new Date().toISOString().slice(0, 10)) {
  const { changelog, notes } = changes(readSource('CHANGELOG.md'), old, v, fallback, date);
  const edits = new Map();
  for (const name of ['package.json', '.claude-plugin/plugin.json']) {
    edits.set(name, json({ ...JSON.parse(readSource(name)), version: v }));
  }
  edits.set('README.md', archiveExamples(readSource('README.md').replace(badge(old), badge(v)), v));
  edits.set('CHANGELOG.md', changelog);
  edits.set('docs/releases/' + v + '.md', notes);
  return edits;
}

export function prepare(root, v, dryRun, fallback = '') {
  const old = check(root);
  if (!newer(version(v), old)) throw new Error('Choose a newer release version');
  const edits = releaseEdits((name) => read(root, name), old, v, fallback);
  const note = 'docs/releases/' + v + '.md';
  if (fs.existsSync(path.join(root, note))) throw new Error('Release notes already exist');
  if (dryRun) return { from: old, to: v, note, dryRun };
  const saved = new Map();
  function write(name, text) {
    const file = safe(root, name);
    const before = fs.existsSync(file) ? fs.readFileSync(file) : null;
    if (before?.equals(Buffer.from(text))) return;
    saved.set(file, before);
    atomic(file, text);
  }
  try {
    for (const [name, content] of edits) write(name, content);
    for (const file of generatedMetadata(root)) write(file.path, file.content);
    return { from: old, to: check(root), note, dryRun };
  } catch (error) {
    for (const [file, bytes] of [...saved].reverse()) {
      if (bytes === null) fs.rmSync(file, { force: true });
      else atomic(file, bytes);
    }
    throw error;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [v, ...flags] = process.argv.slice(2);
  if (flags.some((f) => f !== '--write')) throw new Error('Use release:prepare -- X.Y.Z [--write]');
  process.stdout.write(
    json(v ? prepare(process.cwd(), v, !flags.includes('--write')) : { version: check(process.cwd()) }),
  );
}
