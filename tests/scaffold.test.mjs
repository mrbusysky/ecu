import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  renderTemplate,
  planPluginFiles,
  planModuleFiles,
  addModuleToDescriptor,
  writeNewFiles,
} from '../scripts/lib/scaffold.mjs';
import { makeTempDir, removeDir } from './helpers.mjs';

const BASE = { pluginName: 'MyTool', moduleName: 'MyToolEditor', moduleType: 'Editor', author: 'Ada' };

test('fills every placeholder in a template', () => {
  assert.equal(renderTemplate('Hi {{Name}}, {{Name}}!', { Name: 'Ue' }), 'Hi Ue, Ue!');
});

test('refuses to leave a placeholder unfilled', () => {
  assert.throws(() => renderTemplate('{{Missing}}', {}), /Missing/);
});

test('plans the files of a new editor plugin', () => {
  const files = planPluginFiles(BASE);
  const paths = files.map((f) => f.relPath).sort();
  assert.deepEqual(paths, [
    'MyTool.uplugin',
    'Source/MyToolEditor/MyToolEditor.Build.cs',
    'Source/MyToolEditor/Private/MyToolEditorLog.h',
    'Source/MyToolEditor/Private/MyToolEditorModule.cpp',
    'Source/MyToolEditor/Private/MyToolEditorModule.h',
    'Source/MyToolEditor/Private/Tests/MyToolEditorModuleTest.cpp',
  ]);
  for (const file of files) {
    assert.doesNotMatch(file.content, /\{\{/, `${file.relPath} still has a placeholder`);
  }
});

test('writes a valid descriptor with one Editor module', () => {
  const descriptor = JSON.parse(planPluginFiles(BASE).find((f) => f.relPath.endsWith('.uplugin')).content);
  assert.equal(descriptor.FileVersion, 3);
  assert.equal(descriptor.FriendlyName, 'My Tool');
  assert.equal(descriptor.CreatedBy, 'Ada');
  assert.deepEqual(descriptor.Modules, [{ Name: 'MyToolEditor', Type: 'Editor', LoadingPhase: 'Default' }]);
  assert.equal('EngineVersion' in descriptor, false);
});

test('editor modules depend on editor modules; runtime modules do not', () => {
  const editorBuild = planModuleFiles(BASE).find((f) => f.relPath.endsWith('.Build.cs')).content;
  assert.match(editorBuild, /"UnrealEd"/);
  assert.match(editorBuild, /"ToolMenus"/);

  const runtime = planModuleFiles({ ...BASE, moduleName: 'MyToolCore', moduleType: 'Runtime' });
  const runtimeBuild = runtime.find((f) => f.relPath.endsWith('.Build.cs')).content;
  assert.doesNotMatch(runtimeBuild, /UnrealEd|ToolMenus|Slate/);
});

test('module code follows the naming rules', () => {
  const files = planModuleFiles(BASE);
  const header = files.find((f) => f.relPath.endsWith('Module.h')).content;
  const source = files.find((f) => f.relPath.endsWith('Module.cpp')).content;
  const testFile = files.find((f) => f.relPath.includes('/Tests/')).content;
  assert.match(header, /class FMyToolEditorModule final : public IModuleInterface/);
  assert.match(source, /IMPLEMENT_MODULE\(FMyToolEditorModule, MyToolEditor\)/);
  assert.match(source, /DEFINE_LOG_CATEGORY\(LogMyToolEditor\)/);
  assert.match(testFile, /#if WITH_DEV_AUTOMATION_TESTS/);
  assert.match(testFile, /"MyTool\.MyToolEditor\.Module\.IsLoaded"/);
  assert.match(header, /Copyright Ada\. All Rights Reserved\./);
});

test('defaults the author when none is given', () => {
  const header = planModuleFiles({ ...BASE, author: '' }).find((f) => f.relPath.endsWith('Module.h')).content;
  assert.match(header, /Copyright MyTool authors\./);
});

test('adds a module to a descriptor without changing the original', () => {
  const original = { FileVersion: 3, Modules: [{ Name: 'Alpha', Type: 'Editor', LoadingPhase: 'Default' }] };
  const updated = addModuleToDescriptor(original, { name: 'Beta', type: 'Runtime', loadingPhase: 'Default' });
  assert.equal(original.Modules.length, 1);
  assert.deepEqual(updated.Modules[1], { Name: 'Beta', Type: 'Runtime', LoadingPhase: 'Default' });
});

test('adds a module to a descriptor that has no Modules array yet', () => {
  const updated = addModuleToDescriptor({ FileVersion: 3 }, { name: 'Beta', type: 'Runtime', loadingPhase: 'Default' });
  assert.equal(updated.Modules.length, 1);
});

test('refuses a module name that is already in the descriptor', () => {
  const original = { Modules: [{ Name: 'Alpha', Type: 'Editor' }] };
  assert.throws(() => addModuleToDescriptor(original, { name: 'Alpha', type: 'Editor', loadingPhase: 'Default' }), /already/);
});

test('validates names, types and phases', () => {
  assert.throws(() => planPluginFiles({ ...BASE, pluginName: 'bad name' }), /name/i);
  assert.throws(() => planModuleFiles({ ...BASE, moduleType: 'Nope' }), /module type/i);
  assert.throws(
    () => addModuleToDescriptor({}, { name: 'Beta', type: 'Runtime', loadingPhase: 'Soon' }),
    /loading phase/i,
  );
});

test('writes new files and refuses to overwrite any existing one', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const files = [
    { relPath: 'a/one.txt', content: '1' },
    { relPath: 'two.txt', content: '2' },
  ];
  const written = writeNewFiles(root, files);
  assert.equal(written.length, 2);
  assert.equal(fs.readFileSync(path.join(root, 'a/one.txt'), 'utf8'), '1');

  fs.writeFileSync(path.join(root, 'two.txt'), 'mine');
  assert.throws(() => writeNewFiles(root, [{ relPath: 'new.txt', content: 'x' }, ...files]), /already exists/);
  assert.equal(fs.existsSync(path.join(root, 'new.txt')), false, 'nothing is written when any file exists');
  assert.equal(fs.readFileSync(path.join(root, 'two.txt'), 'utf8'), 'mine');
});

test('refuses paths that escape the target folder', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  assert.throws(() => writeNewFiles(root, [{ relPath: '../evil.txt', content: 'x' }]), /outside/);
});
