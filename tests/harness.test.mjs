import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { harnessOf, readEvent, toolNameOf } from '../hooks/scripts/lib/harness.mjs';
import { parsePatch, findPatchText } from '../hooks/scripts/lib/patch.mjs';
import { readUnrealMcpConfig, urlFromCodexToml } from '../scripts/lib/mcp-config.mjs';
import { makeTempDir, makeUnrealProject, removeDir } from './helpers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const hook = (script, harness, input, { env = {}, cwd } = {}) =>
  spawnSync(process.execPath, [path.join(ROOT, 'hooks/scripts', script), '--harness', harness], {
    input: JSON.stringify(input), encoding: 'utf8', cwd, env: { ...process.env, CLAUDE_PROJECT_DIR: '', ...env },
  });

function project(t) {
  const root = makeTempDir();
  const dataDir = makeTempDir('data-');
  t.after(() => { removeDir(root); removeDir(dataDir); });
  makeUnrealProject(root);
  return { root, env: { CLAUDE_PLUGIN_DATA: dataDir } };
}

const PATCH = [
  '*** Begin Patch',
  '*** Add File: Source/G/New.cpp',
  '+int A = 1;',
  '*** Update File: Source/G/Old.cpp',
  '@@ void F()',
  ' context',
  '-int B = 1;',
  '+int B = 2;',
  '*** Update File: Source/G/Moved.h',
  '*** Move to: Source/G/Renamed.h',
  '*** Delete File: Source/G/Gone.cpp',
  '*** End Patch',
].join('\n');

test('harnessOf reads --harness and falls back to Claude Code', () => {
  assert.equal(harnessOf(['node', 'x', '--harness', 'codex']), 'codex');
  assert.equal(harnessOf(['node', 'x', '--harness', 'Antigravity']), 'antigravity');
  assert.equal(harnessOf(['node', 'x', '--harness', 'other']), 'claude');
  assert.equal(harnessOf(['node', 'x']), 'claude');
  assert.equal(toolNameOf('codex'), 'Codex');
});

test('parsePatch lists added, updated, moved and deleted files with their lines', () => {
  assert.deepEqual(parsePatch(PATCH), [
    { kind: 'add', file: 'Source/G/New.cpp', moveTo: null, added: ['int A = 1;'], removed: [] },
    { kind: 'update', file: 'Source/G/Old.cpp', moveTo: null, added: ['int B = 2;'], removed: ['int B = 1;'] },
    { kind: 'update', file: 'Source/G/Moved.h', moveTo: 'Source/G/Renamed.h', added: [], removed: [] },
    { kind: 'delete', file: 'Source/G/Gone.cpp', moveTo: null, added: [], removed: [] },
  ]);
  assert.equal(findPatchText({ command: ['apply_patch', PATCH] }), PATCH);
  assert.equal(findPatchText({ input: 'no patch' }), null);
});

test('readEvent turns a Codex apply_patch into Claude-style edit calls', () => {
  const event = readEvent('codex', { session_id: 's', cwd: '/p', tool_name: 'apply_patch', tool_input: { input: PATCH } }, {});
  assert.equal(event.sessionId, 's');
  assert.equal(event.projectDir, '/p');
  assert.deepEqual(event.calls.map((c) => [c.tool_name, c.tool_input.file_path]), [
    ['Write', path.resolve('/p/Source/G/New.cpp')],
    ['Edit', path.resolve('/p/Source/G/Old.cpp')],
    ['Edit', path.resolve('/p/Source/G/Moved.h')],
    ['Edit', path.resolve('/p/Source/G/Renamed.h')],
    ['Delete', path.resolve('/p/Source/G/Gone.cpp')],
  ]);
  assert.equal(event.calls[1].tool_input.old_string, 'int B = 1;');
  const mcp = readEvent('codex', { tool_name: 'mcp__unreal-mcp__call_tool' }, {});
  assert.equal(mcp.mcpServer, 'unreal-mcp');
});

test('readEvent reads Antigravity tool calls, workspace and continuation state', () => {
  const base = { conversationId: 'c1', workspacePaths: ['/w'], cwd: '/w/sub', continuationActive: true };
  const write = readEvent('antigravity', { ...base, toolCall: { name: 'write_file', args: { Path: 'A.cpp', Content: 'x' } } });
  assert.deepEqual(write.calls, [{ tool_name: 'Write', tool_input: { file_path: path.resolve('/w/sub/A.cpp'), content: 'x' } }]);
  assert.equal(write.sessionId, 'c1');
  assert.equal(write.projectDir, '/w');
  assert.equal(write.stopHookActive, true);
  const edit = readEvent('antigravity', { ...base, toolCall: { name: 'edit_file', args: { Path: '/w/B.h', Target: 'a', Replacement: 'b' } } });
  assert.deepEqual(edit.calls[0].tool_input, { file_path: path.resolve('/w/B.h'), old_string: 'a', new_string: 'b' });
  const mcp = readEvent('antigravity', { ...base, toolCall: { name: 'call_mcp_tool', args: { ServerName: 'unreal-mcp' } } });
  assert.match(mcp.mcpServer, /unreal-mcp/);
  assert.deepEqual(readEvent('antigravity', { toolCall: { name: 'run_command', args: {} } }).calls, []);
});

test('readEvent for Claude Code uses CLAUDE_PROJECT_DIR', () => {
  const event = readEvent('claude', { cwd: '/c', tool_name: 'Edit', tool_input: { file_path: '/c/A.cpp' } }, { CLAUDE_PROJECT_DIR: '/proj' });
  assert.equal(event.projectDir, '/proj');
  assert.equal(event.calls.length, 1);
});

test('Codex: the path guard blocks a patch that touches Intermediate, with exit code 2', (t) => {
  const { root, env } = project(t);
  const patch = `*** Begin Patch\n*** Add File: Intermediate/X.cpp\n+int A;\n*** End Patch`;
  const result = hook('guard-paths.mjs', 'codex', { session_id: 's', cwd: root, tool_name: 'apply_patch', tool_input: { input: patch } }, { env });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Intermediate/);
});

test('Codex: the clean-code guard blocks a patch that turns warnings off', (t) => {
  const { root, env } = project(t);
  const patch = '*** Begin Patch\n*** Update File: Source/G/A.cpp\n@@\n-int A;\n+#pragma warning(disable: 4996)\n+int A;\n*** End Patch';
  const result = hook('guard-paths.mjs', 'codex', { session_id: 's', cwd: root, tool_name: 'apply_patch', tool_input: { input: patch } }, { env });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /turns checks off/);
});

test('Codex: the Stop hook asks to continue for debug output and for size warnings', (t) => {
  const { root, env } = project(t);
  const file = path.join(root, 'Source', 'G', 'A.cpp');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, 'void F()\n{\n}\n');
  const patch = '*** Begin Patch\n*** Update File: Source/G/A.cpp\n@@\n+x\n*** End Patch';
  assert.equal(hook('guard-paths.mjs', 'codex', { session_id: 'cx', cwd: root, tool_name: 'apply_patch', tool_input: { input: patch } }, { env }).status, 0);
  fs.writeFileSync(file, 'void F()\n{\n\tDrawDebugLine(W, A, B, C);\n}\n');
  const stop = hook('check-debug.mjs', 'codex', { session_id: 'cx', cwd: root, stop_hook_active: false }, { env });
  const output = JSON.parse(stop.stdout);
  assert.equal(output.decision, 'block');
  assert.match(output.reason, /Source\/G\/A\.cpp:3 DrawDebug/);

  const lines = Array.from({ length: 60 }, (_, i) => `\tV += ${i};`).join('\n');
  fs.writeFileSync(file, `void F()\n{\n${lines}\n}\n`);
  const size = JSON.parse(hook('check-debug.mjs', 'codex', { session_id: 'cx', cwd: root }, { env }).stdout);
  assert.equal(size.decision, 'block');
  assert.match(size.reason, /limit 50/);
  assert.equal(hook('check-debug.mjs', 'codex', { session_id: 'cx', cwd: root, stop_hook_active: true }, { env }).stdout, '');
});

test('Antigravity: hooks answer with JSON on stdout and exit 0', (t) => {
  const { root, env } = project(t);
  const base = { conversationId: 'ag', workspacePaths: [root], cwd: root };
  const denied = hook('guard-paths.mjs', 'antigravity', { ...base, toolCall: { name: 'write_file', args: { Path: path.join(root, 'Saved', 'x.ini'), Content: 'a' } } }, { env });
  assert.equal(denied.status, 0);
  assert.equal(JSON.parse(denied.stdout).decision, 'deny');
  assert.match(JSON.parse(denied.stdout).reason, /Saved/);

  const file = path.join(root, 'Source', 'G', 'B.cpp');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, 'int A;\n');
  const allowed = hook('guard-paths.mjs', 'antigravity', { ...base, toolCall: { name: 'edit_file', args: { Path: file, Target: 'int A;', Replacement: 'int B;' } } }, { env });
  assert.deepEqual(JSON.parse(allowed.stdout), { decision: 'allow' });
  assert.deepEqual(JSON.parse(hook('format-cpp.mjs', 'antigravity', { ...base, toolCall: { name: 'edit_file', args: { Path: file } } }, { env }).stdout), {});

  fs.writeFileSync(file, 'int B;\nvoid F() { UE_LOG(LogTemp, Log, TEXT("x")); }\n');
  const stop = JSON.parse(hook('check-debug.mjs', 'antigravity', { ...base, continuationActive: false }, { env }).stdout);
  assert.equal(stop.decision, 'continue');
  assert.match(stop.reason, /LogTemp/);
  assert.deepEqual(JSON.parse(hook('check-debug.mjs', 'antigravity', { ...base, continuationActive: true }, { env }).stdout), {});
});

test('Antigravity and Codex: session start gives the ECU folder; the MCP check denies calls to a closed editor', async (t) => {
  const { root, env } = project(t);
  const net = await import('node:net');
  const server = net.createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  const url = `http://127.0.0.1:${port}/mcp`;
  fs.mkdirSync(path.join(root, '.agents'));
  fs.mkdirSync(path.join(root, '.codex'));
  fs.writeFileSync(path.join(root, '.agents/mcp_config.json'), JSON.stringify({ mcpServers: { 'unreal-mcp': { serverUrl: url } } }));
  fs.writeFileSync(path.join(root, '.codex/config.toml'), '[mcp_servers.unreal-mcp]\nurl = "' + url + '"');

  const start = JSON.parse(hook('session-start.mjs', 'antigravity', { conversationId: 'a', workspacePaths: [root] }, { env }).stdout);
  const text = start.injectSteps[0].systemMessage;
  assert.match(text, new RegExp(`ECU plugin folder: ${ROOT.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')}`));
  assert.match(text, /Demo\.uproject/);
  const codexStart = JSON.parse(hook('session-start.mjs', 'codex', { session_id: 'c', cwd: root }, { env }).stdout);
  assert.match(codexStart.hookSpecificOutput.additionalContext, /`<ecu>` means this folder/);

  const denied = hook('mcp-health.mjs', 'antigravity', { conversationId: 'a', workspacePaths: [root], toolCall: { name: 'call_mcp_tool', args: { ServerName: 'unreal-mcp', ToolName: 'list_toolsets' } } }, { env });
  assert.equal(JSON.parse(denied.stdout).decision, 'deny');
  const codexDenied = hook('mcp-health.mjs', 'codex', { session_id: 'c', cwd: root, tool_name: 'mcp__unreal-mcp__list_toolsets' }, { env });
  assert.equal(codexDenied.status, 2);
  const other = hook('mcp-health.mjs', 'antigravity', { conversationId: 'a', workspacePaths: [root], toolCall: { name: 'call_mcp_tool', args: { ServerName: 'github' } } }, { env });
  assert.deepEqual(JSON.parse(other.stdout), { decision: 'allow' });
});

test('readUnrealMcpConfig finds Codex and Antigravity configs, in order', (t) => {
  const root = makeTempDir();
  const home = makeTempDir('home-');
  t.after(() => { removeDir(root); removeDir(home); });
  assert.deepEqual(readUnrealMcpConfig(root, { homeDir: home }), { url: null, problem: null, source: null });
  fs.mkdirSync(path.join(home, '.gemini', 'config'), { recursive: true });
  fs.writeFileSync(path.join(home, '.gemini', 'config', 'mcp_config.json'), JSON.stringify({ mcpServers: { 'unreal-mcp': { serverUrl: 'http://127.0.0.1:8001/mcp' } } }));
  assert.equal(readUnrealMcpConfig(root, { homeDir: home }).url, 'http://127.0.0.1:8001/mcp');
  fs.mkdirSync(path.join(root, '.codex'));
  fs.writeFileSync(path.join(root, '.codex', 'config.toml'), '[mcp_servers.other]\nurl = "http://x"\n\n[mcp_servers.unreal-mcp]\nurl = "http://127.0.0.1:8002/mcp"\n');
  const codex = readUnrealMcpConfig(root, { homeDir: home });
  assert.equal(codex.url, 'http://127.0.0.1:8002/mcp');
  assert.equal(codex.source, path.join(root, '.codex', 'config.toml'));
  fs.mkdirSync(path.join(root, '.agents'));
  fs.writeFileSync(path.join(root, '.agents', 'mcp_config.json'), '{ broken');
  fs.rmSync(path.join(root, '.codex'), { recursive: true });
  const fallback = readUnrealMcpConfig(root, { homeDir: home });
  assert.equal(fallback.url, 'http://127.0.0.1:8001/mcp');
  assert.match(fallback.warnings[0].problem, /mcp_config\.json is not valid JSON/);
  assert.equal(urlFromCodexToml('[mcp_servers."unreal-mcp"]\nurl = \'http://127.0.0.1:9/mcp\''), 'http://127.0.0.1:9/mcp');
  assert.equal(urlFromCodexToml('[mcp_servers.unreal-mcp]\ncommand = "x"\n[other]\nurl = "http://no"'), null);
});
