import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeTempDir, makeUnrealProject, removeDir } from './helpers.mjs';
import { writeNewFiles, addModuleToDescriptor } from '../scripts/lib/scaffold.mjs';
import { readDescriptor, moduleEdit, replaceDescriptor } from '../scripts/lib/scaffold-write.mjs';

function fixture(t) {
  const root = makeTempDir('ecu scaffold ');
  t.after(() => removeDir(root));
  const project = makeUnrealProject(root);
  const plugin = path.join(root, 'Plugins/Orbit');
  const descriptor = path.join(plugin, 'Orbit.uplugin');
  const create = (...args) => run('scaffold-plugin', '--project', root, '--name', 'Orbit', ...args);
  return { root, project, plugin, descriptor, create };
}

function run(script, ...args) {
  const file = fileURLToPath(new URL('../scripts/' + script + '.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [file, ...args], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.stderr);
  return JSON.parse(result.stdout);
}

test('Runtime defaults to Runtime names and category, while explicit choices survive', (t) => {
  const { plugin, create } = fixture(t);
  const preview = create('--type', 'Runtime', '--dry-run');
  assert.ok(preview.files.includes('Source/OrbitRuntime/OrbitRuntime.Build.cs'));
  assert.equal(preview.descriptor.Category, 'Runtime');
  assert.equal(fs.existsSync(plugin), false);
  const custom = create('--type', 'Runtime', '--module', 'OrbitCore', '--category', 'Physics', '--dry-run');
  assert.equal(custom.descriptor.Modules[0].Name, 'OrbitCore');
  assert.equal(custom.descriptor.Category, 'Physics');
});

test('mixed plugin previews both build rules, descriptor and tests before writing', (t) => {
  const { create, descriptor, plugin } = fixture(t);
  const args = ['--type', 'Mixed', '--module', 'OrbitPanel', '--runtime-module', 'OrbitCore',
    '--content', '--phase', 'PostEngineInit', '--runtime-phase', 'PostConfigInit'];
  const preview = create(...args, '--dry-run');
  assert.equal(preview.files.length, 11);
  assert.equal(fs.existsSync(plugin), false);
  assert.equal(preview.descriptor.CanContainContent, true);
  assert.deepEqual(preview.descriptor.Modules, [
    { Name: 'OrbitCore', Type: 'Runtime', LoadingPhase: 'PostConfigInit' },
    { Name: 'OrbitPanel', Type: 'Editor', LoadingPhase: 'PostEngineInit' },
  ]);
  assert.deepEqual(preview.tests, ['Orbit.OrbitCore.Module.IsLoaded', 'Orbit.OrbitPanel.Module.IsLoaded']);
  create(...args);
  assert.deepEqual(JSON.parse(fs.readFileSync(descriptor, 'utf8')), preview.descriptor);
  for (const [name, body] of Object.entries(preview.buildRules))
    assert.equal(fs.readFileSync(path.join(plugin, name), 'utf8'), body);
  assert.match(preview.buildRules['Source/OrbitPanel/OrbitPanel.Build.cs'], /"OrbitCore"/);
  assert.doesNotMatch(preview.buildRules['Source/OrbitCore/OrbitCore.Build.cs'], /OrbitPanel|UnrealEd/);
});

test('ambiguous roots, unsafe metadata, case collisions and existing plugin roots fail before writes', (t) => {
  const { root, create, plugin } = fixture(t);
  assert.throws(() => create('--author', 'user\n#define injected'), /author/i);
  assert.throws(() => create('--type', 'Mixed', '--runtime-module', 'OrbitEDITOR'), /duplicate|collision/i);
  assert.throws(() => create('--type', 'Mixed', '--runtime-phase', 'Incorrect'), /phase/i);
  assert.throws(() => addModuleToDescriptor({ Modules: [{ Name: 'OrbitCore' }] },
    { name: 'OrbitCORE', type: 'Runtime', loadingPhase: 'Default' }), /already/i);
  assert.throws(() => addModuleToDescriptor({ Modules: {} },
    { name: 'OrbitCore', type: 'Runtime', loadingPhase: 'Default' }), /descriptor/i);
  assert.throws(() => writeNewFiles(root, [{ relPath: 'One', content: '1' }, { relPath: 'ONE', content: '2' }]), /collision/i);
  assert.equal(fs.existsSync(path.join(root, 'One')), false);
  fs.mkdirSync(plugin, { recursive: true });
  assert.throws(() => create(), /already exists/);
  assert.deepEqual(fs.readdirSync(plugin), []);
  makeUnrealProject(root, { name: 'Other' });
  assert.throws(() => create('--dry-run'), /multiple|ambiguous/i);
});

test('linked plugin destinations are rejected even on preview', (t) => {
  const { root, create } = fixture(t);
  const destination = path.join(root, 'Elsewhere');
  fs.mkdirSync(destination);
  fs.symlinkSync(destination, path.join(root, 'Plugins'), process.platform === 'win32' ? 'junction' : 'dir');
  for (const args of [['--dry-run'], []]) assert.throws(() => create(...args), /link/i);
  assert.deepEqual(fs.readdirSync(destination), []);
});

test('explicit nested --project never falls back to a parent project', (t) => {
  const { root, plugin } = fixture(t);
  const nested = path.join(root, 'MissingProject');
  const create = () => run('scaffold-plugin', '--project', nested, '--name', 'Orbit');
  assert.throws(create, /project|ENOENT|missing/i);
  fs.mkdirSync(nested);
  assert.throws(create, /project|missing/i);
  assert.ok(!fs.existsSync(plugin));
});

test('nested plugin names block case-insensitive duplicates, excluding generated trees', (t) => {
  const { root, create, plugin } = fixture(t);
  const other = path.join(root, 'Plugins/Marketplace/Studio/Tools');
  fs.mkdirSync(path.join(other, 'Intermediate'), { recursive: true });
  fs.writeFileSync(path.join(other, 'Intermediate/Orbit.uplugin'), '{}');
  assert.ok(create('--dry-run').dryRun);
  fs.writeFileSync(path.join(other, 'ORBIT.uplugin'), '{"FileVersion":3}');
  for (const flags of [['--dry-run'], []]) assert.throws(() => create(...flags), /collision|already|duplicate/i);
  assert.ok(!fs.existsSync(plugin));
});

function occupiedModules({ root, project }) {
  fs.writeFileSync(project, JSON.stringify({ FileVersion: 3, Modules: [{ Name: 'HostDeclared' }] }));
  const other = path.join(root, 'Plugins/Marketplace/Other');
  fs.mkdirSync(other, { recursive: true });
  fs.writeFileSync(path.join(other, 'Other.uplugin'), JSON.stringify({
    FileVersion: 3, Modules: [{ Name: 'OtherDeclared' }],
  }));
  for (const [dir, name] of [[root, 'HostRule'], [other, 'OtherRule']]) {
    const folder = path.join(dir, 'Source/Nested', name);
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, name + '.Build.cs'), '// existing');
  }
  return ['HostDECLARED', 'OtherDeclared', 'HostRULE', 'OtherRule'];
}

test('mixed plugin preflight rejects host and sibling module names from declarations or rules', (t) => {
  const state = fixture(t);
  for (const name of occupiedModules(state)) {
    assert.throws(() => state.create('--type', 'Mixed', '--runtime-module', name), /collision|already|duplicate/i);
    assert.ok(!fs.existsSync(state.plugin));
  }
});

test('add-module protects host and sibling module names before descriptor edits', (t) => {
  const state = fixture(t);
  state.create();
  const original = fs.readFileSync(state.descriptor);
  for (const name of occupiedModules(state)) {
    const add = (...args) => run('add-module', '--plugin', state.descriptor, '--name', name, ...args);
    assert.throws(() => add('--dry-run'), /collision|already|duplicate/i);
    assert.throws(() => add(), /collision|already|duplicate/i);
    assert.deepEqual(fs.readFileSync(state.descriptor), original);
    assert.ok(!fs.existsSync(path.join(state.plugin, 'Source', name)));
  }
});

test('extend a native starter only once, preserving content and extra fields', (t) => {
  const { plugin, descriptor } = fixture(t);
  fs.mkdirSync(plugin, { recursive: true });
  const original = { FileVersion: 3, CanContainContent: true, Version: 11, Custom: [1] };
  fs.writeFileSync(descriptor, JSON.stringify(original));
  const add = (...args) => run('add-module', '--plugin', plugin, '--name', 'OrbitCore', ...args);
  const preview = add('--dry-run');
  assert.equal(preview.descriptor.Modules[0].Name, 'OrbitCore');
  assert.deepEqual(fs.readdirSync(plugin), ['Orbit.uplugin']);
  const second = path.join(plugin, 'Alias.uplugin');
  fs.writeFileSync(second, '{}');
  assert.throws(() => add(), /multiple|ambiguous/i);
  fs.unlinkSync(second);
  add();
  assert.deepEqual(JSON.parse(fs.readFileSync(descriptor)), { ...original, Modules: preview.descriptor.Modules });
  assert.throws(() => add(), /already/i);
});

test('native workflow stops on template errors despite a returned path and respects modification denial', () => {
  const skill = fs.readFileSync(new URL('../skills/new-editor-plugin/SKILL.md', import.meta.url), 'utf8');
  assert.match(skill, /IsPluginCreationAllowed/);
  assert.match(skill, /ValidateNewPluginNameAndLocation/);
  assert.match(skill, /template error.*path.*stop/i);
  assert.match(skill, /IsPluginModificationAllowed.*denied.*stop/i);
});

test('append modules without rewriting native formatting or unrelated numeric IDs', (t) => {
  const { descriptor, plugin } = fixture(t);
  fs.mkdirSync(plugin, { recursive: true });
  const source = '\uFEFF{\r\n  "FileVersion" : 3,\r\n  "CustomId": 9999999999999999999,\r\n  "Note": "]",\r\n';
  const modules = '  "Modules": [{"Name":"Old","Type":"Editor","PlatformAllowList":["Win64"]}';
  fs.writeFileSync(descriptor, source + modules + ']\r\n}\r\n');
  run('add-module', '--plugin', descriptor, '--name', 'OrbitCore');
  const after = fs.readFileSync(descriptor, 'utf8');
  assert.ok(after.startsWith(source + modules + ','));
  assert.ok(after.endsWith(']\r\n}\r\n'));
  assert.equal(JSON.parse(after.trim()).Modules[1].Name, 'OrbitCore');
});

test('refuse NoCode descriptors, mistyped flags and differently cased destination parents', (t) => {
  const { descriptor, plugin, create, root } = fixture(t);
  assert.throws(() => create('--dryrun'), /option/);
  fs.mkdirSync(path.join(root, 'plugins'));
  assert.throws(() => create('--dry-run'), /collision/i);
  fs.mkdirSync(plugin, { recursive: true });
  const original = JSON.stringify({ FileVersion: 3, NoCode: true });
  fs.writeFileSync(descriptor, original);
  assert.throws(() => run('add-module', '--plugin', plugin, '--name', 'OrbitCore'), /prohibits/i);
  assert.equal(fs.readFileSync(descriptor, 'utf8'), original);
  assert.equal(fs.existsSync(path.join(plugin, 'Source')), false);
});

test('an interrupted write rolls back only unchanged files owned by the operation', (t) => {
  const { root } = fixture(t);
  const files = ['temp/first', 'second', 'third'].map((relPath) => ({ relPath, content: 'ours' }));
  const write = fs.writeFileSync;
  t.mock.method(fs, 'writeFileSync', (...args) => {
    if (String(args[0]).endsWith('third')) {
      write(path.join(root, 'second'), 'user edit');
      throw new Error('interrupted');
    }
    return write(...args);
  });
  assert.throws(() => writeNewFiles(root, files), /interrupted/);
  assert.equal(fs.existsSync(path.join(root, 'temp')), false);
  assert.equal(fs.readFileSync(path.join(root, 'second'), 'utf8'), 'user edit');
});

test('descriptor drift and interrupted replacement leave the user file intact', (t) => {
  const { descriptor, create, plugin } = fixture(t);
  create();
  const add = (...args) => run('add-module', '--plugin', plugin, '--name', 'OrbitCore', ...args);
  const { originalHash } = add('--dry-run');
  const changed = fs.readFileSync(descriptor, 'utf8') + '\n';
  fs.writeFileSync(descriptor, changed);
  assert.throws(() => add('--if-hash', originalHash), /changed/i);
  const original = readDescriptor(descriptor);
  const content = moduleEdit(original, { Name: 'OrbitCore', Type: 'Runtime', LoadingPhase: 'Default' });
  t.mock.method(fs, 'renameSync', () => { throw new Error('descriptor locked'); });
  assert.throws(() => writeNewFiles(plugin, [{ relPath: 'Source/OrbitCore/temp', content: 'test' }], {
    finalize: () => replaceDescriptor(descriptor, original, content),
  }), /descriptor locked/);
  assert.equal(fs.readFileSync(descriptor, 'utf8'), changed);
  assert.deepEqual(fs.readdirSync(plugin).sort(), ['Orbit.uplugin', 'Source']);
  assert.deepEqual(fs.readdirSync(path.join(plugin, 'Source')), ['OrbitEditor']);
});

test('rollback retains a replacement even when its bytes match the scaffold', (t) => {
  const { root } = fixture(t);
  const file = path.join(root, 'entry');
  assert.throws(() => writeNewFiles(root, [{ relPath: 'entry', content: 'same' }], {
    finalize() {
      fs.renameSync(file, path.join(root, 'first'));
      fs.writeFileSync(file, 'same');
      throw new Error('interrupted');
    },
  }), /retained/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'same');
});

test('version checks compare both release fields and only the intended game section without writes', (t) => {
  const { root, project, descriptor, create } = fixture(t);
  create();
  const source = fs.readFileSync(descriptor);
  const check = (...args) => run('check-version', '--plugin', descriptor, ...args);
  assert.equal(check('--version', '1', '--version-name', '0.1.0').versionName, '0.1.0');
  assert.throws(() => check('--version', '2', '--version-name', '0.1.0'), /mismatch/i);
  assert.throws(() => check('--version', '1', '--version-name', '0.2.0'), /mismatch/i);
  assert.throws(() => check('--version', '1'), /version-name/);
  const release = ['--version', '1', '--version-name', '0.1.0'];
  assert.throws(() => check(...release, '--panel-version-name', 'stale'), /panel/i);
  const other = path.join(root, 'Orbit.uplugin');
  fs.copyFileSync(descriptor, other);
  assert.throws(() => check(...release, '--active-plugin', other), /active/i);
  assert.equal(check(...release, '--active-plugin', descriptor, '--panel-version-name', '0.1.0').version, 1);
  assert.deepEqual(fs.readFileSync(descriptor), source);
  const config = path.join(root, 'Config/DefaultGame.ini');
  fs.mkdirSync(path.dirname(config));
  const ini = '[Other]\r\nProjectVersion=wrong\r\n[/Script/EngineSettings.GeneralProjectSettings]\r\nProjectVersion = "1.2.3"\r\n';
  fs.writeFileSync(config, ini);
  const game = () => run('check-version', '--project', project, '--project-version', '1.2.3');
  assert.equal(game().projectVersion, '1.2.3');
  assert.equal(fs.readFileSync(config, 'utf8'), ini);
  fs.appendFileSync(config, 'ProjectVersion=2\n');
  assert.throws(game, /ambiguous/i);
});
