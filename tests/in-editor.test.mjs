import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  detectEditorHost, findEditorAncestor, parseWindowsProcesses, parsePsProcesses, windowsPowerShell,
} from '../scripts/lib/editor-host.mjs';
import { buildSessionContext } from '../hooks/scripts/lib/session.mjs';
import { writeSessionHost, readSessionHost } from '../hooks/scripts/lib/session-files.mjs';
import { makeTempDir, makeUnrealProject, removeDir } from './helpers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (script, args, { input, env = {} } = {}) =>
  spawnSync(process.execPath, [path.join(ROOT, script), ...args], { input, encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: '', ...env } });

const WINDOWS_CSV = [
  '"ProcessId","ParentProcessId","Name"',
  '"4","0","System"',
  '"100","4","UnrealEditor.exe"',
  '"200","100","node.exe"',
  '"300","200","claude.exe"',
  '"400","300","node.exe"',
].join('\r\n');

test('process lists from PowerShell and ps are parsed', () => {
  const windows = parseWindowsProcesses(WINDOWS_CSV);
  assert.deepEqual(windows.get(100), { ppid: 4, name: 'UnrealEditor.exe' });
  const unix = parsePsProcesses('  10     1 /opt/UE/Engine/Binaries/Linux/UnrealEditor\n  20    10 node\nbad line\n');
  assert.deepEqual(unix.get(10), { ppid: 1, name: 'UnrealEditor' });
  assert.equal(windowsPowerShell({ SystemRoot: 'D:\\Win' }), 'D:\\Win\\System32\\WindowsPowerShell\\v1.0\\powershell.exe');
});

test('the editor is found above the agent, through any number of processes, and loops end', () => {
  const processes = parseWindowsProcesses(WINDOWS_CSV);
  assert.deepEqual(findEditorAncestor(processes, 400), { pid: 100, name: 'UnrealEditor.exe' });
  assert.equal(findEditorAncestor(processes, 100), null, 'the editor itself is not its own ancestor');
  const loop = new Map([[1, { ppid: 2, name: 'a' }], [2, { ppid: 1, name: 'b' }]]);
  assert.equal(findEditorAncestor(loop, 1), null);
});

test('detectEditorHost honors ECU_IN_EDITOR and reports unknown when processes cannot be listed', () => {
  const processes = parseWindowsProcesses(WINDOWS_CSV);
  assert.deepEqual(detectEditorHost({ env: {}, pid: 400, list: () => processes }), { inEditor: true, source: 'process', process: 'UnrealEditor.exe' });
  assert.deepEqual(detectEditorHost({ env: {}, pid: 4, list: () => processes }), { inEditor: false, source: 'process' });
  assert.equal(detectEditorHost({ env: { ECU_IN_EDITOR: '1' }, list: () => null }).inEditor, true);
  assert.equal(detectEditorHost({ env: { ECU_IN_EDITOR: '0' }, pid: 400, list: () => processes }).inEditor, false);
  assert.deepEqual(detectEditorHost({ env: {}, list: () => null }), { inEditor: false, source: 'unknown' });
  assert.deepEqual(detectEditorHost({ env: {}, list: () => { throw new Error('no'); } }), { inEditor: false, source: 'unknown' });
});

test('in-editor session context forbids closing the editor and needs no MCP config', () => {
  const base = { uproject: '/g/Game.uproject', association: '5.9', engineDir: '/ue', mcpUrl: null, mcpUp: true };
  const text = buildSessionContext({ ...base, inEditor: true });
  assert.match(text, /ECU mode: in-editor/);
  assert.match(text, /Never close, restart or exit the editor/);
  assert.match(text, /IsLiveCodingReady.*CompileLiveCoding/);
  assert.match(text, /direct tools/i);
  assert.match(text, /if available/i);
  assert.doesNotMatch(text, /not configured/);
  const terminal = buildSessionContext({ ...base, inEditor: false });
  assert.doesNotMatch(terminal, /in-editor/);
  assert.match(terminal, /not configured/);
  assert.match(buildSessionContext({ ...base, handoff: '/g/.claude/plans/ecu-handoff.md' }), /ECU handoff waiting: \/g\/\.claude\/plans\/ecu-handoff\.md/);
});

test('the session host is remembered per session', (t) => {
  const dataDir = makeTempDir('data-');
  t.after(() => removeDir(dataDir));
  assert.equal(readSessionHost({ dataDir, sessionId: 's1' }), null);
  writeSessionHost({ dataDir, sessionId: 's1', inEditor: true });
  writeSessionHost({ dataDir, sessionId: 's2', inEditor: false });
  assert.equal(readSessionHost({ dataDir, sessionId: 's1' }), true);
  assert.equal(readSessionHost({ dataDir, sessionId: 's2' }), false);
});

test('session start in the editor: in-editor lines, the handoff, and no MCP check for that session', async (t) => {
  const root = makeTempDir();
  const dataDir = makeTempDir('data-');
  t.after(() => { removeDir(root); removeDir(dataDir); });
  makeUnrealProject(root);
  fs.mkdirSync(path.join(root, '.claude', 'plans'), { recursive: true });
  fs.writeFileSync(path.join(root, '.claude', 'plans', 'ecu-handoff.md'), '# Handoff\n');
  const net = await import('node:net');
  const server = net.createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  fs.writeFileSync(path.join(root, '.mcp.json'), JSON.stringify({ mcpServers: { 'unreal-mcp': { url: `http://127.0.0.1:${port}/mcp` } } }));
  const env = { CLAUDE_PROJECT_DIR: root, CLAUDE_PLUGIN_DATA: dataDir, ECU_IN_EDITOR: '1' };

  const start = JSON.parse(run('hooks/scripts/session-start.mjs', [], { input: JSON.stringify({ session_id: 'ed', cwd: root }), env }).stdout);
  const text = start.hookSpecificOutput.additionalContext;
  assert.match(text, /ECU mode: in-editor/);
  assert.match(text, /ECU handoff waiting: .*ecu-handoff\.md/);
  assert.doesNotMatch(text, /is not reachable/);

  const call = JSON.stringify({ session_id: 'ed', cwd: root, tool_name: 'mcp__unreal-mcp__call_tool' });
  assert.equal(run('hooks/scripts/mcp-health.mjs', [], { input: call, env }).status, 0, 'in-editor sessions skip the closed-editor check');
  const other = JSON.stringify({ session_id: 'term', cwd: root, tool_name: 'mcp__unreal-mcp__call_tool' });
  assert.equal(run('hooks/scripts/mcp-health.mjs', [], { input: other, env: { ...env, ECU_IN_EDITOR: '0' } }).status, 2);
});

test('ue-env reports inEditor', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  makeUnrealProject(root);
  const report = JSON.parse(run('scripts/ue-env.mjs', ['--project', root], { env: { ECU_IN_EDITOR: '1' } }).stdout);
  assert.equal(report.inEditor, true);
  assert.equal(report.editorHost.source, 'ECU_IN_EDITOR');
});

test('build-targets overwrites in place and removes only stale files', (t) => {
  const out = makeTempDir('codex-');
  t.after(() => removeDir(out));
  assert.equal(run('scripts/build-targets.mjs', ['--out', out]).status, 0);
  fs.writeFileSync(path.join(out, '.codex-build', 'skills', 'stale.md'), 'old');
  fs.writeFileSync(path.join(out, 'keep.txt'), 'mine');
  fs.writeFileSync(path.join(out, 'assets', 'keep.txt'), 'mine');
  fs.writeFileSync(path.join(out, '.antigravity-plugin', 'keep.txt'), 'mine');
  const result = JSON.parse(run('scripts/build-targets.mjs', ['--out', out]).stdout);
  assert.deepEqual(result.codex.removed.map((rel) => rel.split(path.sep).join('/')), ['.codex-build/skills/stale.md']);
  assert.ok(fs.existsSync(path.join(out, 'keep.txt')));
  for (const folder of ['assets', '.antigravity-plugin']) {
    assert.equal(fs.readFileSync(path.join(out, folder, 'keep.txt'), 'utf8'), 'mine');
  }
});
