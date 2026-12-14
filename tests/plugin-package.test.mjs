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
  const root = fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), 'ecu uat '));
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
  for (const dir of ['Source', 'Content', 'Shaders', 'Resources', 'Binaries/ThirdParty']) {
    const source = path.join(path.dirname(src), dir);
    if (fs.existsSync(source)) fs.cpSync(source, path.join(out, dir), { recursive: true });
  }
  put(path.join(out, 'Example.uplugin'), { ...descriptor, Installed: true, EngineVersion: '5.9.0' });
  const name = 'UnrealEditor-Studio' + suffix;
  const bin = path.join(out, 'Binaries', platform);
  put(path.join(bin, name));
  put(path.join(bin, 'UnrealEditor.modules'), { BuildId: 'test', Modules: { Studio: name } });
  const stdout = buildLog(out, 'UnrealEditor', 'Development') + 'BUILD SUCCESSFUL\n';
  return { status: 0, stdout, stderr: '' };
}

function buildLog(out, name, config) {
  const host = path.join(out, 'HostProject', 'HostProject.uproject');
  return 'Running: dotnet.exe "UnrealBuildTool.dll" ' + [name, platform, config].join(' ') + ' -Project="' + host + '"\nResult: Succeeded\n';
}

const studioRules = `using UnrealBuildTool;
public class Studio : ModuleRules
{
  public Studio(ReadOnlyTargetRules Target) : base(Target)
  {
    // leave dependencies intact
    PublicDependencyModuleNames.Add("Core");
  }
}`;
const studioLib = 'Intermediate/Build/Win64/x64/UnrealEditor/Development/Studio/UnrealEditor-Studio.lib';

function binaryFixture(t) {
  const f = fixture(t);
  f.execute.binaryOnly = true;
  put(path.join(f.source, 'Source/Studio/Studio.Build.cs'), studioRules);
  put(path.join(f.source, 'Source/Studio/Private/Studio.cpp'));
  put(path.join(f.source, 'Source/Studio/Private/Details.h'));
  f.io.runEngine = (exe, args) => {
    const run = fake(exe, args);
    const out = value(args, 'Package');
    put(path.join(out, 'Binaries', platform, 'UnrealEditor-Studio.pdb'));
    put(path.join(out, 'Intermediate/Build', platform, 'UnrealEditor/Inc/Studio/UHT/Widget.generated.h'));
    put(path.join(out, 'Intermediate/Build', platform, 'UnrealEditor/Inc/Studio/UHT/Widget.gen.cpp'));
    put(path.join(out, 'Intermediate/Build', platform, 'UnrealEditor/Inc/Studio/UHT/Studio.init.gen.cpp'));
    if (platform === 'Win64') {
      assert.ok(!args.includes('-NoDeleteHostProject'));
      put(path.join(out, studioLib));
    }
    return run;
  };
  return f;
}

test('binary-only CLI previews without writing or launching and rejects ambiguous flags', (t) => {
  const { args, io } = binaryFixture(t);
  const flags = Object.entries(args).flatMap(([k, v]) => ['--' + k, v]);
  io.assertIdle = io.runEngine = () => assert.fail('preview launched a tool');
  const preview = packagePlugin(parsePackageArgs([...flags, '--binary-only']), io);
  assert.equal(preview.binaryOnly, true);
  assert.equal(preview.preview, true);
  assert.equal(fs.existsSync(args.output), false);
  assert.throws(() => parsePackageArgs([...flags, '--binary-only', '--binary-only']), /Duplicate/);
  assert.throws(() => parsePackageArgs([...flags, '--binary-only', 'false']));
});

test('binary-only retains consumer files and patches only packaged rules', (t) => {
  const { source, execute, io } = binaryFixture(t);
  const kept = ['Source/Studio/Public/Api.h', 'Source/Studio/Classes/Widget.h', 'Source/Studio/Public/Api.inl',
    'Source/ThirdParty/SDK/Lib.lib', 'Content/Icon.uasset', 'Shaders/Shader.usf', 'Resources/Logo.png',
    'Binaries/ThirdParty/sdk.dll'];
  for (const file of kept) put(path.join(source, file), file);
  const result = packagePlugin(execute, io);
  assert.equal(result.verdict, 'passed');
  assert.equal(result.consumerLoad, 'pending');
  const read = (key) => fs.readFileSync(path.join(execute.output, key), 'utf8');
  for (const file of kept) assert.equal(read(file), file);
  for (const file of ['Source/Studio/Private', 'HostProject', 'Binaries/' + platform + '/UnrealEditor-Studio.pdb'])
    assert.ok(!fs.existsSync(path.join(execute.output, file)), file);
  const rules = 'Source/Studio/Studio.Build.cs';
  assert.match(read(rules), /bUsePrecompiled = true;/);
  assert.match(read(rules), /PublicDependencyModuleNames.Add\("Core"\)/);
  assert.ok(read('Intermediate/Build/' + platform + '/UnrealEditor/Inc/Studio/UHT/Widget.generated.h'));
  assert.ok(!fs.readdirSync(execute.output, { recursive: true }).some(file => file.endsWith('.cpp')));
  if (platform === 'Win64') assert.ok(read(studioLib));
  assert.equal(fs.readFileSync(path.join(source, rules), 'utf8'), studioRules);
  assert.ok(fs.existsSync(path.join(source, 'Source/Studio/Private/Studio.cpp')));
  const normal = path.join(path.dirname(execute.output), 'Standard');
  packagePlugin({ ...execute, binaryOnly: false, output: normal }, { ...io, runEngine: fake });
  assert.equal(fs.readFileSync(path.join(normal, rules), 'utf8'), studioRules);
  assert.ok(fs.existsSync(path.join(normal, 'Source/Studio/Private/Studio.cpp')));
});

test('binary-only fails closed for unsupported rules, leaked source and private header dependencies', (t) => {
  const { source, execute, io } = binaryFixture(t);
  io.runEngine = () => assert.fail('invalid source reached UAT');
  const rules = path.join(source, 'Source/Studio/Studio.Build.cs');
  for (const text of ['// ' + studioRules.split('\n')[3], studioRules.replace('// leave', 'bUsePrecompiled = false; // leave')]) {
    put(rules, text);
    assert.throws(() => packagePlugin(execute, io), /rules|constructor|precompiled/i);
  }
  put(rules, studioRules);
  for (const [key, value] of [
    ['Source/Studio/Public/Api.h', '#include "../Private/Details.h"'],
    ['Source/ThirdParty/vendor.cpp', 'code'],
    ['Source/Studio/Private/runtime.dat', 'required'],
  ]) {
    const file = put(path.join(source, key), value);
    assert.throws(() => packagePlugin(execute, io), /private|source|unsupported/i);
    fs.unlinkSync(file);
  }
  put(execute.plugin, { Version: 1, VersionName: '1', CanContainContent: true });
  put(path.join(source, 'Content/Icon.uasset'));
  assert.throws(() => packagePlugin(execute, io), /module|content/i);
  assert.ok(!fs.existsSync(execute.output));
});

test('binary-only verifies UAT outputs before exporting and refuses incomplete packages', (t) => {
  const { source, execute, io } = binaryFixture(t);
  const build = io.runEngine;
  const failures = ['source', 'unexpected', 'config'];
  if (platform === 'Win64') failures.push('library');
  for (const error of failures) {
    const config = path.join(source, 'Config/DefaultExample.ini');
    if (error === 'config') put(config);
    io.runEngine = (exe, args) => {
      const run = build(exe, args);
      const out = value(args, 'Package');
      if (error === 'source') fs.unlinkSync(path.join(out, 'Source/Studio/Private/Studio.cpp'));
      if (error === 'unexpected') put(path.join(out, 'Extras/Code.cpp'));
      if (error === 'library') fs.unlinkSync(path.join(out, studioLib));
      return run;
    };
    assert.throws(() => packagePlugin(execute, io), /resource|source|config|library|missing|unsupported/i);
    assert.ok(!fs.existsSync(execute.output));
    if (error === 'config') fs.unlinkSync(config);
  }
});

test('binary-only checks public generated headers and forbids missing native link inputs', (t) => {
  const { source, execute, io } = binaryFixture(t);
  put(path.join(source, 'Source/Studio/Public/Widget.h'), '#include "Widget.generated.h"');
  const build = io.runEngine;
  io.runEngine = (exe, args) => {
    const run = build(exe, args);
    const dir = path.join(value(args, 'Package'), 'Intermediate/Build', platform, 'UnrealEditor/Inc');
    fs.unlinkSync(path.join(dir, 'Studio/UHT/Widget.generated.h'));
    put(path.join(dir, 'Other/UHT/Widget.generated.h'));
    return run;
  };
  assert.throws(() => packagePlugin(execute, io), /generated header/i);
  assert.ok(!fs.existsSync(execute.output));
  assert.equal(packagePlugin(execute, { ...io, runEngine: build }).verdict, 'passed');
});

test('binary-only rechecks both game manifests after filtering out debug symbols', (t) => {
  const { execute, io, descriptor } = binaryFixture(t);
  descriptor.Modules[0].Type = 'Runtime';
  put(execute.plugin, descriptor);
  const build = io.runEngine;
  const object = platform === 'Win64' ? 'Studio.cpp.obj' : 'Studio.cpp.o';
  const dir = (root, config) => path.join(root, 'Intermediate/Build', platform, 'x64/UnrealGame', config, 'Studio');
  let extra = ['Studio.pdb'];
  io.runEngine = (exe, args) => {
    const run = build(exe, args);
    const out = value(args, 'Package');
    for (const config of ['Development', 'Shipping']) {
      const folder = dir(out, config);
      put(path.join(folder, 'Studio.precompiled'), { OutputFiles: [object, ...extra] });
      put(path.join(folder, object), config);
      put(path.join(folder, 'Studio.pdb'));
      run.stdout = run.stdout.replace('BUILD SUCCESSFUL', buildLog(out, 'UnrealGame', config) + 'BUILD SUCCESSFUL');
    }
    return run;
  };
  assert.throws(() => packagePlugin(execute, io), /game artifact/);
  assert.ok(!fs.existsSync(execute.output));
  extra = [];
  assert.equal(packagePlugin(execute, io).verdict, 'passed');
  for (const config of ['Development', 'Shipping']) {
    const folder = dir(execute.output, config);
    assert.ok(fs.existsSync(path.join(folder, 'Studio.precompiled')));
    assert.equal(fs.readFileSync(path.join(folder, object), 'utf8'), config);
  }
});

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
  const ext = platform === 'Win64' ? '.obj' : '.o';
  const object = 'Module.Studio.cpp' + ext;
  const nested = 'Objects/Studio' + ext;
  let shipping;
  io.runEngine = (exe, args) => {
    const run = fake(exe, args);
    for (const config of ['Development', 'Shipping']) {
      const dir = path.join(value(args, 'Package'), 'Intermediate/Build', platform, 'x64/UnrealGame', config, 'Studio');
      put(path.join(dir, 'Studio.precompiled'), config === 'Shipping' ? shipping : { OutputFiles: [object] });
      put(path.join(dir, object));
      put(path.join(dir, nested));
      put(path.join(dir, '..', 'Outside' + ext));
      put(path.join(dir, 'Empty' + ext), '');
      run.stdout = run.stdout.replace('BUILD SUCCESSFUL', buildLog(value(args, 'Package'), 'UnrealGame', config) + 'BUILD SUCCESSFUL');
    }
    return run;
  };
  for (shipping of [
    'invalid JSON', {}, { OutputFiles: [] }, { OutputFiles: [object, 'Missing' + ext] },
    { OutputFiles: [object, 'Empty' + ext] }, { OutputFiles: ['../Outside' + ext] },
    { OutputFiles: ['..\\Outside' + ext] }, { OutputFiles: ['/absolute' + ext] },
    { OutputFiles: ['C:\\absolute' + ext] }, { OutputFiles: [object, 42] },
    { OutputFiles: ['Studio.precompiled'] },
  ]) {
    assert.throws(() => packagePlugin(execute, io), /manifest|OutputFiles|artifact|JSON/i);
    assert.ok(!fs.existsSync(execute.output));
  }
  shipping = { OutputFiles: [object, nested] };
  assert.equal(packagePlugin(execute, io).targets.length, 3);
});

test('package checks native eligibility, dependency resolution and retained resources', (t) => {
  const { execute, io, source, descriptor, root } = fixture(t);
  descriptor.Modules[0].Type = 'Runtime';
  descriptor.Modules[0].TargetDenyList = ['Game'];
  descriptor.Plugins = [{ Name: 'Other', Enabled: true }];
  put(execute.plugin, descriptor);
  assert.throws(() => packagePlugin(execute, io), /dependency|dependencies/i);
  const dep = put(path.join(root, 'Other/Other.uplugin'), { FileVersion: 3 });
  execute.dependencies = [dep];
  put(path.join(source, 'Resources/Icon.png'));
  io.runEngine = (exe, args) => {
    const result = fake(exe, args);
    fs.unlinkSync(path.join(value(args, 'Package'), 'Resources/Icon.png'));
    return result;
  };
  assert.throws(() => packagePlugin(execute, io), /missing|resource/i);
  io.runEngine = fake;
  assert.equal(packagePlugin(execute, io).targets.length, 1);
});

test('missing original content, altered resources, invalid modules or unrelated target logs block delivery', (t) => {
  const { execute, source, io, descriptor } = fixture(t);
  const resource = put(path.join(source, 'Resources/Icon.png'), 'abc');
  delete execute.project;
  for (const failure of ['content', 'modules', 'log', 'linked']) {
    io.runEngine = (exe, args) => {
      const result = fake(exe, args);
      const out = value(args, 'Package');
      if (failure === 'content') put(path.join(out, 'Resources/Icon.png'), 'xyz');
      if (failure === 'modules') put(path.join(out, 'Example.uplugin'), {
        ...descriptor, Installed: true, EngineVersion: '5.9.0', Modules: [...descriptor.Modules, { Name: 'Extra', Type: 'Runtime' }],
      });
      if (failure === 'log') result.stdout = result.stdout.replace('HostProject.uproject', 'Other.uproject');
      if (failure === 'linked') fs.symlinkSync(source, path.join(out, 'Alias'), 'junction');
      return result;
    };
    assert.throws(() => packagePlugin(execute, io), /changed|descriptor|target|link/i);
    assert.ok(!fs.existsSync(execute.output));
    assert.equal(fs.readFileSync(resource, 'utf8'), 'abc');
  }
  put(execute.plugin, { ...descriptor, Modules: [], CanContainContent: true });
  assert.throws(() => packagePlugin(execute, io), /content/i);
});

test('a standalone content-only package needs a valid engine and no native target evidence', (t) => {
  const { execute, io, descriptor, root } = fixture(t);
  const data = { ...descriptor, Modules: [], CanContainContent: true };
  delete execute.project;
  execute.plugin = put(path.join(root, 'Standalone/Example.uplugin'), data);
  put(path.join(root, 'Standalone/Content/File.uasset'));
  io.runEngine = (exe, args) => {
    const out = value(args, 'Package');
    put(path.join(out, 'Example.uplugin'), { ...data, Installed: true, EngineVersion: '5.9.0' });
    put(path.join(out, 'Content/File.uasset'));
    return { status: 0, stdout: 'BUILD SUCCESSFUL\n', stderr: '' };
  };
  const result = packagePlugin(execute, io);
  assert.deepEqual(result.targets, []);
  assert.equal(result.consumerLoad, 'pending');
});

test('preview resolves engine plugins, rejects missing module rules and avoids sibling plugin trees', (t) => {
  const { args, root, source, descriptor } = fixture(t);
  descriptor.Plugins = [{ Name: 'Other', Enabled: true }];
  put(args.plugin, descriptor);
  put(path.join(args.engine, 'Engine/Plugins/Category/Other/Other.uplugin'), { FileVersion: 3 });
  assert.equal(packagePlugin(args).preview, true);
  put(path.join(root, 'Another/Another.uplugin'), { FileVersion: 3 });
  assert.throws(() => packagePlugin({ ...args, output: path.join(root, 'Another/Package') }), /inside/i);
  fs.unlinkSync(path.join(source, 'Source/Studio/Studio.Build.cs'));
  assert.throws(() => packagePlugin(args), /rules|Build.cs/i);
});

test('content-only packages validate pinned dependencies before staging even without UBT', (t) => {
  const { execute, io, source, descriptor, root } = fixture(t);
  const required = { Name: 'Other', Version: 7, Enabled: true };
  put(execute.plugin, { ...descriptor, Modules: [], CanContainContent: true, Plugins: [required] });
  put(path.join(source, 'Content/File.uasset'));
  const dep = put(path.join(root, 'Other/Other.uplugin'), { FileVersion: 3, Version: 6 });
  execute.dependencies = [dep];
  io.assertIdle = () => assert.fail('must fail before staging');
  assert.throws(() => packagePlugin(execute, io), /version.*Other|Other.*version/i);
  assert.ok(!fs.existsSync(execute.output));
  put(dep, { FileVersion: 3, Version: 7 });
  assert.equal(packagePlugin({ ...execute, execute: false }, io).preview, true);
});

test('transitive pins check explicit and engine candidates, including engine-to-engine references', (t) => {
  const { args, root, descriptor } = fixture(t);
  put(args.plugin, { ...descriptor, Plugins: [{ Name: 'Bridge', Enabled: true }] });
  const bridge = { FileVersion: 3, Plugins: [{ Name: 'Other', Enabled: true, Version: 7 }] };
  const dep = put(path.join(root, 'Bridge/Bridge.uplugin'), bridge);
  const enginePlugins = path.join(args.engine, 'Engine/Plugins');
  const other = put(path.join(enginePlugins, 'Other/Other.uplugin'), { FileVersion: 3, Version: 6 });
  const preview = (...dependencies) => packagePlugin({ ...args, dependencies });
  assert.throws(() => preview(dep), /version.*Other|Other.*version/i);
  put(path.join(enginePlugins, 'Bridge/Bridge.uplugin'), bridge);
  assert.throws(() => preview(), /version.*Other|Other.*version/i);
  put(other, { FileVersion: 3, Version: 7 });
  assert.equal(preview().preview, true);
  const stale = put(path.join(root, 'Other/Other.uplugin'), { FileVersion: 3, Version: 6 });
  assert.throws(() => preview(dep, stale), /version.*Other|Other.*version/i);
  put(stale, { FileVersion: 3, Version: 7 });
  assert.equal(preview(dep, stale).preview, true);
});

test('only dependencies active for an eligible target, configuration and platform are required', (t) => {
  const { args, descriptor } = fixture(t);
  descriptor.Plugins = [
    { Name: 'ServerOnly', TargetAllowList: ['Server'] },
    { Name: 'DebugOnly', TargetConfigurationAllowList: ['Debug'] },
    { Name: 'NoHost', HasExplicitPlatforms: true, PlatformAllowList: [] },
    { Name: 'OtherPlatform', SupportedTargetPlatforms: ['Android'] },
    { Name: 'NoBuild', TargetDenyList: ['Editor', 'Game'] },
    { Name: 'NoConfig', TargetConfigurationDenyList: ['Development', 'Shipping'] },
    { Name: 'ShippingGame', TargetAllowList: ['Game'], TargetConfigurationAllowList: ['Shipping'] },
  ].map(ref => ({ Enabled: true, ...ref }));
  put(args.plugin, descriptor);
  assert.equal(packagePlugin(args).preview, true);
  descriptor.Modules[0].Type = 'Runtime';
  put(args.plugin, descriptor);
  assert.throws(() => packagePlugin(args), /ShippingGame/);
  descriptor.Modules[0].TargetConfigurationDenyList = ['Shipping'];
  put(args.plugin, descriptor);
  assert.equal(packagePlugin(args).preview, true);
});

test('a packaged dependency cannot lose or change its version pin', (t) => {
  const { execute, io, descriptor, root } = fixture(t);
  descriptor.Plugins = [{ Name: 'Other', Enabled: true, Version: 7 }];
  put(execute.plugin, descriptor);
  execute.dependencies = [put(path.join(root, 'Other/Other.uplugin'), { FileVersion: 3, Version: 7 })];
  for (const Version of [undefined, 8]) {
    io.runEngine = (exe, args) => {
      const run = fake(exe, args);
      const file = path.join(value(args, 'Package'), 'Example.uplugin');
      const packaged = JSON.parse(fs.readFileSync(file));
      packaged.Plugins[0].Version = Version;
      put(file, packaged);
      return run;
    };
    assert.throws(() => packagePlugin(execute, io), /dependency.*Other|Other.*version/i);
    assert.ok(!fs.existsSync(execute.output));
  }
});
