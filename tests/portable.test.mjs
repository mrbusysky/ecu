import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { execute } from '../cli/ecu.mjs';
import { portable, targets, clients as registry } from '../cli/targets.mjs';
import { detectClient } from '../cli/clients.mjs';
import { snapshot } from '../cli/files.mjs';
import { sourceAgents, sourceSkills } from '../scripts/lib/targets/common.mjs';
import { parseFrontmatter } from '../scripts/lib/targets/text.mjs';
import { makeTempDir, makeUnrealProject, removeDir } from './helpers.mjs';

// Test the public paths independently of the installer's path resolver.
const guide = fs.readFileSync(new URL('../docs/installation.md', import.meta.url), 'utf8');
const clients = [...guide.matchAll(/^\| `([\w-]+)` \| [^|]+ \| `~\/(.+?skills)\/` \| `(.*?skills)\/` \|/gm)];

test('the guide covers every portable client once', () => {
  assert.deepEqual(clients.map(([, id]) => id).sort(), [...portable].sort());
});

function lab(t) {
  const home = fs.realpathSync(makeTempDir('ecu skill user '));
  t.after(() => removeDir(home));
  const project = path.join(home, 'Game project');
  makeUnrealProject(project);
  const run = (...args) => execute([...args, '--offline'], { home });
  const local = (...args) => run(...args, '--project', project);
  return { home, project, run, local };
}

const root = path.resolve(import.meta.dirname, '..');
test('the npm README lists each installer target once with its supported integration', () => {
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  const section = readme.replaceAll('\r', '').split('## Supported clients\n')[1]?.split('\n## ')[0] ?? '';
  const listed = [];
  for (const line of section.split('\n').filter((row) => row.startsWith('| '))) {
    const [, group, names] = line.split('|').map((cell) => cell.trim());
    for (const [, id] of names.matchAll(/\(`([\w-]+)`\)/g)) {
      const entry = registry[id];
      assert.ok(entry, id);
      assert.ok(names.includes(entry.name + ' (`' + id + '`)'), id);
      const kind = entry.plugin
        ? 'Managed plugins'
        : entry.bundle
          ? 'Optional bundles'
          : entry.files.length
            ? 'Optional hooks'
            : 'Skills only';
      assert.equal(group, kind, id);
      listed.push(id);
    }
  }
  assert.deepEqual(listed.sort(), [...targets].sort());
});

test('doctor and checkout docs cover every capability without claiming client activation', async (t) => {
  const { run } = lab(t);
  const report = await run('doctor');
  const index = fs.readFileSync(path.join(root, 'docs/client-folders.md'), 'utf8');
  for (const id of targets) {
    assert.ok(Object.hasOwn(report.environment.programs, id === 'antigravity' ? 'agy' : id), id);
    const entry = registry[id];
    assert.ok(entry.executables.length > 0);
    assert.ok(index.includes('| `' + id + '` |'), id);
    assert.equal(entry.mcp, 'manual');
    assert.deepEqual(entry.scopes, portable.includes(id) ? ['user', 'project'] : ['user']);
    assert.ok(entry.agents);
  }
});

test('client detection handles aliases and Windows launchers without running them', (t) => {
  const { home } = lab(t);
  const exe = path.join(home, process.platform === 'win32' ? 'vibe.cmd' : 'vibe');
  fs.writeFileSync(exe, 'fixture', { mode: 0o755 });
  assert.equal(detectClient('mistral-vibe', home, { PATH: home }), exe);
  assert.equal(detectClient('kimi', home, { PATH: home }), null);
  assert.equal(detectClient('mistral-vibe', home, { PATH: '.' }), null);
});

test('DeepSeek Harness finds dsh and manages only its own skills', async (t) => {
  const { home, project, local } = lab(t);
  const launcher = path.join(home, process.platform === 'win32' ? 'dsh.cmd' : 'dsh');
  fs.writeFileSync(launcher, 'fixture', { mode: 0o755 });
  assert.equal(detectClient('deepseek', home, { PATH: home }), launcher);

  const shared = path.join(project, '.agents/skills/ecu-plan/SKILL.md');
  const profile = path.join(project, '.dsh/profiles/web/cordis.patch.yml');
  for (const file of [shared, profile]) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, 'existing');
  }
  await assert.rejects(local('install', '--target', 'deepseek', '--native'), /--native/);
  const result = await local('install', '--target', 'deepseek');
  const folder = path.join(project, '.dsh/skills');
  assert.equal(result.skillRoots.deepseek, folder);
  assert.deepEqual(result.clientCommands, []);
  assert.ok(fs.existsSync(path.join(folder, 'ecu-plan/SKILL.md')));
  assert.deepEqual((await local('install', '--target', 'deepseek')).changes, []);
  await local('uninstall');
  assert.ok(!fs.existsSync(path.join(folder, 'ecu-plan/SKILL.md')));
  for (const file of [shared, profile]) assert.equal(fs.readFileSync(file, 'utf8'), 'existing');
});

test('adding portable skills across versions reports refresh steps only for changed plugins', async (t) => {
  const { home, run } = lab(t);
  const old = path.join(home, 'previous checkout');
  for (const [key, data] of Object.entries(snapshot(root, ['codex']).files)) {
    const file = path.join(old, key.slice('current/'.length));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
  }
  for (const name of [
    'package.json',
    '.claude-plugin/plugin.json',
    '.codex-plugin/plugin.json',
    '.antigravity-plugin/plugin.json',
    '.agents/plugins/marketplace.json',
  ]) {
    const file = path.join(old, name);
    const manifest = JSON.parse(fs.readFileSync(file));
    (manifest.plugins?.[0] ?? manifest).version = '0.0.1';
    fs.writeFileSync(file, JSON.stringify(manifest));
  }
  await run('migrate', '--from', old, '--target', 'all');
  const preview = await run('install', '--target', 'kimi', '--dry-run');
  assert.ok(preview.changes.includes('current/.codex-plugin/plugin.json'));
  assert.deepEqual([...new Set(preview.clientCommands.map(([exe]) => exe))], ['claude', 'codex', 'agy']);
  assert.equal((await run('status')).installed, '0.0.1');
  const applied = await run('install', '--target', 'kimi');
  assert.equal(applied.registered, false);
  assert.deepEqual(applied.clientCommands, preview.clientCommands);
  assert.deepEqual((await run('install', '--target', 'zed', '--dry-run')).clientCommands, []);
  fs.unlinkSync(path.join(home, '.gemini/config/plugins/ecu/plugin.json'));
  const repair = await run('install', '--target', 'zed', '--dry-run');
  assert.deepEqual(
    repair.clientCommands.map(([exe]) => exe),
    ['agy'],
  );
  assert.equal((await run('rollback')).version, '0.0.1');
});

const skills = sourceSkills(root)
  .filter((name) => name !== 'install-rules')
  .map((name) => 'ecu-' + name);

for (const [, target, userDir, projectDir] of clients) {
  test(target + ' installs and removes skills in both scopes', async (t) => {
    const { home, project, run, local } = lab(t);
    const folder = path.join(home, userDir);
    const localFolder = path.join(project, projectDir);
    const preview = await run('install', '--target', target, '--dry-run');
    assert.deepEqual(preview.clientCommands, []);
    assert.deepEqual(fs.readdirSync(home), ['Game project']);
    assert.deepEqual((await run('install', '--target', target)).changes, preview.changes);
    assert.deepEqual(fs.readdirSync(folder).sort(), skills);
    const status = await run('doctor');
    assert.equal(status.skillRoots[target], folder);
    assert.deepEqual(status.problems, []);
    assert.deepEqual((await run('update')).changes, []);
    await local('setup', '--target', target);
    assert.equal((await local('status')).skillRoots[target], localFolder);
    assert.deepEqual(fs.readdirSync(localFolder).sort(), skills);
    await local('uninstall');
    assert.ok(fs.existsSync(path.join(folder, 'ecu-plan/SKILL.md')));
    assert.ok(!fs.existsSync(path.join(localFolder, 'ecu-plan/SKILL.md')));
    await run('uninstall');
    assert.ok(!fs.existsSync(path.join(folder, 'ecu-plan/SKILL.md')));
  });
}

test('the shared skill bundle has valid references, role guides and editor safeguards', async (t) => {
  const { run, project } = lab(t);
  const { skillRoots } = await run('install', '--target', 'kimi');
  const folder = skillRoots.kimi;
  const runtime = path.join(folder, 'ecu-unreal-standards');
  for (const script of [
    'build-project',
    'package-plugin',
    'lib/plugin-binary',
    'check-version',
    'lib/build-host',
    'lib/plugin-recovery',
  ]) {
    assert.ok(fs.statSync(path.join(runtime, 'scripts', script + '.mjs')).isFile());
  }
  const agents = sourceAgents(root).map((name) => name + '.md');
  assert.deepEqual(fs.readdirSync(path.join(runtime, 'agents')).sort(), agents);
  for (const name of skills) {
    const { data } = parseFrontmatter(fs.readFileSync(path.join(folder, name, 'SKILL.md'), 'utf8'));
    assert.equal(data.name, name);
    assert.match(name, /^ecu-[a-z0-9-]+$/);
    assert.ok(data.description.length > 0 && data.description.length <= 1024);
  }
  for (const file of fs.readdirSync(folder, { recursive: true }).filter((f) => f.endsWith('.md'))) {
    const body = fs.readFileSync(path.join(folder, file), 'utf8');
    assert.doesNotMatch(
      body,
      /ECU_ROOT|CLAUDE_PLUGIN_ROOT|\$ARGUMENTS|ecu:|\.claude\/|mcp__unreal-mcp__|Antigravity|undefined|Manage MCP Servers/,
      file,
    );
    for (const [, base, rel] of body.matchAll(/<(ecu|skills)>\/([a-z0-9./_-]+\.(?:mjs|md))/gi))
      assert.ok(fs.existsSync(path.join(base === 'ecu' ? runtime : folder, rel)), file + ' -> ' + rel);
  }
  const build = fs.readFileSync(path.join(folder, 'ecu-build/SKILL.md'), 'utf8');
  assert.match(build, /explicit request/);
  assert.match(build, /Never close, restart or exit the editor/);
  const result = spawnSync(process.execPath, [path.join(runtime, 'scripts/ue-env.mjs')], {
    cwd: project,
    env: { ...process.env, ECU_IN_EDITOR: '1' },
    encoding: 'utf8',
    timeout: 15000,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).inEditor, true);
});

test('project installs reject plugin targets, links and unowned files before writing', async (t) => {
  const { home, project, local, run } = lab(t);
  await assert.rejects(local('install', '--target', 'codex,kimi'), /project/);
  await assert.rejects(run('setup', '--target', 'kimi', '--project', home), /home/);
  const outside = path.join(home, 'outside');
  fs.mkdirSync(outside);
  const dir = path.join(project, '.kimi-code');
  fs.symlinkSync(outside, dir, 'junction');
  await assert.rejects(local('install', '--target', 'kimi'), /linked/);
  assert.deepEqual(fs.readdirSync(outside), []);
  fs.unlinkSync(dir);
  const file = path.join(dir, 'skills/ecu-plan/SKILL.md');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, 'owned by user');
  const before = fs.readdirSync(project, { recursive: true }).sort();
  await assert.rejects(local('install', '--target', 'portable'), /unmanaged/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'owned by user');
  assert.deepEqual(fs.readdirSync(project, { recursive: true }).sort(), before);
});

test('adding skills keeps the legacy clients intact and rollback restores that selection', async (t) => {
  const { home, run } = lab(t);
  const existing = ['claude', 'codex', 'antigravity'];
  const original = await run('install', '--target', existing.join(','));
  assert.deepEqual((await run('setup', '--target', 'all', '--dry-run')).targets, existing);
  const extra = await run('install', '--target', 'portable');
  assert.deepEqual(extra.targets, [...existing, ...portable]);
  assert.deepEqual((await run('install', '--target', 'portable', '--dry-run')).changes, []);
  assert.ok(extra.changes.every((key) => portable.includes(key.split('/')[0])));
  assert.deepEqual(extra.clientCommands, []);
  assert.deepEqual((await run('rollback')).targets, original.targets);
  // 0.2.2 validates every target in the previous snapshot even for a read-only status check.
  const state = JSON.parse(fs.readFileSync(path.join(home, '.ecu/install-state.json'), 'utf8'));
  assert.equal(state.previous, null);
  const restored = await run('status');
  assert.deepEqual(restored.problems, []);
  assert.equal(restored.previous, extra.version);
  assert.deepEqual((await run('rollback')).targets, extra.targets);
  assert.deepEqual((await run('rollback')).targets, original.targets);
  const file = path.join(home, '.kimi-code/skills/ecu-plan/SKILL.md');
  await run('install', '--target', 'kimi');
  fs.unlinkSync(file);
  assert.deepEqual((await run('repair')).changes, ['kimi/skills/ecu-plan/SKILL.md']);
  fs.writeFileSync(file, 'edited');
  await assert.rejects(run('update'), /modified/);
  await run('uninstall');
  assert.equal(fs.readFileSync(file, 'utf8'), 'edited');
});

test('a project keeps separate settings and rollback history without writing configuration into the repo', async (t) => {
  const { project, local, run } = lab(t);
  const config = path.join(project, '.cursor/mcp.json');
  fs.mkdirSync(path.dirname(config));
  fs.writeFileSync(config, 'personal settings');
  await local('setup', '--target', 'cursor, cursor', '--checks', 'off');
  assert.deepEqual((await local('status')).targets, ['cursor']);
  await local('install', '--target', 'grok');
  assert.deepEqual((await local('rollback')).targets, ['cursor']);
  assert.equal((await run('status')).installed, null);
  assert.equal(fs.existsSync(path.join(project, '.ecu')), false);
  await local('uninstall');
  assert.equal(fs.readFileSync(config, 'utf8'), 'personal settings');
  await assert.rejects(local('install', '--target', 'all'), /project/);
  await assert.rejects(local('install', '--target', 'kimi,../other'), /target/);
});
