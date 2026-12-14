import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { engineTools } from '../scripts/lib/engine.mjs';
import { packagePlugin, parsePackageArgs } from '../scripts/lib/plugin-package.mjs';

const platform = { win32: 'Win64', linux: 'Linux', darwin: 'Mac' }[process.platform];
const suffix = { Win64: '.dll', Linux: '.so', Mac: '.dylib' }[platform];

function put(file, text = 'inert fixture') {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof text === 'string' ? text : JSON.stringify(text));
  return file;
}

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ecu uat '));
  t.after(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 4 }));
  const engine = path.join(root, 'UE');
  const project = put(path.join(root, 'Host/Game.uproject'), { EngineAssociation: '5.9' });
  put(path.join(engine, 'Engine/Build/Build.version'), { MajorVersion: 5, MinorVersion: 9 });
  const tool = put(engineTools(engine, process.platform).runUat);
  const source = path.join(root, 'Host/Plugins/Example');
  const descriptor = { FileVersion: 3, Version: 2, VersionName: '1.1', Modules: [{ Name: 'Studio', Type: 'Editor' }] };
  const plugin = put(path.join(source, 'Example.uplugin'), descriptor);
  put(path.join(source, 'Source/Studio/Studio.Build.cs'));
  put(path.join(source, 'Intermediate/stale.obj'));
  const output = path.join(root, 'Package');
  const args = { plugin, engine, project, output };
  const execute = { ...args, execute: true };
  const io = { assertIdle() {}, runEngine: fake };
  return { root, tool, args, execute, source, descriptor, io };
}

function value(args, key) {
  const prefix = '-' + key + '=';
  return args.find((arg) => arg.startsWith(prefix)).slice(prefix.length);
}

function fake(tool, args) {
  const out = value(args, 'Package');
  const src = value(args, 'Plugin');
  const descriptor = JSON.parse(fs.readFileSync(src));
  put(path.join(out, 'Example.uplugin'), { ...descriptor, Installed: true, EngineVersion: '5.9.0' });
  const name = 'UnrealEditor-Studio' + suffix;
  const bin = path.join(out, 'Binaries', platform);
  put(path.join(bin, name));
  put(path.join(bin, 'UnrealEditor.modules'), { BuildId: 'test', Modules: { Studio: name } });
  const stdout = 'Running: dotnet.exe "UnrealBuildTool.dll" UnrealEditor ' + platform + ' Development -Project=HostProject.uproject\nResult: Succeeded\nBUILD SUCCESSFUL\n';
  return { status: 0, stdout, stderr: '' };
}

test('package preview is inert, parses repeated dependencies and rejects malformed execution flags', (t) => {
  const { args, root, io } = fixture(t);
  const before = fs.readdirSync(root);
  io.runEngine = io.assertIdle = () => assert.fail('preview launched a tool');
  const preview = packagePlugin(args, io);
  assert.equal(preview.preview, true);
  assert.equal(preview.output, args.output);
  assert.deepEqual(fs.readdirSync(root), before);
  const cmd = fileURLToPath(new URL('../scripts/package-plugin.mjs', import.meta.url));
  const flags = Object.entries(args).flatMap(([k, v]) => ['--' + k, v]);
  const result = spawnSync(process.execPath, [cmd, ...flags], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).preview, true);
  assert.deepEqual(parsePackageArgs([...flags, '--dependency', 'A', '--dependency', 'B']).dependencies, ['A', 'B']);
  for (const extra of [['--execute', 'false'], ['--plugin', 'A'], ['--output'], ['--unexpected']])
    assert.throws(() => parsePackageArgs([...flags, ...extra]));
});

test('package stages a faithful isolated copy and verifies applicable targets only', (t) => {
  const { execute, source, io, tool, root } = fixture(t);
  const dep = put(path.join(root, 'Other/Other.uplugin'), { FileVersion: 3 });
  const files = ['Config/FilterPlugin.ini', 'Shaders/a.usf', 'Content/Data.uasset', 'Resources/ico.png', 'Binaries/ThirdParty/tool.dll'];
  for (const file of files) put(path.join(source, file));
  let workspace;
  io.runEngine = (binary, args) => {
    assert.equal(binary, tool);
    assert.equal(args[0], 'BuildPlugin');
    assert.equal(value(args, 'TargetPlatforms'), platform);
    const staged = path.dirname(value(args, 'Plugin'));
    workspace = path.dirname(value(args, 'Package'));
    assert.notEqual(staged, source);
    assert.notEqual(value(args, 'Dependencies'), dep);
    assert.ok(fs.existsSync(value(args, 'Dependencies')));
    assert.ok(!fs.existsSync(value(args, 'Package')));
    for (const file of files) assert.ok(fs.existsSync(path.join(staged, file)));
    assert.ok(!fs.existsSync(path.join(staged, 'Intermediate')));
    put(path.join(staged, 'Config/FilterPlugin.ini'), 'UAT changed this');
    return fake(binary, args);
  };
  const result = packagePlugin({ ...execute, dependencies: [dep] }, io);
  assert.equal(result.verdict, 'passed');
  assert.deepEqual(result.targets.map((x) => x.name), ['UnrealEditor']);
  assert.equal(fs.readFileSync(path.join(source, files[0]), 'utf8'), 'inert fixture');
  assert.ok(!fs.existsSync(workspace));
  assert.ok(fs.existsSync(path.join(execute.output, 'Example.uplugin')));
});

test('package refuses occupied, linked, ambiguous, nested and mismatched paths before running', (t) => {
  const { execute, source, io, root } = fixture(t);
  io.runEngine = () => assert.fail('should never execute');
  const other = put(path.join(root, 'Other/example.uplugin'), { FileVersion: 3 });
  const occupied = put(path.join(root, 'Busy/keep.txt'));
  for (const output of [path.dirname(occupied), path.join(source, 'Output'), path.join(root, 'Host/Output'), path.join(execute.engine, 'Output')])
    assert.throws(() => packagePlugin({ ...execute, output }, io), /exist|inside|overlap/i);
  assert.throws(() => packagePlugin({ ...execute, dependencies: [other] }, io), /duplicate|ambiguous/i);
  assert.equal(fs.readFileSync(occupied, 'utf8'), 'inert fixture');
  put(execute.project, { EngineAssociation: '5.8' });
  assert.throws(() => packagePlugin(execute, io), /mismatch/);
  put(execute.project, { EngineAssociation: '5.9' });
  fs.symlinkSync(path.join(root, 'Busy'), path.join(root, 'Alias'), 'junction');
  assert.throws(() => packagePlugin({ ...execute, output: path.join(root, 'Alias/New') }, io), /link/i);
  fs.symlinkSync(path.join(root, 'Busy'), path.join(source, 'Linked'), 'junction');
  assert.throws(() => packagePlugin(execute, io), /link/i);
});

test('package blocks on a running editor and rejects false greens, stale versions and racing output', (t) => {
  const { execute, io, source } = fixture(t);
  assert.throws(() => packagePlugin(execute, { ...io, assertIdle() { throw new Error('busy'); } }), /busy/);
  for (const error of ['exit', 'missing', 'version', 'log', 'race', 'changed']) {
    io.runEngine = (exe, args) => {
      const run = fake(exe, args);
      const out = value(args, 'Package');
      if (error === 'exit') return { ...run, status: 7 };
      if (error === 'missing') fs.unlinkSync(path.join(out, 'Binaries', platform, 'UnrealEditor-Studio' + suffix));
      if (error === 'version') put(path.join(out, 'Example.uplugin'), { Version: 1, VersionName: '1.1' });
      if (error === 'log') return { ...run, stdout: 'BUILD SUCCESSFUL\n' };
      if (error === 'race') put(path.join(execute.output, 'other'));
      if (error === 'changed') put(path.join(source, 'Source/new.cpp'));
      return run;
    };
    assert.throws(() => packagePlugin(execute, io), /exit|failed|absent|missing|version|target|exist|changed|artifact|descriptor/i);
    if (error === 'race') {
      assert.ok(fs.existsSync(path.join(execute.output, 'other')));
      execute.output += '2';
    } else assert.ok(!fs.existsSync(execute.output));
  }
});

test('runtime requires verified game products for Development and Shipping', (t) => {
  const { execute, io, descriptor } = fixture(t);
  descriptor.Modules[0].Type = 'Runtime';
  put(execute.plugin, descriptor);
  assert.throws(() => packagePlugin(execute, io), /target/i);
  io.runEngine = (exe, args) => {
    const run = fake(exe, args);
    for (const config of ['Development', 'Shipping']) {
      const dir = path.join(value(args, 'Package'), 'Intermediate/Build', platform, 'x64/UnrealGame', config, 'Studio');
      put(path.join(dir, 'Studio.precompiled'));
      put(path.join(dir, 'Module.Studio.cpp.obj'));
      run.stdout = run.stdout.replace('BUILD SUCCESSFUL', 'Running: dotnet.exe UnrealBuildTool.dll UnrealGame ' + platform + ' ' + config + ' -Project=Host.uproject\nResult: Succeeded\nBUILD SUCCESSFUL');
    }
    return run;
  };
  assert.equal(packagePlugin(execute, io).targets.length, 3);
});
