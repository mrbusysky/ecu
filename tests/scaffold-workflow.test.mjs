import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeTempDir, makeUnrealProject, removeDir } from './helpers.mjs';
import { writeNewFiles, addModuleToDescriptor } from '../scripts/lib/scaffold.mjs';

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

test('version checks compare both release fields and only the intended game section without writes', (t) => {
  const { root, project, descriptor, create } = fixture(t);
  create();
  const source = fs.readFileSync(descriptor);
  const check = (...args) => run('check-version', '--plugin', descriptor, ...args);
  assert.equal(check('--version', '1', '--version-name', '0.1.0').versionName, '0.1.0');
  assert.throws(() => check('--version', '2', '--version-name', '0.1.0'), /mismatch/i);
  assert.throws(() => check('--version', '1', '--version-name', '0.2.0'), /mismatch/i);
  assert.throws(() => check('--version', '1'), /version-name/);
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
