import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeTempDir, removeDir } from './helpers.mjs';
import {
  parseRegQueryValue,
  classifyAssociation,
  resolveEngineDir,
  engineTools,
  parseInstallIni,
  installIniPath,
  howToSetEngineDir,
  windowsRegQuery,
  engineBuildKind,
} from '../scripts/lib/engine.mjs';

const LAUNCHER_OUTPUT = [
  '',
  'HKEY_LOCAL_MACHINE\\SOFTWARE\\EpicGames\\Unreal Engine\\5.9',
  '    InstalledDirectory    REG_SZ    C:\\Program Files\\Epic Games\\UE_5.9',
  '',
].join('\r\n');

test('reads a value out of reg query output', () => {
  assert.equal(
    parseRegQueryValue(LAUNCHER_OUTPUT, 'InstalledDirectory'),
    'C:\\Program Files\\Epic Games\\UE_5.9',
  );
});

test('returns null when reg query output lacks the value', () => {
  assert.equal(parseRegQueryValue('ERROR: not found', 'InstalledDirectory'), null);
  assert.equal(parseRegQueryValue(undefined, 'InstalledDirectory'), null);
});

test('classifies EngineAssociation values', () => {
  assert.equal(classifyAssociation('5.9'), 'version');
  assert.equal(classifyAssociation('{3F2504E0-4F89-11D3-9A0C-0305E82C3301}'), 'guid');
  assert.equal(classifyAssociation(''), 'empty');
  assert.equal(classifyAssociation(undefined), 'empty');
  assert.equal(classifyAssociation('../UnrealEngine'), 'path');
  assert.equal(classifyAssociation('D:/Engines/UE_5.9'), 'path');
});

test('an explicit UE_ENGINE_DIR wins over everything else', () => {
  const result = resolveEngineDir({
    readBuild: () => ({ MajorVersion: 5, MinorVersion: 9 }),
    association: '5.9',
    uprojectDir: '/p',
    env: { UE_ENGINE_DIR: '/custom/UE' },
    platform: 'win32',
    regQuery: () => {
      throw new Error('should not be called');
    },
    isEngineDir: () => true,
  });
  assert.deepEqual(result, { engineDir: '/custom/UE', source: 'UE_ENGINE_DIR' });
});

test('a launcher version is looked up in HKLM on Windows', () => {
  const calls = [];
  const result = resolveEngineDir({
    readBuild: () => ({ MajorVersion: 5, MinorVersion: 9 }),
    association: '5.9',
    uprojectDir: 'C:/p',
    env: {},
    platform: 'win32',
    regQuery: (key, value) => {
      calls.push([key, value]);
      return LAUNCHER_OUTPUT;
    },
    isEngineDir: () => true,
  });
  assert.equal(result.engineDir, 'C:\\Program Files\\Epic Games\\UE_5.9');
  assert.equal(result.source, 'launcher registry');
  assert.match(calls[0][0], /HKLM\\SOFTWARE\\EpicGames\\Unreal Engine\\5\.9/);
});

test('a source-build GUID is looked up in HKCU on Windows', () => {
  const guid = '{3F2504E0-4F89-11D3-9A0C-0305E82C3301}';
  const output = `    ${guid}    REG_SZ    D:/src/UnrealEngine\r\n`;
  const result = resolveEngineDir({
    association: guid,
    uprojectDir: 'C:/p',
    env: {},
    platform: 'win32',
    regQuery: (key, value) => {
      assert.match(key, /HKCU\\Software\\Epic Games\\Unreal Engine\\Builds/);
      assert.equal(value, guid);
      return output;
    },
    isEngineDir: () => true,
  });
  assert.equal(result.engineDir, 'D:/src/UnrealEngine');
});

test('a path association resolves against the project folder', () => {
  const result = resolveEngineDir({
    association: '../UnrealEngine',
    uprojectDir: '/work/Game',
    env: {},
    platform: 'linux',
    regQuery: () => null,
    isEngineDir: () => true,
  });
  assert.equal(result.engineDir, path.resolve('/work/Game', '../UnrealEngine'));
});

test('a launcher version on macOS uses the default Epic Games folder', () => {
  const result = resolveEngineDir({
    readBuild: () => ({ MajorVersion: 5, MinorVersion: 9 }),
    association: '5.9',
    uprojectDir: '/p',
    env: {},
    platform: 'darwin',
    regQuery: () => null,
    isEngineDir: () => true,
  });
  assert.equal(result.engineDir, '/Users/Shared/Epic Games/UE_5.9');
});

test('explains why the engine could not be found', () => {
  const missing = resolveEngineDir({
    association: '5.9',
    uprojectDir: '/p',
    env: {},
    platform: 'win32',
    regQuery: () => null,
  });
  assert.equal(missing.engineDir, null);
  assert.match(missing.reason, /UE_ENGINE_DIR/);

  const empty = resolveEngineDir({ association: '', uprojectDir: '/p', env: {}, platform: 'linux' });
  assert.equal(empty.engineDir, null);
  assert.match(empty.reason, /EngineAssociation/);

  const linuxVersion = resolveEngineDir({ association: '5.9', uprojectDir: '/p', env: {}, platform: 'linux' });
  assert.equal(linuxVersion.engineDir, null);
});

test('lists the build, UAT and editor-cmd paths per platform, with that platform\'s separators', () => {
  const win = engineTools('C:/UE_5.9', 'win32');
  assert.equal(win.build, path.win32.join('C:/UE_5.9', 'Engine/Build/BatchFiles/Build.bat'));
  assert.equal(win.runUat, path.win32.join('C:/UE_5.9', 'Engine/Build/BatchFiles/RunUAT.bat'));
  assert.equal(win.editorCmd, path.win32.join('C:/UE_5.9', 'Engine/Binaries/Win64/UnrealEditor-Cmd.exe'));
  assert.equal(win.editor, path.win32.join('C:/UE_5.9', 'Engine/Binaries/Win64/UnrealEditor.exe'));

  const linux = engineTools('/ue', 'linux');
  assert.equal(linux.build, path.posix.join('/ue', 'Engine/Build/BatchFiles/Linux/Build.sh'));
  assert.equal(linux.runUat, path.posix.join('/ue', 'Engine/Build/BatchFiles/RunUAT.sh'));
  assert.equal(linux.editorCmd, path.posix.join('/ue', 'Engine/Binaries/Linux/UnrealEditor-Cmd'));
  assert.equal(linux.editor, path.posix.join('/ue', 'Engine/Binaries/Linux/UnrealEditor'));

  const mac = engineTools('/ue', 'darwin');
  assert.equal(mac.build, path.posix.join('/ue', 'Engine/Build/BatchFiles/Mac/Build.sh'));
  assert.match(mac.editorCmd, /UnrealEditor\.app\/Contents\/MacOS\/UnrealEditor$/);
  assert.equal(mac.editor, mac.editorCmd);
});

test('matches registry value names regardless of case, including REG_EXPAND_SZ', () => {
  const output = '    {abcdef00-0000-0000-0000-000000000000}    REG_EXPAND_SZ    D:/UE\r\n';
  assert.equal(parseRegQueryValue(output, '{ABCDEF00-0000-0000-0000-000000000000}'), 'D:/UE');
});

test('rejects a folder that is not an engine and says why', () => {
  const result = resolveEngineDir({
    association: '5.9',
    uprojectDir: '/p',
    env: { UE_ENGINE_DIR: '/not/an/engine' },
    platform: 'linux',
    isEngineDir: () => false,
  });
  assert.equal(result.engineDir, null);
  assert.match(result.reason, /\/not\/an\/engine/);
  assert.match(result.reason, /Build\.version/);
});

test('the default engine check looks for Engine/Build/Build.version', (t) => {
  const engine = makeTempDir('ue-');
  t.after(() => removeDir(engine));
  const missing = resolveEngineDir({ association: '', uprojectDir: '/p', env: { UE_ENGINE_DIR: engine }, platform: 'linux' });
  assert.equal(missing.engineDir, null);
  fs.mkdirSync(path.join(engine, 'Engine', 'Build'), { recursive: true });
  fs.writeFileSync(path.join(engine, 'Engine', 'Build', 'Build.version'), '{}');
  const found = resolveEngineDir({ association: '', uprojectDir: '/p', env: { UE_ENGINE_DIR: engine }, platform: 'linux' });
  assert.equal(found.engineDir, engine);
});

test('the registry query never throws and returns null off Windows or on failure', () => {
  assert.equal(windowsRegQuery('HKLM\\SOFTWARE\\Nope', 'X', { env: { SystemRoot: '/no/such/root' } }), null);
});

test('source builds on macOS and Linux are found in Install.ini', () => {
  const ini = '[Installations]\r\n{11111111-2222-3333-4444-555555555555}=/home/me/UnrealEngine\r\n[Other]\r\nx=y\r\n';
  const guid = '{11111111-2222-3333-4444-555555555555}';
  assert.equal(parseInstallIni(ini, guid), '/home/me/UnrealEngine');
  assert.equal(parseInstallIni(ini, guid.toLowerCase()), '/home/me/UnrealEngine');
  assert.equal(parseInstallIni('[Other]\n' + guid + '=/x', guid), null);
  assert.equal(installIniPath('linux', '/home/me'), path.join('/home/me', '.config', 'Epic', 'UnrealEngine', 'Install.ini'));
  assert.equal(installIniPath('darwin', '/Users/me'), path.join('/Users/me', 'Library', 'Application Support', 'Epic', 'UnrealEngine', 'Install.ini'));
  const found = resolveEngineDir({ association: guid, uprojectDir: '/p', env: {}, platform: 'linux', readInstallIni: () => ini, isEngineDir: () => true });
  assert.deepEqual(found, { engineDir: '/home/me/UnrealEngine', source: 'source-build Install.ini' });
  const missing = resolveEngineDir({ association: guid, uprojectDir: '/p', env: {}, platform: 'darwin', readInstallIni: () => null, isEngineDir: () => true });
  assert.equal(missing.engineDir, null);
});

test('the fix for a missing engine uses the shell syntax of each system', () => {
  assert.match(howToSetEngineDir('win32'), /\$env:UE_ENGINE_DIR = .* in PowerShell, or set UE_ENGINE_DIR=.* in Command Prompt/);
  assert.match(howToSetEngineDir('darwin'), /export UE_ENGINE_DIR="\/Users\/Shared\/Epic Games\/UE_5\.9"/);
  assert.match(howToSetEngineDir('linux'), /export UE_ENGINE_DIR=/);
  const linux = resolveEngineDir({ association: '5.9', uprojectDir: '/p', env: {}, platform: 'linux' });
  assert.match(linux.reason, /export UE_ENGINE_DIR/);
});

test('tells an installed engine build from a source build', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  fs.mkdirSync(path.join(root, 'Engine', 'Build'), { recursive: true });
  assert.equal(engineBuildKind(root), 'source');
  fs.writeFileSync(path.join(root, 'Engine', 'Build', 'InstalledBuild.txt'), '');
  assert.equal(engineBuildKind(root), 'installed');
  assert.equal(engineBuildKind(null), null);
});
