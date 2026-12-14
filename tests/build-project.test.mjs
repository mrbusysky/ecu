import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { makeTempDir, makeUnrealProject, removeDir } from './helpers.mjs';
import { engineTools } from '../scripts/lib/engine.mjs';

const runner = () => import('../scripts/build-project.mjs');

test('native tool boundary preserves spaces and an actual exit code of seven', async (t) => {
  const { runEngine } = await import('../scripts/lib/build-host.mjs');
  const f = fixture(t);
  const win = process.platform === 'win32';
  const script = f.put(
    win ? 'Engine folder/Build.bat' : 'Engine folder/Build.sh',
    win ? '@echo off\r\necho %~1\r\nexit /b 7\r\n' : '#!/bin/sh\nprintf "%s\\n" "$1"\nexit 7\n',
  );
  if (!win) fs.chmodSync(script, 0o700);
  const result = runEngine(script, ['-Project=Folder With Spaces/Demo.uproject']);
  assert.equal(result.status, 7, result.error?.message);
  assert.equal(result.stdout.trim(), '-Project=Folder With Spaces/Demo.uproject');
});

test('Mac and Linux launchers quote arguments and Windows rejects shell expansion', async () => {
  const { launcherText } = await import('../scripts/lib/build-state.mjs');
  for (const platform of ['Mac', 'Linux']) {
    const text = launcherText(platform, ['/path with spaces/node', "a'b", '$(foo)']);
    assert.ok(text.includes("exec '/path with spaces/node' 'a'\\''b' '$(foo)'"));
  }
  assert.throws(() => launcherText('Win64', ['C:\\%TEMP%\\node.exe']));
});

test('custom plugin builds require matching host inclusion, module binary and build ID', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const opts = { project: f.project, plugin: 'Example' };
  const mod = { Name: 'ExampleEditor', Type: 'Editor', GameTargetAllowList: ['Studio'] };
  f.put('Game/Plugins/Example/Example.uplugin', JSON.stringify({ Modules: [mod] }));
  const platform = perform(opts, f.io).platform;
  const dir = 'Plugins/Example/Binaries/' + platform + '/';
  const product = 'UnrealEditor-ExampleEditor.dll';
  const manifest = { BuildId: '123', Modules: { ExampleEditor: product } };
  const file = f.put('Game/' + dir + 'UnrealEditor.modules', JSON.stringify(manifest));
  f.put('Game/' + dir + product, 'binary');
  const additions = {
    Version: { BuildId: '123' },
    BuildPlugins: [],
    BuildProducts: [{ Type: 'DynamicLibrary', Path: '$(ProjectDir)/' + dir + product }],
  };
  const io = {
    ...f.io,
    run: (tool, args) => {
      const out = f.io.run(tool, args);
      if (args[0] === 'Studio') {
        const receipt = path.join(f.base, 'Game/Binaries', platform, 'Studio.target');
        fs.writeFileSync(
          receipt,
          JSON.stringify({ ...JSON.parse(fs.readFileSync(receipt, 'utf8')), ...additions }),
        );
      }
      return out;
    },
  };
  assert.match(perform({ ...opts, execute: true }, io).problem, /missing from target/);
  additions.BuildPlugins.push('Example');
  assert.equal(perform({ ...opts, execute: true }, io).state, 'success');
  fs.writeFileSync(file, JSON.stringify({ ...manifest, BuildId: '456' }));
  assert.equal(perform({ ...opts, status: true }, io).state, 'stale');
  assert.match(perform({ ...opts, execute: true }, io).problem, /identity/);
  fs.writeFileSync(file, JSON.stringify({ ...manifest, Modules: {} }));
  assert.match(perform({ ...opts, execute: true }, io).problem, /Missing plugin module/);
});

test('malformed handoffs and changed execution evidence cannot certify success', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const opts = { project: f.project };
  const result = perform({ ...opts, execute: true }, f.io);
  for (const override of [
    { exitCode: 7 },
    { steps: [] },
    { project: 'foreign' },
    { schema: 2 },
    { target: 'different' },
  ]) {
    f.put('Game/Saved/ECU/BuildResult.json', JSON.stringify({ ...result, ...override }));
    assert.equal(perform({ ...opts, status: true }, f.io).state, 'stale');
  }
});
function fixture(t) {
  const base = fs.realpathSync(makeTempDir('ecu editor '));
  t.after(() => removeDir(base));
  function put(name, content = '') {
    const file = path.join(base, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
    return file;
  }
  const project = makeUnrealProject(path.join(base, 'Game'), { association: '../SDK' });
  put('SDK/Engine/Build/Build.version', '{"MajorVersion":5,"MinorVersion":9,"Changelist":123}');
  const tools = engineTools(path.join(base, 'SDK'), process.platform);
  put(path.relative(base, tools.build));
  if (process.platform === 'win32') put('SDK/Engine/Build/BatchFiles/Clean.bat');
  const source = put('Game/Source/Studio.Target.cs', 'Type = TargetType.Editor;');
  const calls = [];
  const io = {
    idle: () => {},
    run: (_tool, args) => {
      calls.push(args);
      if (args.includes('-Mode=QueryTargets'))
        fs.writeFileSync(
          args.find((a) => a.startsWith('-Output=')).slice(8),
          JSON.stringify({ Targets: [{ Name: 'Studio', Type: 'Editor', Path: source }] }),
        );
      else if (args.includes('-ProjectFiles')) {
        put('Game/Demo.sln', 'Project("type") = "Demo", "Intermediate/ProjectFiles/Demo.vcxproj", "id"');
        put(
          'Game/Intermediate/ProjectFiles/Demo.vcxproj',
          '<None Include="../../Demo.uproject"/><None Include="../../Source/Studio.Target.cs"/>',
        );
      } else if (!args.some((a) => a.startsWith('-Target=')))
        put(
          'Game/Binaries/' + args[1] + '/Studio.target',
          JSON.stringify({
            TargetName: 'Studio',
            TargetType: 'Editor',
            Platform: args[1],
            Configuration: 'Development',
            Project: '../../Demo.uproject',
          }),
        );
      return { status: 0, stdout: 'Generating VisualStudio project files:\nResult: Succeeded', stderr: '' };
    },
  };
  return { base, source, project, calls, put, io };
}

function firstLaunchSettings(eol = '\r\n') {
  return [
    '[/Script/AndroidFileServerEditor.AndroidFileServerRuntimeSettings]',
    'bEnablePlugin=True',
    'bAllowNetworkConnection=True',
    'SecurityToken=' + 'A'.repeat(32),
    'bIncludeInShipping=False',
    'bAllowExternalStartInShipping=False',
    'bCompileAFSProject=False',
    'bUseCompression=False',
    'bLogFiles=False',
    'bReportStats=False',
    'ConnectionType=USBOnly',
    'bUseManualIPAddress=False',
    'ManualIPAddress=',
    '',
    '',
  ].join(eol);
}

test('first launch keeps a completed editor build valid without running tools or rewriting evidence', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const opts = { project: f.project, mode: 'regenerate-build' };
  const original = '[Project]\r\nSetting=1\r\n';
  const ini = f.put('Game/Config/DefaultEngine.ini', original);
  const ready = perform({ ...opts, prepare: true }, f.io);
  const pinned = { ...opts, operation: ready.id, expect: ready.digest };
  assert.equal(perform({ ...pinned, execute: true }, f.io).state, 'success');
  const proof = path.join(f.base, 'Game/Saved/ECU/BuildResult.json');
  const before = fs.readFileSync(proof);
  const calls = f.calls.length;
  fs.appendFileSync(ini, '\r\n' + firstLaunchSettings());
  const current = perform(opts, f.io).digest;
  assert.notEqual(current, ready.digest);
  const check = (args) => perform({ ...args, status: true }, f.io);
  assert.equal(check(pinned).state, 'success');
  assert.equal(check(opts).digest, ready.digest);
  fs.writeFileSync(ini, original.replace('Setting=1', 'Setting=2') + '\r\n' + firstLaunchSettings());
  assert.equal(check(pinned).state, 'stale');
  fs.writeFileSync(ini, original + '\r\n' + firstLaunchSettings());
  assert.equal(check({ ...pinned, operation: 'wrong' }).state, 'stale');
  assert.equal(check({ ...pinned, expect: current }).state, 'stale');
  assert.deepEqual(fs.readFileSync(proof), before);
  assert.equal(f.calls.length, calls);
  f.put('Game/Binaries/' + ready.platform + '/Studio.target', '{}');
  assert.equal(check(pinned).state, 'stale');
});

test('first launch cannot hide config, plugin, target or source edits', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const opts = { project: f.project };
  const defaults = firstLaunchSettings('\n');
  const ini = 'Game/Config/DefaultEngine.ini';
  const check = () => perform({ ...opts, status: true }, f.io).state;
  assert.equal(perform({ ...opts, execute: true }, f.io).state, 'success');
  for (const changed of [
    defaults.replace('bCompileAFSProject=False', 'bCompileAFSProject=True'),
    defaults.replace('A'.repeat(32), 'invalid'),
    defaults + 'Unknown=True\n',
    '[/Script/WindowsTargetPlatform.WindowsTargetSettings]\nCompiler=Clang\n\n' + defaults,
  ]) {
    f.put(ini, changed);
    assert.equal(check(), 'stale');
  }
  f.put(ini, defaults);
  assert.equal(check(), 'success');
  for (const file of [
    'Config/DefaultInput.ini',
    'Config/DefaultGame.ini',
    'Plugins/Demo/Config/DefaultEngine.ini',
    'Source/Module.Build.cs',
    'Source/Module.cpp',
  ]) {
    const written = f.put('Game/' + file, defaults);
    assert.equal(check(), 'stale', file);
    fs.unlinkSync(written);
  }
  fs.appendFileSync(f.source, '\n// changed');
  assert.equal(check(), 'stale');
});

test('first launch never relaxes preparation or ignores changes to preexisting settings', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const opts = { project: f.project };
  const ready = perform({ ...opts, prepare: true }, f.io);
  const pinned = { ...opts, operation: ready.id, expect: ready.digest };
  const ini = f.put('Game/Config/DefaultEngine.ini', firstLaunchSettings());
  assert.equal(perform({ ...pinned, status: true }, f.io).state, 'stale');
  assert.throws(() => perform({ ...pinned, execute: true }, f.io), /changed/);
  assert.equal(f.calls.length, 0);
  assert.equal(perform({ ...opts, execute: true, replace: ready.id }, f.io).state, 'success');
  fs.writeFileSync(ini, firstLaunchSettings().replace('A'.repeat(32), 'B'.repeat(32)));
  assert.equal(perform({ ...opts, status: true }, f.io).state, 'stale');
  fs.unlinkSync(ini);
  assert.equal(perform({ ...opts, status: true }, f.io).state, 'stale');
});

test('inert preview resolves custom targets and refuses ambiguous project directories', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const preview = perform({ project: f.project }, f.io);
  assert.equal(preview.target, 'Studio');
  assert.equal(preview.mode, 'build');
  assert.equal(f.calls.length, 0);
  assert.ok(!fs.existsSync(path.join(f.base, 'Game/Saved')));
  makeUnrealProject(path.dirname(f.project), { name: 'Other' });
  assert.throws(() => perform({ project: path.dirname(f.project) }, f.io), /multiple|ambiguous/i);
  assert.equal(perform({ project: f.project }, f.io).target, 'Studio');
});
test('editing code after handoff or after success invalidates its evidence', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const opts = { project: f.project, mode: 'regenerate-build' };
  const ready = perform({ ...opts, prepare: true }, f.io);
  assert.match(fs.readFileSync(ready.launcher, 'utf8'), /--execute/);
  assert.equal(f.calls.length, 0);
  const result = perform({ ...opts, execute: true, expect: ready.digest, operation: ready.id }, f.io);
  assert.throws(
    () => perform({ ...opts, execute: true, expect: ready.digest, operation: ready.id }, f.io),
    /Expired/,
  );
  assert.equal(result.state, 'success');
  assert.deepEqual(
    f.calls.map((a) => a[0]),
    ['-Mode=QueryTargets', '-ProjectFiles', 'Studio'],
  );
  assert.equal(perform({ ...opts, status: true }, f.io).state, 'success');
  fs.appendFileSync(f.source, '// edit');
  assert.equal(perform({ ...opts, status: true }, f.io).state, 'stale');
  assert.throws(() => perform({ ...opts, execute: true, expect: ready.digest }, f.io), /changed|stale/i);
  assert.equal(f.calls.length, 3);
});
test('unknown host, unconfirmed clean, and unsupported reset stop before writes', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const opts = { project: f.project, execute: true };
  assert.throws(
    () =>
      perform(opts, {
        ...f.io,
        idle: () => {
          throw Error('editor active');
        },
      }),
    /editor active/,
  );
  assert.throws(() => perform({ ...opts, mode: 'clean-build' }, f.io), /confirm|preview/i);
  assert.throws(() => perform({ ...opts, mode: 'reset-build' }, f.io));
  assert.throws(() => perform({ ...opts, mode: 'other' }, f.io));
  assert.equal(f.calls.length, 0);
});
test('a failing engine stops subsequent stages and preserves its exit code', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const opts = { project: f.project, mode: 'regenerate-build' };
  const bad = {
    ...f.io,
    run: (tool, args) =>
      args.includes('-ProjectFiles') ? { status: 7, stdout: 'failed', stderr: '' } : f.io.run(tool, args),
  };
  const failed = perform({ ...opts, execute: true }, bad);
  assert.equal(failed.state, 'failed');
  assert.equal(failed.exitCode, 7);
  assert.equal(f.calls.length, 1);
  assert.equal(perform({ ...opts, status: true }, f.io).state, 'failed');
});
test('Windows shell expansion is rejected and POSIX tool paths stay separate', async () => {
  const { engineSpawn, assertIdle } = await import('../scripts/lib/build-host.mjs');
  for (const arg of ['%PATH%', 'a!b', 'foo"bar', 'a\nb', 'a&b'])
    assert.throws(() => engineSpawn('C:\\UE\\Build.bat', [arg], 'win32'));
  const plan = engineSpawn('/UE 5/Build.sh', ['-Project=/game dir/a.uproject'], 'linux');
  assert.deepEqual(plan.args, ['-Project=/game dir/a.uproject']);
  assert.throws(() => assertIdle(null));
  assert.throws(() => assertIdle('UnrealEditor-Cmd.exe'));
  assert.throws(() => assertIdle('dotnet UnrealBuildTool.dll'));
});

test('host checks ignore the runner target, detect native and managed processes', async () => {
  const { processNames, assertIdle } = await import('../scripts/lib/build-host.mjs');
  const table = '99999 node node runner.js --target UnrealEditor\n12345 zsh -zsh';
  assert.doesNotThrow(() => assertIdle(processNames(table)));
  for (const row of [
    '3 UnrealEditor-Cm UnrealEditor-Cmd',
    '4 /Applications/Epic Games/dotnet /Applications/Epic Games/dotnet /UE/UnrealBuildTool.dll',
  ]) {
    assert.throws(() => assertIdle(processNames(table + '\n' + row)), /process detected/);
  }
});

test('a Mac editor executable with spaces and a relative argv0 still blocks builds', async () => {
  const { processNames, assertIdle } = await import('../scripts/lib/build-host.mjs');
  const table = '42 /Applications/Epic Games/UnrealEditor.app/Contents/MacOS/UnrealEditor ./UnrealEditor';
  assert.throws(() => assertIdle(processNames(table)), /process detected/);
});

test('generated target edits invalidate a completed build even when the target name is unchanged', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  fs.unlinkSync(f.source);
  const source = f.put('Game/Intermediate/Source/Studio.Target.cs', 'Type = TargetType.Editor;');
  const io = {
    ...f.io,
    run: (tool, args) => {
      const result = f.io.run(tool, args);
      if (args.includes('-Mode=QueryTargets')) {
        fs.writeFileSync(
          args[2].slice(8),
          JSON.stringify({ Targets: [{ Name: 'Studio', Type: 'Editor', Path: source }] }),
        );
      }
      return result;
    },
  };
  assert.equal(perform({ project: f.project, execute: true }, io).state, 'success');
  fs.appendFileSync(source, 'ExtraModuleNames.Add("Extra");');
  assert.equal(perform({ project: f.project, status: true }, io).state, 'stale');
});

test('a clean rechecks the same scope, rejects unsafe outputs and stops on engine failure', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const opts = { project: f.project, execute: true };
  let file = f.put('Game/Binaries/Win64/output.dll');
  let cleans = 0;
  const io = {
    ...f.io,
    run: (tool, args) => {
      if (args.includes('-DryRun'))
        return { status: 0, stdout: 'Cleaning Studio binaries...\n    Deleting ' + file + '...\n' };
      if (args[0].startsWith('-Target=')) {
        cleans++;
        return { status: 7 };
      }
      return f.io.run(tool, args);
    },
  };
  const preview = perform({ ...opts, mode: 'preview-clean' }, io);
  assert.deepEqual(preview.paths, [file]);
  const clean = { ...opts, mode: 'clean-build', confirm: preview.confirm };
  assert.equal(perform(clean, io).exitCode, 7);
  assert.ok(!f.calls.some((a) => a[0] === 'Studio'));
  file = f.put('Game/Binaries/Win64/other.dll');
  assert.match(perform(clean, io).problem, /changed/);
  file = f.source;
  assert.match(perform(clean, io).problem, /outside/);
  assert.equal(cleans, 1);
});

test('source subtree changes invalidate evidence, including plugin libraries and Content source', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const opts = { project: f.project };
  f.put('Game/Plugins/Work/Work.uplugin', '{}');
  for (const file of ['Plugins/Work/Source/ThirdParty/x.lib', 'Source/Content/a.c']) {
    const source = f.put('Game/' + file, 'before');
    const ready = perform({ ...opts, execute: true }, f.io);
    assert.equal(ready.state, 'success');
    assert.equal(perform({ ...opts, status: true, operation: 'older' }, f.io).state, 'stale');
    fs.appendFileSync(source, 'after');
    assert.equal(perform({ ...opts, status: true }, f.io).state, 'stale');
  }
});

test('one pending handoff, one lock, no replacement of personal files or changed launchers', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const opts = { project: f.project, prepare: true };
  const lock = f.put('Game/Saved/ECU/Build.lock', '123');
  assert.throws(() => perform(opts, f.io), /EEXIST/);
  fs.unlinkSync(lock);
  const ready = perform(opts, f.io);
  assert.throws(() => perform(opts, f.io), /Pending/);
  fs.writeFileSync(ready.launcher, 'personal');
  assert.throws(() => perform({ ...opts, replace: ready.id }, f.io), /Preserve/);
  assert.equal(fs.readFileSync(ready.launcher, 'utf8'), 'personal');
  assert.equal(f.calls.length, 0);
});

test('a failed state write keeps the previous launcher usable and leaves no orphan on first prepare', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const opts = { project: f.project, prepare: true };
  let locked = true;
  const rename = fs.renameSync;
  t.mock.method(fs, 'renameSync', (from, to) => {
    if (locked && path.basename(to) === 'BuildResult.json') throw new Error('locked result');
    return rename(from, to);
  });
  assert.throws(() => perform(opts, f.io), /locked result/);
  assert.deepEqual(fs.readdirSync(path.join(f.base, 'Game/Saved/ECU')), []);
  locked = false;
  const ready = perform(opts, f.io);
  const before = fs.readFileSync(ready.launcher);
  locked = true;
  assert.throws(() => perform({ ...opts, replace: ready.id }, f.io), /locked result/);
  assert.deepEqual(fs.readFileSync(ready.launcher), before);
  locked = false;
  const result = perform({ project: f.project, execute: true, expect: ready.digest, operation: ready.id }, f.io);
  assert.equal(result.state, 'success');
});

test('handoff verification binds the expected digest and installed versus source engine', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const opts = { project: f.project, mode: 'regenerate-build' };
  const ready = perform({ ...opts, prepare: true }, f.io);
  assert.equal(perform({ ...opts, status: true, expect: 'obsolete' }, f.io).state, 'stale');
  f.put('SDK/Engine/Build/InstalledBuild.txt');
  assert.throws(
    () => perform({ ...opts, execute: true, expect: ready.digest, operation: ready.id }, f.io),
    /changed/i,
  );
  assert.equal(f.calls.length, 0);
});

test('a new file during the last idle check cancels the approved clean before launch', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const opts = { project: f.project, execute: true };
  const folder = path.dirname(f.put('Game/Intermediate/Build/fixture.obj'));
  let previews = 0;
  let cleans = 0;
  const io = {
    idle() {
      if (previews === 2) f.put('Game/Intermediate/Build/late.txt', 'keep');
    },
    run(tool, args) {
      if (args.includes('-DryRun')) {
        previews++;
        return { status: 0, stdout: 'Cleaning Studio binaries...\n    Deleting ' + folder + '...\n' };
      }
      if (args[0].startsWith('-Target=')) {
        cleans++;
        return { status: 0, stdout: 'Cleaning Studio binaries...' };
      }
      return f.io.run(tool, args);
    },
  };
  const { confirm } = perform({ ...opts, mode: 'preview-clean' }, io);
  const result = perform({ ...opts, mode: 'clean-build', confirm }, io);
  assert.equal(cleans, 0);
  assert.match(result.problem, /changed/i);
  assert.ok(!f.calls.some((args) => args[0] === 'Studio'));
});

test('a clean reporting exit zero cannot trigger a build with the reviewed outputs still present', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const opts = { project: f.project, execute: true };
  const output = f.put('Game/Binaries/Win64/old.dll');
  const io = {
    ...f.io,
    run(tool, args) {
      if (!args[0].startsWith('-Target=')) return f.io.run(tool, args);
      return { status: 0, stdout: 'Cleaning Studio binaries...\n    Deleting ' + output + '...\n' };
    },
  };
  const { confirm } = perform({ ...opts, mode: 'preview-clean' }, io);
  assert.equal(perform({ ...opts, mode: 'clean-build', confirm }, io).state, 'failed');
  assert.ok(!f.calls.some((args) => args[0] === 'Studio'));
});

function previewClean(f, file) {
  return {
    ...f.io,
    run(tool, args) {
      if (!args.includes('-DryRun')) return f.io.run(tool, args);
      f.calls.push(args);
      return { status: 0, stdout: 'Cleaning Studio binaries...\n    Deleting ' + file + '...\n' };
    },
  };
}

test('clean refuses binary-only vendor plugins before offering a confirmation token', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  f.put('Game/Plugins/Vendor/Vendor.uplugin', '{"Modules":[{"Name":"Vendor","Type":"Runtime"}]}');
  const binary = f.put('Game/Plugins/Vendor/Binaries/Win64/UnrealEditor-Vendor.dll', 'irreplaceable');
  const result = perform({ project: f.project, mode: 'preview-clean', execute: true }, previewClean(f, binary));
  assert.equal(result.state, 'failed');
  assert.equal(result.confirm, undefined);
  assert.equal(fs.readFileSync(binary, 'utf8'), 'irreplaceable');
});

test('clean preview accepts a verified source plugin and leaves its binary untouched', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  f.put('Game/Plugins/Tool/Tool.uplugin', '{"Modules":[{"Name":"ToolEditor","Type":"Editor"}]}');
  f.put('Game/Plugins/Tool/Source/ToolEditor/ToolEditor.Build.cs', 'rules');
  f.put('Game/Plugins/Tool/Source/ToolEditor/Private/ToolEditor.cpp', 'source');
  const binary = f.put('Game/Plugins/Tool/Binaries/Win64/UnrealEditor-ToolEditor.dll', 'built');
  const result = perform({ project: f.project, mode: 'preview-clean', execute: true }, previewClean(f, binary));
  assert.equal(result.state, 'success', result.problem);
  assert.ok(result.confirm);
  assert.equal(fs.readFileSync(binary, 'utf8'), 'built');
});

test('clean stops when a sibling binary appears after its last preview', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const opts = { project: f.project, mode: 'preview-clean', execute: true };
  const { platform } = perform({ project: f.project }, f.io);
  const dir = 'Game/Binaries/' + platform + '/';
  const binary = f.put(dir + 'UnrealEditor-First.dll', 'first');
  const io = previewClean(f, binary);
  const { confirm } = perform(opts, io);
  io.idle = () => {
    if (f.calls.filter((args) => args.includes('-DryRun')).length === 2) {
      f.put(dir + 'UnrealEditor-Second.dll', 'second');
    }
  };
  const result = perform({ ...opts, mode: 'clean', confirm }, io);
  assert.match(result.problem ?? '', /changed/i);
  assert.ok(!f.calls.some((args) => args[0].startsWith('-Target=') && !args.includes('-DryRun')));
});

test('clean blocks tracked files even within a generated directory', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const file = f.put('Game/Intermediate/Build/Held/keep.txt', 'tracked');
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  const git = (...args) => execFileSync('git', ['-c', 'core.fsmonitor=false', ...args], { cwd: f.base, env });
  git('init', '-q');
  git('add', '-f', '--', path.relative(f.base, file));
  const result = perform(
    { project: f.project, mode: 'preview-clean', execute: true },
    previewClean(f, path.dirname(file)),
  );
  assert.match(result.problem ?? '', /tracked/);
  assert.equal(result.confirm, undefined);
});

test('clean excludes unrequested pre-build targets and rejects engine-side program makefiles', async (t) => {
  const { argumentsFor, buildPlan } = await import('../scripts/lib/build-plan.mjs');
  const f = fixture(t);
  const plan = buildPlan({ project: f.project, mode: 'preview-clean' });
  for (const step of ['preview-clean', 'clean'])
    assert.ok(argumentsFor(plan, step).includes('-SkipPreBuildTargets'));
  const project = makeUnrealProject(path.join(f.base, 'Programs', 'Tool'), { association: '../../SDK' });
  assert.throws(() => buildPlan({ project, mode: 'clean' }), /Programs/);
});

test('generated and content-only targets remain distinct from ambiguous source targets', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const opts = { project: f.project };
  const second = f.put('Game/Source/Studio2.Target.cs', 'Type = TargetType.Editor;');
  assert.throws(() => perform(opts, f.io), /ambiguous/);
  assert.equal(perform({ ...opts, target: 'Studio2' }, f.io).target, 'Studio2');
  assert.equal(perform({ ...opts, mode: 'query', execute: true }, f.io).targets[0].Name, 'Studio');
  fs.unlinkSync(second);
  fs.unlinkSync(f.source);
  assert.equal(perform(opts, f.io).target, 'UnrealEditor');
  assert.equal(perform({ ...opts, target: 'DemoEditor' }, f.io).hybrid, true);
  f.put('Game/Intermediate/Source/DemoEditor.Target.cs', 'Type = TargetType.Editor;');
  assert.equal(perform(opts, f.io).target, 'DemoEditor');
});

test('source-free hosts cannot schedule an unsupported workspace refresh before plugin recovery', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  fs.unlinkSync(f.source);
  const opts = { project: f.project, mode: 'regenerate-build' };
  if (process.platform !== 'darwin') assert.throws(() => perform(opts, f.io), /source|hybrid/i);
  if (process.platform === 'win32' && process.arch === 'x64') {
    f.put('Game/Plugins/Example/Example.uplugin', '{"Modules":[{"Name":"ExampleEditor","Type":"Editor"}]}');
    assert.throws(() => perform({ ...opts, mode: 'reset-build', plugin: 'Example' }, f.io), /hybrid|workspace/i);
  }
  assert.equal(perform({ ...opts, target: 'DemoEditor' }, f.io).hybrid, true);
  assert.equal(f.calls.length, 0);
});

test('a leftover solution for a different project does not count as an IDE refresh', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  f.put('Game/Demo.sln', 'Project("type") = "Other", "Intermediate/ProjectFiles/Other.vcxproj", "id"');
  const io = {
    ...f.io,
    run: (tool, args) =>
      args.includes('-ProjectFiles')
        ? { status: 0, stdout: 'Generating VisualStudio project files:\nResult: Succeeded' }
        : f.io.run(tool, args),
  };
  const result = perform({ project: f.project, mode: 'regenerate-build', execute: true }, io);
  assert.equal(result.state, 'failed');
  assert.ok(!f.calls.some((args) => args[0] === 'Studio'));
});

test('workspace verification follows the nested rules file returned by UBT on generation and resume', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  fs.unlinkSync(f.source);
  const source = f.put('Game/Source/Targets/Studio.Target.cs', 'Type = TargetType.Editor;');
  const opts = { project: f.project, mode: 'regenerate-build' };
  const io = {
    ...f.io,
    run(tool, args) {
      const result = f.io.run(tool, args);
      if (args.includes('-Mode=QueryTargets')) {
        fs.writeFileSync(
          args[2].slice(8),
          JSON.stringify({ Targets: [{ Name: 'Studio', Type: 'Editor', Path: source }] }),
        );
      }
      if (args.includes('-ProjectFiles')) {
        f.put(
          'Game/Intermediate/ProjectFiles/Demo.vcxproj',
          '<None Include="../../Demo.uproject"/><None Include="../../Source/Targets/Studio.Target.cs"/>',
        );
      }
      return result;
    },
  };
  assert.equal(perform({ ...opts, execute: true }, io).state, 'success');
  assert.equal(perform({ ...opts, status: true }, io).state, 'success');
});

test('a game build requires a game receipt and executable, a changed product invalidates success', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const opts = { project: f.project, kind: 'Game' };
  const rules = f.put('Game/Source/City.Target.cs', 'Type = TargetType.Game;');
  const { platform } = perform(opts, f.io);
  const dir = 'Game/Binaries/' + platform + '/';
  const exe = '$(ProjectDir)/Binaries/' + platform + '/City';
  const receipt = {
    TargetName: 'City',
    TargetType: 'Game',
    Platform: platform,
    Configuration: 'Development',
    Project: '../../Demo.uproject',
    BuildProducts: [{ Type: 'Executable', Path: exe }],
  };
  const io = {
    ...f.io,
    run: (_, args) => {
      if (args.includes('-Mode=QueryTargets'))
        fs.writeFileSync(
          args[2].slice(8),
          JSON.stringify({ Targets: [{ Name: 'City', Type: 'Game', Path: rules }] }),
        );
      else f.put(dir + 'City.target', JSON.stringify(receipt));
      return { status: 0, stdout: 'Result: Succeeded' };
    },
  };
  assert.equal(perform({ ...opts, execute: true }, io).state, 'failed');
  f.put(dir + 'City', 'exe');
  assert.equal(perform({ ...opts, execute: true }, io).state, 'success');
  const ini = f.put('Game/Config/DefaultEngine.ini', firstLaunchSettings());
  assert.equal(perform({ ...opts, status: true }, io).state, 'stale');
  fs.unlinkSync(ini);
  f.put(dir + 'City', 'replaced');
  assert.equal(perform({ ...opts, status: true }, io).state, 'stale');
});

test('IDE-only refresh never compiles and does not accept a leftover workspace of another format', async (t) => {
  const { perform } = await runner();
  const f = fixture(t);
  const opts = { project: f.project, mode: 'regenerate', execute: true };
  assert.equal(perform(opts, f.io).state, 'success');
  f.put('Game/Demo.sln', 'changed');
  assert.equal(perform({ project: f.project, mode: 'regenerate', status: true }, f.io).state, 'stale');
  assert.equal(
    perform(opts, {
      ...f.io,
      run: (tool, args) =>
        args.includes('-ProjectFiles')
          ? { status: 0, stdout: 'Generating Xcode project files\nResult: Succeeded' }
          : f.io.run(tool, args),
    }).state,
    'failed',
  );
  assert.ok(!f.calls.some((a) => a[0] === 'Studio'));
});
