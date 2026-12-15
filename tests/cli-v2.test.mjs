import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { makeTempDir, makeUnrealProject, removeDir } from './helpers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (script, args = [], { input, env = {} } = {}) =>
  spawnSync(process.execPath, [path.join(ROOT, script), ...args], {
    input,
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });

function project(t, options) {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  makeUnrealProject(root, options);
  return root;
}

test('reflected-symbols lists symbols per file and skips generated folders', (t) => {
  const root = project(t);
  const source = path.join(root, 'Plugins', 'MyTool', 'Source', 'MyToolEditor', 'Public');
  fs.mkdirSync(source, { recursive: true });
  fs.writeFileSync(path.join(source, 'Thing.h'), 'UCLASS(BlueprintType)\nclass UThing : public UObject { GENERATED_BODY() UFUNCTION(Exec) void Dump(); };\n');
  const generated = path.join(root, 'Plugins', 'MyTool', 'Intermediate');
  fs.mkdirSync(generated, { recursive: true });
  fs.writeFileSync(path.join(generated, 'Junk.h'), 'UCLASS()\nclass UJunk {};\n');
  const result = run('scripts/reflected-symbols.mjs', ['--path', path.join(root, 'Plugins', 'MyTool')]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.filesScanned, 1);
  assert.deepEqual(report.symbols.map((s) => s.name), ['UThing', 'Dump']);
  assert.match(report.symbols[0].file, /Thing\.h$/);
});

test('reflected-symbols explains a missing path', () => {
  const result = run('scripts/reflected-symbols.mjs', ['--path', '/no/such/folder']);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /not found/);
});

test('core-redirect prints the line to add', () => {
  const result = run('scripts/core-redirect.mjs', ['--kind', 'class', '--module', 'M', '--old', 'UOld', '--new', 'UNew']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(JSON.parse(result.stdout).line, /ClassRedirects/);
  assert.notEqual(run('scripts/core-redirect.mjs', ['--kind', 'class']).status, 0);
});

test('core-redirect rejects unsupported or ambiguous destinations without emitting config', () => {
  const args = ['--kind', 'property', '--module', 'Old', '--owner', 'UOwner', '--old', 'A', '--new', 'B'];
  for (const extra of [['--new-module', 'Next'], ['--new-module'], ['--new-owner', 'UOther'],
    ['--new-module', 'Next', '--new-module', 'Old'], ['--new-modul', 'Next']]) {
    const result = run('scripts/core-redirect.mjs', args.concat(extra));
    assert.equal(result.status, 1, extra.join(' '));
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /owner|option|module/i);
  }
});

test('the edit guard also blocks turning warnings off', (t) => {
  const root = project(t);
  const input = JSON.stringify({
    tool_name: 'Edit',
    tool_input: { file_path: path.join(root, 'Source', 'G', 'G.Build.cs'), old_string: 'a', new_string: 'bWarningsAsErrors = false;' },
  });
  const result = run('hooks/scripts/guard-paths.mjs', [], { input, env: { CLAUDE_PROJECT_DIR: root } });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /turns checks off/);
});

/** A loopback port that nothing listens on (bound, then released). */
function closedPort() {
  return new Promise((resolve) => {
    const server = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

test('the MCP health hook blocks refused connections without inferring editor state', async (t) => {
  const port = await closedPort();
  const root = project(t, { mcp: { mcpServers: { 'unreal-mcp': { type: 'http', url: `http://127.0.0.1:${port}/mcp` } } } });
  const call = JSON.stringify({ tool_name: 'mcp__unreal-mcp__call_tool', tool_input: {} });
  const start = run('hooks/scripts/session-start.mjs', [], { input: '{}', env: { CLAUDE_PROJECT_DIR: root, ECU_IN_EDITOR: '0' } });
  assert.equal(start.status, 0, start.stderr);
  assert.match(JSON.parse(start.stdout).hookSpecificOutput.additionalContext, /not reachable \(connection refused\)/);
  const closed = run('hooks/scripts/mcp-health.mjs', [], { input: call, env: { CLAUDE_PROJECT_DIR: root } });
  assert.equal(closed.status, 2);
  assert.match(closed.stderr, /refused/i);
  assert.doesNotMatch(closed.stderr, /isn't running|open-editor|editor is closed/i);
  const other = JSON.stringify({ tool_name: 'Read', tool_input: {} });
  assert.equal(run('hooks/scripts/mcp-health.mjs', [], { input: other, env: { CLAUDE_PROJECT_DIR: root } }).status, 0);
  assert.equal(run('hooks/scripts/mcp-health.mjs', [], { input: 'nope' }).status, 0);
});

test('the Stop hook asks Claude to remove debug output it added this session', (t) => {
  const root = project(t);
  const dataDir = makeTempDir('data-');
  t.after(() => removeDir(dataDir));
  const env = { CLAUDE_PROJECT_DIR: root, CLAUDE_PLUGIN_DATA: dataDir };
  const file = path.join(root, 'Source', 'G', 'G.cpp');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, 'void F()\n{\n\tUE_LOG(LogTemp, Log, TEXT("user wip"));\n}\n');
  const edit = (target) => JSON.stringify({ session_id: 'abc', tool_name: 'Edit', tool_input: { file_path: target, old_string: 'x', new_string: 'y' } });
  assert.equal(run('hooks/scripts/guard-paths.mjs', [], { input: edit(file), env }).status, 0);
  fs.writeFileSync(file, 'void F()\n{\n\tUE_LOG(LogTemp, Log, TEXT("user wip"));\n\tDrawDebugLine(W, A, B, C);\n}\n');

  const result = run('hooks/scripts/check-debug.mjs', [], { input: '{"session_id":"abc"}', env });
  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(result.stdout);
  assert.equal(output.decision, 'block');
  assert.match(output.reason, /G\.cpp:4 DrawDebug/);
  assert.doesNotMatch(output.reason, /user wip/);
  assert.match(output.reason, /ecu:allow-debug/);
});

test('the Stop hook stays quiet with no edits, after asking once, and outside Unreal projects', (t) => {
  const root = project(t);
  const dataDir = makeTempDir('data-');
  t.after(() => removeDir(dataDir));
  const env = { CLAUDE_PROJECT_DIR: root, CLAUDE_PLUGIN_DATA: dataDir };
  assert.equal(run('hooks/scripts/check-debug.mjs', [], { input: '{"session_id":"none"}', env }).stdout, '');
  const again = run('hooks/scripts/check-debug.mjs', [], { input: '{"session_id":"abc","stop_hook_active":true}', env });
  assert.equal(again.stdout, '');
  const notUnreal = makeTempDir();
  t.after(() => removeDir(notUnreal));
  assert.equal(run('hooks/scripts/check-debug.mjs', [], { input: '{"session_id":"abc"}', env: { CLAUDE_PROJECT_DIR: notUnreal, CLAUDE_PLUGIN_DATA: dataDir } }).stdout, '');
});

test('the Stop hook warns about functions Claude made too long, without blocking', (t) => {
  const root = project(t);
  const dataDir = makeTempDir('data-');
  t.after(() => removeDir(dataDir));
  const env = { CLAUDE_PROJECT_DIR: root, CLAUDE_PLUGIN_DATA: dataDir };
  const file = path.join(root, 'Source', 'G', 'Long.cpp');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, 'void Short()\n{\n\treturn;\n}\n');
  const edit = JSON.stringify({ session_id: 'size', tool_name: 'Write', tool_input: { file_path: file, content: '' } });
  assert.equal(run('hooks/scripts/guard-paths.mjs', [], { input: edit, env }).status, 0);
  const lines = Array.from({ length: 60 }, (_, i) => `\tValue += ${i};`).join('\n');
  fs.writeFileSync(file, `void Short()\n{\n\treturn;\n}\n\nvoid FMyTool::Rebuild()\n{\n\tint32 Value = 0;\n${lines}\n}\n`);

  const result = run('hooks/scripts/check-debug.mjs', [], { input: '{"session_id":"size"}', env });
  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(result.stdout);
  assert.equal(output.decision, undefined);
  assert.equal(output.hookSpecificOutput.hookEventName, 'Stop');
  assert.match(output.hookSpecificOutput.additionalContext, /Long\.cpp:6 FMyTool::Rebuild: about 61 code lines \(limit 50\)/);
  assert.doesNotMatch(output.hookSpecificOutput.additionalContext, /Short/);
});

test('the Stop hook only mentions code that was already too big, and asks before splitting it', (t) => {
  const root = project(t);
  const dataDir = makeTempDir('data-');
  t.after(() => removeDir(dataDir));
  const env = { CLAUDE_PROJECT_DIR: root, CLAUDE_PLUGIN_DATA: dataDir };
  const file = path.join(root, 'Source', 'G', 'Legacy.cpp');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const lines = (n) => Array.from({ length: n }, (_, i) => `\tValue += ${i};`).join('\n');
  fs.writeFileSync(file, `void Legacy()\n{\n${lines(80)}\n}\n`);
  const edit = JSON.stringify({ session_id: 'legacy', tool_name: 'Edit', tool_input: { file_path: file, old_string: 'a', new_string: 'b' } });
  run('hooks/scripts/guard-paths.mjs', [], { input: edit, env });
  fs.writeFileSync(file, `void Legacy()\n{\n${lines(81)}\n}\n`);
  const output = JSON.parse(run('hooks/scripts/check-debug.mjs', [], { input: '{"session_id":"legacy"}', env }).stdout);
  const text = output.hookSpecificOutput.additionalContext;
  assert.match(text, /already over the limit before this session/);
  assert.match(text, /ask the user before splitting/);
  assert.doesNotMatch(text, /Split these before finishing/);
});
