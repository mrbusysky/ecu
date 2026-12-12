import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  findUProject,
  readEngineAssociation,
  findUnrealMcpUrl,
  readUnrealMcpConfig,
} from '../scripts/lib/uproject.mjs';
import { makeTempDir, makeUnrealProject, removeDir } from './helpers.mjs';

test('finds the .uproject in the folder itself', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const uproject = makeUnrealProject(root);
  assert.equal(findUProject(root), uproject);
});

test('finds the .uproject from a subfolder', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const uproject = makeUnrealProject(root);
  const deep = path.join(root, 'Plugins', 'MyTool', 'Source');
  fs.mkdirSync(deep, { recursive: true });
  assert.equal(findUProject(deep), uproject);
});

test('returns null outside any Unreal project', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  assert.equal(findUProject(root), null);
});

test('reads EngineAssociation', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const uproject = makeUnrealProject(root, { association: '5.9' });
  assert.equal(readEngineAssociation(uproject), '5.9');
});

test('names the file when the .uproject is not valid JSON', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const uproject = path.join(root, 'Broken.uproject');
  fs.writeFileSync(uproject, '{ nope');
  assert.throws(() => readEngineAssociation(uproject), /Broken\.uproject/);
});

test('treats a missing EngineAssociation as empty', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const uproject = path.join(root, 'NoAssoc.uproject');
  fs.writeFileSync(uproject, '{"FileVersion":3}');
  assert.equal(readEngineAssociation(uproject), '');
});

test('reads the unreal-mcp URL from the project .mcp.json', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  makeUnrealProject(root, {
    mcp: { mcpServers: { 'unreal-mcp': { type: 'http', url: 'http://127.0.0.1:8123/mcp' } } },
  });
  assert.equal(findUnrealMcpUrl(root), 'http://127.0.0.1:8123/mcp');
});

test('returns null when .mcp.json is missing, malformed or has no unreal-mcp entry', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  assert.equal(findUnrealMcpUrl(root), null);
  fs.writeFileSync(path.join(root, '.mcp.json'), '{ nope');
  assert.equal(findUnrealMcpUrl(root), null);
  fs.writeFileSync(path.join(root, '.mcp.json'), JSON.stringify({ mcpServers: { other: { url: 'x' } } }));
  assert.equal(findUnrealMcpUrl(root), null);
});

test('explains a malformed .mcp.json instead of hiding it', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  assert.deepEqual(readUnrealMcpConfig(root, { homeDir: root }), { url: null, problem: null, source: null });
  fs.writeFileSync(path.join(root, '.mcp.json'), '{ nope');
  const broken = readUnrealMcpConfig(root);
  assert.equal(broken.url, null);
  assert.match(broken.problem, /\.mcp\.json is not valid JSON/);
});
