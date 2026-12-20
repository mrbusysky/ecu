import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { snapshot } from '../cli/files.mjs';
import { makeTempDir, removeDir } from './helpers.mjs';

const script = fileURLToPath(new URL('../scripts/ue-api.mjs', import.meta.url));

function fixture(t) {
  const dir = fs.realpathSync(makeTempDir());
  t.after(() => removeDir(dir));
  const write = (name, body) => {
    const file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, body);
    return file;
  };
  const project = write('Demo/Demo.uproject', '{"EngineAssociation":"5.9"}');
  write('UE/Engine/Build/Build.version', '{"MajorVersion":5,"MinorVersion":9}');
  const source = path.join(dir, 'UE/Engine/Source');
  fs.mkdirSync(source, { recursive: true });
  write('Demo/Source/Game/Game.Build.cs', '');
  write('Demo/Source/Game/Public/Tools/Probe.h', [
    '// void ReadValue(int Ghost);',
    'class FProbe;',
    'class GAME_API FProbe final : public FBase',
    '{',
    'public:',
    '  UE_DEPRECATED(5.9, "Use Fetch(Value, Mode) instead.")',
    '  virtual bool ReadValue(',
    '      const FString& Value, int Mode = 0) const;',
    '  void ReadValue(float Value);',
    '  void Run() { ReadValue(1); }',
    '  const char* Label = "void ReadValue(int Fake);";',
    '};',
    'struct FOther { void ReadValue(); };',
  ].join('\r\n'));
  const call = (...args) => spawnSync(process.execPath, [script, ...args], {
    cwd: path.dirname(project), encoding: 'utf8',
    env: { ...process.env, UE_ENGINE_DIR: path.join(dir, 'UE') },
  });
  const lookup = (...args) => {
    const result = call(...args);
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };
  return { dir, project, write, call, lookup, source };
}

test('public definition identifies the real include and module, excluding forward declarations and private copies', t => {
  const { write, lookup } = fixture(t);
  for (const file of ['Private/Hidden.h', 'Public/Noise.generated.h', 'Public/ThirdParty/Old.h']) {
    write('Demo/Source/Game/' + file, 'class FProbe {};');
  }
  const result = lookup('--symbol', 'FProbe');
  assert.equal(result.status, 'unique');
  const [hit] = result.matches;
  assert.equal(hit.include, 'Tools/Probe.h');
  assert.equal(hit.module, 'Game');
  assert.equal(hit.line, 3);
  assert.equal(hit.signature, 'class GAME_API FProbe final : public FBase');
  assert.equal(path.basename(hit.buildFile), 'Game.Build.cs');
  assert.equal(path.basename(hit.file), 'Probe.h');
});

test('qualified overloads keep signatures and only the associated deprecation, ignoring calls and strings', t => {
  const { lookup } = fixture(t);
  const result = lookup('--symbol', 'FProbe::ReadValue');
  assert.equal(result.status, 'ambiguous');
  assert.deepEqual(result.matches.map(hit => hit.line), [7, 9]);
  const [old, current] = result.matches;
  assert.match(old.signature, /^virtual bool ReadValue\(\s*const FString& Value, int Mode = 0\) const;$/);
  assert.deepEqual(old.deprecated, { version: '5.9', message: 'Use Fetch(Value, Mode) instead.' });
  assert.equal(current.deprecated, null);
  assert.equal(lookup('--symbol', 'ReadValue').matches.length, 3);
  assert.equal(lookup('--symbol', 'FOther::ReadValue').status, 'unique');
  assert.equal(lookup('--symbol', 'FProbe::Read').status, 'not-found');
});

test('project, plugin, engine and engine plugin roots retain conflicting candidates and legacy Classes includes', t => {
  const { dir, write, project, lookup } = fixture(t);
  write('UE/Engine/Source/Runtime/Core/Core.Build.cs', '');
  write('UE/Engine/Source/Runtime/Core/Classes/Foo/Old.h', 'struct UE_DEPRECATED(5.8, "Use FNew") FProbe {};');
  for (const root of ['Demo', 'UE/Engine']) {
    const plugin = root + '/Plugins/Extra/Example';
    write(plugin + '/Example.uplugin', '{}');
    write(plugin + '/Source/Lib/Lib.Build.cs', '');
    write(plugin + '/Source/Lib/Public/Example.hpp', 'struct LIB_API FProbe {};');
  }
  const result = lookup('--path', project, '--symbol', 'FProbe');
  assert.equal(result.status, 'ambiguous');
  assert.deepEqual(result.matches.map(hit => hit.module).sort(), ['Core', 'Game', 'Lib', 'Lib']);
  const legacy = result.matches.find(hit => hit.module === 'Core');
  assert.equal(legacy.include, 'Foo/Old.h');
  assert.equal(legacy.deprecated.message, 'Use FNew');
  assert.equal(lookup('--path', path.join(dir, 'UE'), '--symbol', 'FProbe').matches.length, 2);
  assert.equal(lookup('--path', 'Plugins/Extra/Example', '--symbol', 'FProbe').matches.length, 1);
});

test('a module-scoped query searches names case-insensitively and returns the defining namespace', t => {
  const { write, lookup } = fixture(t);
  write('Demo/Source/Game/Public/Query.h', [
    'namespace UE::Tools {',
    '  GAME_API int32 ResolveHandle(int32 Index);',
    '  inline bool CanResolveHandle() { return ResolveHandle(1) != 0; }',
    '}',
  ].join('\n'));
  const result = lookup('--path', 'Source/Game', '--query', 'resolvehandle');
  assert.deepEqual(result.matches.map(hit => hit.symbol), ['UE::Tools::ResolveHandle', 'UE::Tools::CanResolveHandle']);
  assert.equal(lookup('--symbol', 'UE::Tools::ResolveHandle').status, 'unique');
  assert.equal(lookup('--query', 'Absent').status, 'not-found');
});

test('invalid flags and invalid targets fail without a wider search', t => {
  const { call } = fixture(t);
  for (const args of [[], ['--symbol'], ['--symbol', '.*'], ['--symbol', 'A', '--query', 'B'],
    ['--query', 'a', '--query', 'b'], ['--query', 'X', '--path'], ['--symbol', 'X', '--path', 'missing']]) {
    const result = call(...args);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /--symbol|--query|--path|missing/i);
    assert.equal(result.stdout, '');
  }
});

test('exported constructors and references do not cause false type matches', t => {
  const { write, lookup } = fixture(t);
  write('Demo/Source/Game/Public/Data.h', [
    'struct FData {',
    '  GAME_API FData(int Count);',
    '  explicit FData(float Value);',
    '  static class FOther* GetOwner();',
    '};',
    'inline class FData* GetData() { return nullptr; }',
    'inline FData::FData(float Value) {}',
  ].join('\n'));
  assert.deepEqual(lookup('--symbol', 'FData').matches.map(hit => hit.line), [1]);
  assert.deepEqual(lookup('--query', 'fdata').matches.map(hit => hit.symbol), ['FData']);
  assert.equal(lookup('--symbol', 'FData::GetOwner').status, 'unique');
});

test('one shared header can have several Build.cs owners without aborting unrelated lookups', t => {
  const { write, lookup } = fixture(t);
  write('UE/Engine/Source/Runtime/Adapters/Adapter1.Build.cs', '');
  write('UE/Engine/Source/Runtime/Adapters/Adapter2.Build.cs', '');
  write('UE/Engine/Source/Runtime/Adapters/Public/Adapter.h', 'class FAdapter {};');
  const result = lookup('--symbol', 'FAdapter');
  assert.equal(result.status, 'ambiguous');
  assert.deepEqual(result.matches.map(hit => hit.module).sort(), ['Adapter1', 'Adapter2']);
  assert.equal(lookup('--symbol', 'FProbe').status, 'unique');
});

test('mismatched engine version leaves project results incomplete', t => {
  const { write, lookup } = fixture(t);
  write('UE/Engine/Build/Build.version', '{"MajorVersion":5,"MinorVersion":8}');
  const result = lookup('--symbol', 'FProbe');
  assert.equal(result.status, 'incomplete');
  assert.match(result.warnings[0], /mismatched/);
  assert.equal(result.matches[0].module, 'Game');
});

test('broad queries indicate truncation instead of claiming all results', t => {
  const { write, lookup } = fixture(t);
  write('Demo/Source/Game/Public/Many.h',
    Array.from({ length: 60 }, (_, i) => 'struct FMany' + i + ' {};').join('\n'));
  const result = lookup('--query', 'Many');
  assert.equal(result.status, 'truncated');
  assert.equal(result.matches.length, 50);
});

test('public config headers and pragma-wrapped types are searchable without trusting commented macros', t => {
  const { write, lookup } = fixture(t);
  write('Demo/Source/Game/Public/Config/Settings.h', [
    'PRAGMA_DISABLE_DEPRECATION_WARNINGS',
    'UCLASS(BlueprintType)',
    'class GAME_API USettings : public UObject {',
    '  GENERATED_BODY()',
    '  UFUNCTION(BlueprintCallable, meta=(DisplayName="Open"))',
    '  void Open(/* UE_DEPRECATED(5.4, "fake") */ int Count);',
    '};',
    'PRAGMA_ENABLE_DEPRECATION_WARNINGS',
  ].join('\n'));
  const result = lookup('--symbol', 'USettings::Open');
  assert.equal(result.status, 'unique');
  assert.equal(result.matches[0].include, 'Config/Settings.h');
  assert.equal(result.matches[0].line, 6);
  assert.equal(result.matches[0].deprecated, null);
});

test('a Build.version alone does not establish engine header coverage', t => {
  const { source, lookup } = fixture(t);
  fs.rmdirSync(source);
  const result = lookup('--symbol', 'FProbe');
  assert.equal(result.status, 'incomplete');
  assert.equal(result.matches[0].module, 'Game');
  assert.match(result.warnings.join(' '), /Source/);
});

test('an Unreal-style using alias is reported separately from its forward-declared template', t => {
  const { write, lookup } = fixture(t);
  write('Demo/Source/Game/Public/Math/Types.h', [
    'namespace Game::Math { template<typename T> struct TPoint; }',
    'using FPoint = Game::Math::TPoint<double>;',
  ].join('\n'));
  const result = lookup('--symbol', 'FPoint');
  assert.equal(result.status, 'unique');
  assert.equal(result.matches[0].kind, 'alias');
  assert.equal(result.matches[0].signature, 'using FPoint = Game::Math::TPoint<double>;');
  assert.equal(lookup('--symbol', 'Game::Math::TPoint').status, 'not-found');
});

test('plugin discovery stays in the plugin Source even when a sample project is bundled', t => {
  const { dir, write, lookup } = fixture(t);
  const plugin = 'Demo/Plugins/Tools/Scanner';
  write(plugin + '/Scanner.uplugin', '{}');
  for (const folder of ['Source/Scanner', 'Samples/Example/Source/Scanner']) {
    write(plugin + '/' + folder + '/Scanner.Build.cs', '');
    write(plugin + '/' + folder + '/Public/Scan.h', 'struct FScan {};');
  }
  const hit = lookup('--symbol', 'FScan');
  assert.equal(hit.status, 'unique');
  assert.equal(hit.matches[0].file, path.join(dir, plugin, 'Source/Scanner/Public/Scan.h'));
});

test('only the declaration counts when a method also has an out-of-class inline definition', t => {
  const { write, lookup } = fixture(t);
  write('Demo/Source/Game/Public/State.h', [
    'struct FState { bool Ready() const; };',
    'inline bool FState::Ready() const { return true; }',
  ].join('\n'));
  const result = lookup('--symbol', 'FState::Ready');
  assert.equal(result.status, 'unique');
  assert.equal(result.matches[0].signature, 'bool Ready() const;');
});

test('template parameters survive lookup of a reflected class method', t => {
  const { write, lookup } = fixture(t);
  write('Demo/Source/Game/Public/Factory.h', [
    'UCLASS() class UFactory : public UObject {',
    '  GENERATED_BODY()',
    'public:',
    '  template<class T>',
    '  T* Make() const { return nullptr; }',
    '};',
  ].join('\n'));
  const [hit] = lookup('--symbol', 'UFactory::Make').matches;
  assert.equal(hit.line, 4);
  assert.match(hit.signature, /^template<class T>\s+T\* Make\(\) const$/);
});

test('UE_DEPRECATED supports the all marker and keeps the replacement', t => {
  const { write, lookup } = fixture(t);
  write('Demo/Source/Game/Public/Old.h', 'UE_DEPRECATED(all, "Call Visit()") void Traverse();');
  const [hit] = lookup('--symbol', 'Traverse').matches;
  assert.deepEqual(hit.deprecated, { version: 'all', message: 'Call Visit()' });
});

test('deprecated using declarations remain aliases even with a delegate signature', t => {
  const { write, lookup } = fixture(t);
  write('Demo/Source/Game/Public/Alias.h',
    'using FEvent UE_DEPRECATED(5.5, "Use FSignal") = TDelegate<void(float)>;');
  const [hit] = lookup('--symbol', 'FEvent').matches;
  assert.equal(hit?.kind, 'alias');
  assert.deepEqual(hit.deprecated, { version: '5.5', message: 'Use FSignal' });
});

test('the Unreal portable bundle can execute its own API resolver outside the checkout', t => {
  const { dir, write } = fixture(t);
  const { files } = snapshot(path.dirname(path.dirname(script)), ['unreal']);
  const prefix = 'Skills/ECU/ecu-unreal-standards/scripts/';
  for (const [name, bytes] of Object.entries(files)) {
    if (name.startsWith(prefix)) write(name, Buffer.from(bytes, 'base64'));
  }
  const result = spawnSync(process.execPath, [path.join(dir, prefix, 'ue-api.mjs'),
    '--path', 'Demo/Source/Game', '--symbol', 'FProbe'], { cwd: dir, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).matches[0].include, 'Tools/Probe.h');
});
