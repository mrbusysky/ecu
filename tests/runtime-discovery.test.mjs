import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeTempDir, removeDir } from './helpers.mjs';
import { resolveEngineDir } from '../scripts/lib/engine.mjs';
import { readUnrealMcpConfig } from '../scripts/lib/mcp-config.mjs';
import { execute } from '../cli/ecu.mjs';
import { snapshot } from '../cli/files.mjs';
import { describeProject } from '../scripts/lib/project.mjs';
import { probeServer } from '../hooks/scripts/lib/session.mjs';

function fixture(t) {
  const root = makeTempDir('ecu-discovery-');
  t.after(() => removeDir(root));
  const write = (name, value) => {
    const file = path.join(root, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value));
    return file;
  };
  const engine = (name, minor = 9) => {
    write(name + '/Engine/Build/Build.version', { MajorVersion: 5, MinorVersion: minor });
    return path.join(root, name);
  };
  const env = { ProgramFiles: root, ProgramData: root };
  const resolve = (extra = {}) => resolveEngineDir({
    association: '5.9', platform: 'win32', env, uprojectDir: root, regQuery: () => null, ...extra,
  });
  return { root, write, engine, env, resolve };
}

test('Windows resolves the exact project version when the registry is missing or stale', (t) => {
  const { engine, resolve, env } = fixture(t);
  const current = engine('Epic Games/UE_5.9');
  const older = engine('Epic Games/UE_5.8', 8);
  const regQuery = () => '    InstalledDirectory    REG_SZ    ' + older;
  assert.equal(resolve().engineDir, current);
  assert.equal(resolve({ regQuery }).engineDir, current);
  assert.equal(resolve({ association: '5.8' }).engineDir, older);
  assert.equal(resolve({ association: '5.7' }).engineDir, null);
  assert.equal(resolve({ env: { ...env, UE_ENGINE_DIR: older } }).engineDir, null);
  assert.equal(resolve({ env: { ...env, UE_ENGINE_DIR: path.join(current, 'missing') } }).engineDir, null);
  assert.equal(resolve({ association: '' }).engineDir, null);
});

test('Launcher metadata takes precedence over the default path and ignores invalid entries', (t) => {
  const { engine, resolve, write } = fixture(t);
  const dir = engine('Custom drive/UE');
  const fallback = engine('Epic Games/UE_5.9');
  const metadata = 'Epic/UnrealEngineLauncher/LauncherInstalled.dat';
  write(metadata, { InstallationList: [
    null, { AppName: 'UE_5.9', InstallLocation: '../relative' },
    { AppName: 'UE_5.9', InstallLocation: dir },
  ] });
  assert.equal(resolve().engineDir, dir);
  assert.equal(resolve({ regQuery: () => '    InstalledDirectory    REG_SZ    ' + fallback }).engineDir, fallback);
  write(metadata, '{broken');
  assert.equal(resolve().engineDir, fallback);
  write('Epic Games/UE_5.9/Engine/Build/Build.version', '{}');
  assert.equal(resolve().engineDir, null);
});

test('MCP lookup is scoped to the active client, including absent configuration', (t) => {
  const { root, write } = fixture(t);
  const read = (harness) => readUnrealMcpConfig(root, { homeDir: root, harness });
  const url = 'http://127.0.0.1:8123/mcp';
  write('.mcp.json', { mcpServers: { 'unreal-mcp': { url } } });
  assert.equal(read('claude').url, url);
  assert.equal(read('codex').url, null);
  assert.equal(read('antigravity').url, null);
  write('.codex/config.toml', '[mcp_servers.unreal-mcp]\nurl = "http://localhost:8111/mcp"');
  assert.equal(read('codex').url, 'http://localhost:8111/mcp');
  assert.equal(read('claude').url, url);
});

test('Antigravity skips blank and malformed files, preserves warnings, and leaves files intact', (t) => {
  const { root, write } = fixture(t);
  const file = write('.agents/mcp_config.json', ' \r\n');
  write('.gemini/config/mcp_config.json', 'not-json-private');
  const read = () => readUnrealMcpConfig(root, { homeDir: root, harness: 'antigravity' });
  assert.match(read().problem, /empty/);
  const url = 'http://localhost:9000/mcp';
  const source = write('.gemini/antigravity-ide/mcp_config.json', { mcpServers: { 'unreal-mcp': { serverUrl: url } } });
  const found = read();
  assert.equal(found.url, url);
  assert.equal(found.source, source);
  assert.equal(found.problem, null);
  assert.equal(found.warnings.length, 2);
  assert.doesNotMatch(JSON.stringify(found), /not-json-private/);
  assert.equal(fs.readFileSync(file, 'utf8'), ' \r\n');
});

test('the same project uses editor MCP or a client-specific terminal config', (t) => {
  const { root, write } = fixture(t);
  const file = write('Demo.uproject', {});
  write('.mcp.json', '{malformed');
  write('.codex/config.toml', '[mcp_servers.unreal-mcp]\nurl="http://localhost:8001/mcp"');
  assert.equal(describeProject(file, { harness: 'codex' }).mcpUrl, 'http://localhost:8001/mcp');
  assert.match(describeProject(root, { harness: 'claude' }).mcpProblem, /valid JSON/);
  for (const harness of ['claude', 'codex', 'antigravity']) {
    const p = describeProject(root, { harness, inEditor: true });
    assert.deepEqual([p.mcpUrl, p.mcpSource, p.mcpProblem], [null, null, null]);
  }
});

test('an MCP check never follows a redirect or uses an invalid endpoint', async (t) => {
  const { root, write } = fixture(t);
  for (const url of ['https://example.com/mcp', 'invalid', 'http://user@127.0.0.1/mcp']) {
    write('.mcp.json', { mcpServers: { 'unreal-mcp': { url } } });
    assert.equal(readUnrealMcpConfig(root, { harness: 'claude' }).url, null);
  }
  let mode;
  await probeServer('http://localhost:8000/mcp', { fetchImpl: async (_, options) => { mode = options.redirect; } });
  assert.equal(mode, 'error');
});

test('an explicit missing project file does not select a sibling', (t) => {
  const { root, write } = fixture(t);
  write('Other.uproject', {});
  assert.equal(describeProject(path.join(root, 'Missing.uproject')), null);
});

test('Doctor uses the project association and reports the installed user plugins for a project', async (t) => {
  const { root, write, engine } = fixture(t);
  const dir = engine('Engine58', 8);
  const file = write('Game/Demo.uproject', { EngineAssociation: '5.8' });
  write('.ecu/install-state.json', { version: '0.3.1' });
  write('.codex/plugins/cache/ecu-managed/ecu/0.3.1/.codex-plugin/plugin.json', { name: 'ecu', version: '0.3.1' });
  const previous = process.env.UE_ENGINE_DIR;
  process.env.UE_ENGINE_DIR = dir;
  t.after(() => {
    if (previous === undefined) delete process.env.UE_ENGINE_DIR;
    else process.env.UE_ENGINE_DIR = previous;
  });
  const { environment } = await execute(['doctor', '--project', file, '--offline'], { home: root });
  assert.equal(environment.engine, dir);
  assert.equal(environment.acp.codex.plugin.matches, true);
  assert.equal(environment.acp.codex.plugin.hooks, false);
});

async function checkStaleCache(doctor, version, entry, guides, cache) {
  const stale = await doctor();
  assert.equal(stale.sourceVersion, version);
  assert.equal(stale.activeSkill, 'unknown');
  assert.match(stale.nextCheck, /path/i);
  assert.equal(stale.environment, undefined);
  const managed = stale.roots.find((r) => r.kind === 'managed');
  assert.equal(managed.installedVersion, version);
  assert.equal(managed.checkedFiles, 2 + guides.length);
  assert.deepEqual(managed.modified, []);
  const cached = stale.roots.find((r) => r.kind === 'managed-cache');
  assert.equal(cached.declaredVersion, version);
  assert.equal(cached.checkedFiles, 0);
  assert.deepEqual(cached.different, [entry]);
  assert.deepEqual(cached.missingGuides, guides);
  assert.deepEqual(cached.incorrectRoutes, []);
  assert.deepEqual(stale.competing, []);
  assert.ok(stale.problems.length);

  fs.unlinkSync(cache);
  const missing = (await doctor()).roots.find((r) => r.kind === 'managed-cache');
  assert.deepEqual(missing.missingEntries, [entry]);
  assert.deepEqual(missing.missingGuides, guides);
  return cached;
}

test('skill Doctor separates the installed record, versioned caches and shared project entries', async (t) => {
  const { root: home, write } = fixture(t);
  const project = path.dirname(write('Game/Demo.uproject', {}));
  const run = (...args) => execute([...args, '--offline'], { home });
  const installed = await run('install', '--target', 'codex');
  const { version } = installed;
  const base = '.codex/plugins/cache/ecu-managed/ecu/' + version;
  const entry = 'blueprint/SKILL.md';
  const guide = 'unreal-standards/references/blueprints.md';
  const guides = ['unreal-standards/references/blueprint-authoring.md', guide];
  const folder = '.codex-build/skills/';
  const copy = (rel) => fs.readFileSync(path.join(home, '.ecu/current', rel), 'utf8');
  const manifest = copy('.codex-plugin/plugin.json');
  const plugin = write(base + '/.codex-plugin/plugin.json', manifest);
  const source = copy(folder + entry);
  const cache = write(base + '/' + folder + entry, source.replace('read-only', 'read-ONLY'));
  const doctor = () => run('doctor', '--target', 'codex', '--project', project, '--skill', 'blueprint');
  assert.deepEqual((await run('status')).problems, []);
  const cached = await checkStaleCache(doctor, version, entry, guides, cache);
  for (const item of guides) write(base + '/' + folder + item, copy(folder + item));
  fs.writeFileSync(cache, source);
  await run('install', '--target', 'zed', '--project', project);
  const mixed = await doctor();
  const shared = path.join(fs.realpathSync(project), '.agents/skills');
  assert.deepEqual(mixed.competing, [{ skill: 'blueprint', roots: [cached.root, shared] }]);
  assert.deepEqual(mixed.problems, []);
  assert.deepEqual((await run('doctor', '--target', 'codex')).competing, []);

  const pluginKey = '.codex-plugin/plugin.json';
  const changed = JSON.stringify({ ...JSON.parse(manifest), version: '1.2.3' });
  write('.ecu/current/' + pluginKey, changed);
  fs.writeFileSync(plugin, changed);
  const drift = await doctor();
  assert.deepEqual(drift.roots.find((r) => r.kind === 'managed').modified, [pluginKey]);
  assert.deepEqual(drift.roots.find((r) => r.kind === 'managed-cache').incorrectRoutes, [pluginKey]);

  const marker = 'untrusted-content-must-not-leak';
  fs.writeFileSync(cache, source.replace('blueprints.md', 'blueprints.md.bak') + marker);
  write(base + '/' + folder + guide, copy(folder + guide).replace('/unreal-mcp/SKILL.md', '/other/SKILL.md'));
  fs.writeFileSync(plugin, JSON.stringify({ ...JSON.parse(manifest), skills: '../' + marker }));
  const wrong = await doctor();
  const finding = wrong.roots.find((r) => r.kind === 'managed-cache');
  assert.deepEqual(finding.incorrectRoutes, [pluginKey, entry, guide]);
  assert.ok(!JSON.stringify(wrong).includes(marker));
  assert.ok(fs.readFileSync(cache, 'utf8').includes(marker));
  fs.writeFileSync(plugin, JSON.stringify({ name: 'ecu', skills: [marker] }));
  const malformed = await doctor();
  assert.equal(malformed.roots.find((r) => r.kind === 'managed-cache').declaredVersion, null);
  assert.deepEqual(malformed.competing, mixed.competing);
  assert.ok(!JSON.stringify(malformed).includes(marker));
});

test('skill Doctor limits reads to known files of one client and refuses unsafe replacements', async (t) => {
  const { root: home, write } = fixture(t);
  const run = (...args) => execute(['doctor', ...args], { home });
  const doctor = () => run('--target', 'claude', '--skill', 'blueprint');
  const absent = await doctor();
  assert.deepEqual(absent.roots, []);
  assert.match(absent.problems[0].issue, /no client skill entry/i);
  assert.deepEqual(fs.readdirSync(home), []);
  const data = snapshot(path.resolve(import.meta.dirname, '..'), ['claude']);
  const base = '.claude/plugins/cache/ecu-local/ecu/0.1.0';
  write(base + '/.claude-plugin/plugin.json', { name: 'ecu', version: '0.1.0' });
  const bytes = Buffer.from(data.files['current/skills/blueprint/SKILL.md'], 'base64');
  const file = write(base + '/skills/blueprint/SKILL.md', bytes.toString());
  write('.codex/plugins/cache/ecu-managed/ecu/1.0.0/.codex-plugin/plugin.json', 'private');
  write('.ecu/config.json', 'invalid, unnecessary for route checks');
  const found = await doctor();
  assert.equal(found.roots.length, 1);
  assert.equal(found.roots[0].kind, 'local-cache');
  assert.equal(found.roots[0].declaredVersion, '0.1.0');
  assert.deepEqual(found.roots[0].different, []);
  fs.truncateSync(file, 2 ** 20);
  await assert.rejects(doctor(), /oversized/i);
  fs.unlinkSync(file);
  fs.linkSync(write('private', 'do not read'), file);
  await assert.rejects(doctor(), /linked/i);
  fs.unlinkSync(file);
  fs.symlinkSync(home, path.join(home, base, 'skills/unreal-standards'), 'junction');
  await assert.rejects(doctor(), /linked/i);
  await assert.rejects(run('--target', 'all'), /one client/i);
  await assert.rejects(run('--target', 'codex', '--skill', '../private'), /skill/i);
  await assert.rejects(run('--skill', 'blueprint'), /--target/);
  await assert.rejects(run('--target', 'claude', '--probe-acp'), /probe/i);
});

test('skill Doctor checks the generated Antigravity layout without reading unrelated clients', async (t) => {
  const { root: home, write } = fixture(t);
  await execute(['install', '--offline', '--target', 'antigravity'], { home });
  fs.symlinkSync(home, path.join(home, '.codex'), 'junction');
  write('.agents/skills/ecu-blueprint/SKILL.md', 'unrelated');
  const result = await execute(['doctor', '--target', 'antigravity'], { home });
  assert.deepEqual(result.problems, []);
  assert.equal(result.roots.length, 1);
  assert.equal(result.roots[0].kind, 'plugin');
  assert.ok(result.roots[0].checkedFiles > 30);
});

test('Claude manifest excludes the ignored network field', () => {
  const file = new URL('../.claude-plugin/plugin.json', import.meta.url);
  assert.equal('network' in JSON.parse(fs.readFileSync(file)), false);
});

test('doctor separates launcher discovery and active probes', async (t) => {
  const { root } = fixture(t);
  const report = await execute(['doctor', '--offline'], { home: root });
  assert.deepEqual(Object.keys(report.environment.acp).sort(), ['antigravity', 'claude', 'codex']);
  assert.equal(report.environment.acp.codex.command, 'codex-acp');
  assert.equal(report.environment.acp.claude.command, 'claude-agent-acp');
  assert.deepEqual(report.environment.acp.antigravity.args, ['acp']);
  assert.equal(report.environment.acp.codex.probe, undefined);
  await assert.rejects(execute(['doctor', '--offline', '--probe-acp'], { home: root }), /offline/i);
  await assert.rejects(execute(['doctor', '--offline', '--probe-mcp'], { home: root }), /offline/i);
});
