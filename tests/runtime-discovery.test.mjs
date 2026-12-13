import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeTempDir, removeDir } from './helpers.mjs';
import { resolveEngineDir } from '../scripts/lib/engine.mjs';
import { readUnrealMcpConfig } from '../scripts/lib/mcp-config.mjs';
import { execute } from '../cli/ecu.mjs';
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
