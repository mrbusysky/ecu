import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkWeakening } from '../hooks/scripts/lib/config-guard.mjs';
import { parseAddedLines, findDebugLeftovers } from '../hooks/scripts/lib/debug-check.mjs';
import { snapshotBeforeEdit, addedLinesSince, pruneOldSessions, dataDirOf } from '../hooks/scripts/lib/session-files.mjs';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { makeTempDir, removeDir } from './helpers.mjs';
import { probeServer } from '../hooks/scripts/lib/session.mjs';

const noFile = () => null;

test('blocks an edit that turns warnings off in Build.cs', () => {
  const result = checkWeakening({
    toolName: 'Edit',
    toolInput: {
      file_path: 'C:\\Game\\Source\\MyTool\\MyTool.Build.cs',
      old_string: 'PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;',
      new_string: 'PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;\n\t\tShadowVariableWarningLevel = WarningLevel.Off;',
    },
    readFile: noFile,
    env: {},
  });
  assert.equal(result.blocked, true);
  assert.match(result.reason, /WarningLevel\.Off/);
  assert.match(result.reason, /ECU_ALLOW_CONFIG_EDITS/);
});

test('blocks warning suppression pragmas and NOLINT added to C++', () => {
  for (const added of [
    '#pragma warning(disable: 4996)',
    'PRAGMA_DISABLE_SHADOW_VARIABLE_WARNINGS',
    '#pragma warning(push, 0)',
    '#pragma warning(suppress: 4996)',
    '__pragma(warning(disable: 4996))',
    '_Pragma("clang diagnostic ignored \\"-Wshadow\\"")',
    '#pragma clang diagnostic ignored "-Wshadow"',
    'int X = 0; // NOLINT',
  ]) {
    const result = checkWeakening({
      toolName: 'Write',
      toolInput: { file_path: '/g/Source/A.cpp', content: `int Y;\n${added}\n` },
      readFile: () => 'int Y;\n',
      env: {},
    });
    assert.equal(result.blocked, true, added);
  }
});

test('allows edits that keep or remove existing suppressions', () => {
  const kept = checkWeakening({
    toolName: 'Edit',
    toolInput: { file_path: '/g/A.cpp', old_string: 'PRAGMA_DISABLE_DEPRECATION_WARNINGS\nint A;', new_string: 'PRAGMA_DISABLE_DEPRECATION_WARNINGS\nint B;' },
    readFile: noFile,
    env: {},
  });
  assert.equal(kept.blocked, false);
  const removed = checkWeakening({
    toolName: 'Write',
    toolInput: { file_path: '/g/A.cpp', content: 'int A;\n' },
    readFile: () => '#pragma warning(disable: 4996)\nint A;\n',
    env: {},
  });
  assert.equal(removed.blocked, false);
});

test('MultiEdit is checked edit by edit', () => {
  const result = checkWeakening({
    toolName: 'MultiEdit',
    toolInput: {
      file_path: '/g/A.Build.cs',
      edits: [
        { old_string: 'a', new_string: 'b' },
        { old_string: 'c', new_string: 'bWarningsAsErrors = false;' },
      ],
    },
    readFile: noFile,
    env: {},
  });
  assert.equal(result.blocked, true);
});

test('protects an existing .clang-format but allows creating one', () => {
  const change = checkWeakening({
    toolName: 'Edit',
    toolInput: { file_path: '/g/.clang-format', old_string: 'ColumnLimit: 120', new_string: 'ColumnLimit: 0' },
    readFile: () => 'ColumnLimit: 120\n',
    env: {},
  });
  assert.equal(change.blocked, true);
  const create = checkWeakening({
    toolName: 'Write',
    toolInput: { file_path: '/g/.clang-format', content: 'BasedOnStyle: LLVM\n' },
    readFile: noFile,
    env: {},
  });
  assert.equal(create.blocked, false);
});

test('the user can allow config edits on purpose', () => {
  const result = checkWeakening({
    toolName: 'Edit',
    toolInput: { file_path: '/g/A.Build.cs', old_string: 'x', new_string: 'bWarningsAsErrors = false;' },
    readFile: noFile,
    env: { ECU_ALLOW_CONFIG_EDITS: '1' },
  });
  assert.equal(result.blocked, false);
});

test('ignores other file types and odd input', () => {
  assert.equal(checkWeakening({ toolName: 'Write', toolInput: { file_path: '/g/notes.md', content: '#pragma warning(disable' }, readFile: noFile, env: {} }).blocked, false);
  assert.equal(checkWeakening({ toolName: 'Write', toolInput: {}, readFile: noFile, env: {} }).blocked, false);
  assert.equal(checkWeakening({ toolName: 'Bash', toolInput: { command: 'ls' }, readFile: noFile, env: {} }).blocked, false);
});

const DIFF = `diff --git a/Source/A/Private/A.cpp b/Source/A/Private/A.cpp
index 111..222 100644
--- a/Source/A/Private/A.cpp
+++ b/Source/A/Private/A.cpp
@@ -10,0 +11,3 @@ void F()
+	UE_LOG(LogTemp, Warning, TEXT("here"));
+	DrawDebugSphere(World, Pos, 50.f, 12, FColor::Red);
+	UE_LOG(LogMyTool, Log, TEXT("fine"));
@@ -40 +43 @@ void G()
-	int Old;
+	GEngine->AddOnScreenDebugMessage(-1, 5.f, FColor::Red, TEXT("x")); // ecu:allow-debug
diff --git a/README.md b/README.md
--- a/README.md
+++ b/README.md
@@ -1 +1 @@
-x
+printf("not C++");
`;

test('reads added lines and their line numbers from a unified diff', () => {
  const added = parseAddedLines(DIFF);
  assert.deepEqual(Object.keys(added), ['Source/A/Private/A.cpp', 'README.md']);
  assert.deepEqual(added['Source/A/Private/A.cpp'].map((l) => l.line), [11, 12, 13, 43]);
});

test('finds debug leftovers in added C++ lines only, honoring allow comments', () => {
  const hits = findDebugLeftovers(parseAddedLines(DIFF));
  assert.deepEqual(
    hits.map((h) => `${h.file}:${h.line}:${h.pattern}`),
    ['Source/A/Private/A.cpp:11:LogTemp', 'Source/A/Private/A.cpp:12:DrawDebug'],
  );
});

test('a refused connection means the editor is down; a timeout means unknown', async () => {
  const refused = async () => {
    const error = new TypeError('fetch failed');
    error.cause = { code: 'ECONNREFUSED' };
    throw error;
  };
  assert.equal(await probeServer('http://127.0.0.1:8000/mcp', { fetchImpl: refused }), 'down');
  const hang = (url, { signal }) => new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))));
  assert.equal(await probeServer('http://127.0.0.1:8000/mcp', { fetchImpl: hang, timeoutMs: 20 }), 'unknown');
  assert.equal(await probeServer('http://127.0.0.1:8000/mcp', { fetchImpl: async () => ({ status: 406 }) }), 'up');
  assert.equal(await probeServer('https://example.com/mcp', { fetchImpl: refused }), 'unknown');
});

test('allows a deprecation shim that disables and re-enables deprecation warnings together', () => {
  const shim = checkWeakening({
    toolName: 'Edit',
    toolInput: {
      file_path: '/g/A.cpp',
      old_string: 'int A;',
      new_string: 'PRAGMA_DISABLE_DEPRECATION_WARNINGS\nOld();\nPRAGMA_ENABLE_DEPRECATION_WARNINGS\nint A;',
    },
    readFile: noFile,
    env: {},
  });
  assert.equal(shim.blocked, false);
  const unscoped = checkWeakening({
    toolName: 'Edit',
    toolInput: { file_path: '/g/A.cpp', old_string: 'int A;', new_string: 'PRAGMA_DISABLE_DEPRECATION_WARNINGS\nint A;' },
    readFile: noFile,
    env: {},
  });
  assert.equal(unscoped.blocked, true);
});

test('catches ini spelling and downgrading an error to a warning', () => {
  const ini = checkWeakening({
    toolName: 'Edit',
    toolInput: { file_path: '/g/Config/DefaultEngine.ini', old_string: 'x', new_string: 'bWarningsAsErrors=False' },
    readFile: noFile,
    env: {},
  });
  assert.equal(ini.blocked, true);
  const downgrade = checkWeakening({
    toolName: 'Edit',
    toolInput: {
      file_path: '/g/A.Build.cs',
      old_string: 'ShadowVariableWarningLevel = WarningLevel.Error;',
      new_string: 'ShadowVariableWarningLevel = WarningLevel.Warning;',
    },
    readFile: noFile,
    env: {},
  });
  assert.equal(downgrade.blocked, true);
  const upgrade = checkWeakening({
    toolName: 'Edit',
    toolInput: {
      file_path: '/g/A.Build.cs',
      old_string: 'ShadowVariableWarningLevel = WarningLevel.Off;',
      new_string: 'ShadowVariableWarningLevel = WarningLevel.Warning;',
    },
    readFile: noFile,
    env: {},
  });
  assert.equal(upgrade.blocked, false);
});

test('only lines added after Claude first touched a file count', (t) => {
  const dataDir = makeTempDir('data-');
  const project = makeTempDir('proj-');
  t.after(() => { removeDir(dataDir); removeDir(project); });
  const file = path.join(project, 'A.cpp');
  fs.writeFileSync(file, 'void F()\n{\n\tUE_LOG(LogTemp, Log, TEXT("user wip"));\n}\n');
  snapshotBeforeEdit({ dataDir, sessionId: 's1', file });
  fs.writeFileSync(file, 'void F()\n{\n\tUE_LOG(LogTemp, Log, TEXT("user wip"));\n\tDrawDebugPoint(W, P, 4.f, C);\n}\n');
  snapshotBeforeEdit({ dataDir, sessionId: 's1', file });
  const created = path.join(project, 'New.cpp');
  snapshotBeforeEdit({ dataDir, sessionId: 's1', file: created });
  fs.writeFileSync(created, 'void G() { printf("x"); }\n');

  const added = addedLinesSince({ dataDir, sessionId: 's1' });
  assert.deepEqual(added[file], [{ line: 4, text: '\tDrawDebugPoint(W, P, 4.f, C);' }]);
  assert.deepEqual(added[created], [{ line: 1, text: 'void G() { printf("x"); }' }]);
  assert.deepEqual(addedLinesSince({ dataDir, sessionId: 'other' }), {});
});

test('session ids are made safe and old sessions are pruned', (t) => {
  const dataDir = makeTempDir('data-');
  t.after(() => removeDir(dataDir));
  const file = path.join(dataDir, 'x.cpp');
  fs.writeFileSync(file, 'a\n');
  snapshotBeforeEdit({ dataDir, sessionId: '../../evil', file });
  const sessionsDir = path.join(dataDir, 'sessions');
  assert.deepEqual(fs.readdirSync(sessionsDir), ['evil']);
  const old = new Date(Date.now() - 10 * 24 * 3600 * 1000);
  fs.utimesSync(path.join(sessionsDir, 'evil'), old, old);
  pruneOldSessions(dataDir);
  assert.deepEqual(fs.readdirSync(sessionsDir), []);
});

test('a refused localhost is unclear (it may be IPv6 vs IPv4), not down', async () => {
  const refused = async () => {
    const error = new TypeError('fetch failed');
    error.cause = { code: 'ECONNREFUSED' };
    throw error;
  };
  assert.equal(await probeServer('http://localhost:8000/mcp', { fetchImpl: refused }), 'unknown');
});

test('re-indented or re-wrapped old lines do not count as added', (t) => {
  const dataDir = makeTempDir('data-');
  const project = makeTempDir('proj-');
  t.after(() => { removeDir(dataDir); removeDir(project); });
  const file = path.join(project, 'A.cpp');
  fs.writeFileSync(file, 'void F()\n{\n  UE_LOG(LogTemp,   Log, TEXT("user"));\n}\n');
  snapshotBeforeEdit({ dataDir, sessionId: 's2', file });
  fs.writeFileSync(file, 'void F()\n{\n\tUE_LOG(LogTemp, Log, TEXT("user"));\n}\n');
  assert.deepEqual(addedLinesSince({ dataDir, sessionId: 's2' }), {});
});

test('each snapshot is indexed on its own, so parallel edits cannot lose one', (t) => {
  const dataDir = makeTempDir('data-');
  const project = makeTempDir('proj-');
  t.after(() => { removeDir(dataDir); removeDir(project); });
  const files = ['A.cpp', 'B.cpp', 'C.h'].map((name) => path.join(project, name));
  for (const file of files) fs.writeFileSync(file, 'x\n');
  for (const file of files) snapshotBeforeEdit({ dataDir, sessionId: 's3', file });
  for (const file of files) fs.writeFileSync(file, 'x\nLogTemp;\n');
  assert.equal(Object.keys(addedLinesSince({ dataDir, sessionId: 's3' })).length, 3);
});

test('without CLAUDE_PLUGIN_DATA, snapshots go to a private folder in the home directory', () => {
  const dir = dataDirOf({});
  assert.ok(dir.startsWith(os.homedir()), dir);
  assert.equal(dataDirOf({ CLAUDE_PLUGIN_DATA: '/x/y' }), '/x/y');
});
