import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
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
      else if (args.includes('-ProjectFiles')) put('Game/Demo.sln', 'Demo');
      else if (!args.some((a) => a.startsWith('-Target=')))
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
