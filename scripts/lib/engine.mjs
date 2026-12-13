/** Finds the Unreal Engine install for a project and the tools inside it. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { windowsRegExe } from './which.mjs';

const GUID = /^\{[0-9A-Fa-f-]{36}\}$/;
const VERSION = /^\d+\.\d+$/;
const LAUNCHER_KEY = 'HKLM\\SOFTWARE\\EpicGames\\Unreal Engine';
const SOURCE_BUILDS_KEY = 'HKCU\\Software\\Epic Games\\Unreal Engine\\Builds';
const MAC_LAUNCHER_ROOT = '/Users/Shared/Epic Games';
const REG_TIMEOUT_MS = 5000;
const HOW_TO_FIX_START = 'Set UE_ENGINE_DIR to the engine folder (the one that contains Engine/), for example';
const HOW_TO_FIX_EXAMPLES = Object.freeze({
  win32: '$env:UE_ENGINE_DIR = "C:\\Program Files\\Epic Games\\UE_5.9" in PowerShell, or set UE_ENGINE_DIR=C:\\Program Files\\Epic Games\\UE_5.9 in Command Prompt.',
  darwin: 'export UE_ENGINE_DIR="/Users/Shared/Epic Games/UE_5.9" in Terminal.',
  linux: 'export UE_ENGINE_DIR="$HOME/UnrealEngine" in your shell, using the folder where the engine was unpacked or built.',
});

/** How to point ECU at the engine, in the shell syntax of `platform`. */
export function howToSetEngineDir(platform) {
  return `${HOW_TO_FIX_START} ${HOW_TO_FIX_EXAMPLES[platform] ?? HOW_TO_FIX_EXAMPLES.linux}`;
}

/** Where the engine records source builds (EngineAssociation GUIDs) on macOS and Linux. */
export function installIniPath(platform, homeDir = os.homedir()) {
  return platform === 'darwin'
    ? path.join(homeDir, 'Library', 'Application Support', 'Epic', 'UnrealEngine', 'Install.ini')
    : path.join(homeDir, '.config', 'Epic', 'UnrealEngine', 'Install.ini');
}

/** The folder for `guid` in the [Installations] section of an Install.ini, or null. */
export function parseInstallIni(text, guid) {
  let inSection = false;
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const section = /^\s*\[(.+)\]\s*$/.exec(line);
    if (section) {
      inSection = section[1].trim().toLowerCase() === 'installations';
      continue;
    }
    const pair = /^\s*([^=;#]+?)\s*=\s*(.+?)\s*$/.exec(line);
    if (inSection && pair && pair[1].toLowerCase() === guid.toLowerCase()) return pair[2];
  }
  return null;
}

function readTextOrNull(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

/** Pulls one value out of `reg query` output, or null. */
export function parseRegQueryValue(output, valueName) {
  if (typeof output !== 'string') return null;
  for (const line of output.split(/\r?\n/)) {
    const match = line.match(/^\s+(.+?)\s+REG_(?:EXPAND_)?SZ\s+(.+?)\s*$/);
    if (match && match[1].toLowerCase() === String(valueName).toLowerCase()) return match[2];
  }
  return null;
}

/** EngineAssociation is a launcher version ("5.9"), a source-build GUID, a path, or empty. */
export function classifyAssociation(association) {
  if (!association) return 'empty';
  if (GUID.test(association)) return 'guid';
  if (VERSION.test(association)) return 'version';
  return 'path';
}

/**
 * Runs the system reg.exe (absolute path, temp folder as cwd, so a reg.exe planted in a project
 * can't run). Null when the key or value is missing or reg can't run.
 */
export function windowsRegQuery(key, valueName, { env = process.env } = {}) {
  const result = spawnSync(windowsRegExe(env), ['query', key, '/v', valueName], {
    encoding: 'utf8',
    windowsHide: true,
    timeout: REG_TIMEOUT_MS,
    cwd: os.tmpdir(),
  });
  return !result.error && result.status === 0 ? result.stdout : null;
}

/** True when `dir` holds an engine: Engine/Build/Build.version exists. */
export function looksLikeEngineDir(dir) {
  return fs.existsSync(path.join(dir, 'Engine', 'Build', 'Build.version'));
}

function checked(found, isEngineDir, platform, version, readBuild) {
  if (isEngineDir(found.engineDir)) {
    if (!version) return found;
    const build = readBuild(found.engineDir);
    if (build && build.MajorVersion + '.' + build.MinorVersion === version) return found;
    return {
      engineDir: null,
      reason: found.engineDir + ' has invalid or mismatched Build.version. Expected UE ' + version + '. ' + howToSetEngineDir(platform),
    };
  }
  return {
    engineDir: null,
    reason: `${found.engineDir} (from ${found.source}) is not an engine folder: Engine/Build/Build.version is missing. ${howToSetEngineDir(platform)}`,
  };
}

function lookUpSourceBuild(association, platform, regQuery, readInstallIni) {
  if (platform === 'win32') return fromRegistry(regQuery, SOURCE_BUILDS_KEY, association, 'source-build registry');
  const engineDir = parseInstallIni(readInstallIni(installIniPath(platform)), association);
  return engineDir ? { engineDir, source: 'source-build Install.ini' } : null;
}

function fromRegistry(regQuery, key, valueName, source) {
  const value = parseRegQueryValue(regQuery(key, valueName), valueName);
  return value ? { engineDir: value, source } : null;
}

export function launcherDirectory(platform, env) {
  if (platform === 'darwin') return MAC_LAUNCHER_ROOT;
  if (platform === 'win32' && env.ProgramFiles && path.isAbsolute(env.ProgramFiles)) {
    return path.join(env.ProgramFiles, 'Epic Games');
  }
  return null;
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return null;
  }
}

// Stop as soon as a validated candidate wins. Never infer a version from the newest install.
function* launcherCandidates(version, platform, env, regQuery) {
  const name = 'UE_' + version;
  if (platform === 'win32') {
    const registered = fromRegistry(regQuery, LAUNCHER_KEY + '\\' + version, 'InstalledDirectory', 'launcher registry');
    if (registered && path.win32.isAbsolute(registered.engineDir)) yield registered;
    if (env.ProgramData && path.isAbsolute(env.ProgramData)) {
      const file = path.join(env.ProgramData, 'Epic', 'UnrealEngineLauncher', 'LauncherInstalled.dat');
      const entries = readJson(file)?.InstallationList;
      for (const item of Array.isArray(entries) ? entries : []) {
        const dir = item?.InstallLocation;
        if (item?.AppName === name && typeof dir === 'string' && path.isAbsolute(dir)) {
          yield { engineDir: dir, source: 'LauncherInstalled.dat' };
        }
      }
    }
  }
  const base = launcherDirectory(platform, env);
  if (base) {
    const source = platform === 'darwin' ? 'default macOS launcher folder' : 'default Windows launcher folder';
    yield { engineDir: platform === 'darwin' ? path.posix.join(base, name) : path.join(base, name), source };
  }
}

/**
 * Resolves the engine folder. Order: UE_ENGINE_DIR, then the project's EngineAssociation.
 * Returns { engineDir, source } or { engineDir: null, reason }.
 */
export function resolveEngineDir({
  association,
  uprojectDir,
  env,
  platform,
  regQuery = windowsRegQuery,
  isEngineDir = looksLikeEngineDir,
  readInstallIni = readTextOrNull,
  readBuild = (dir) => readJson(path.join(dir, 'Engine/Build/Build.version')),
}) {
  const kind = classifyAssociation(association);
  const version = kind === 'version' ? association : null;
  if (env.UE_ENGINE_DIR) {
    return checked({ engineDir: env.UE_ENGINE_DIR, source: 'UE_ENGINE_DIR' }, isEngineDir, platform, version, readBuild);
  }
  if (version) {
    let firstFailure;
    for (const candidate of launcherCandidates(version, platform, env, regQuery)) {
      const result = checked(candidate, isEngineDir, platform, version, readBuild);
      if (result.engineDir) return result;
      firstFailure ??= result;
    }
    if (firstFailure) return firstFailure;
  }
  let found = null;
  if (kind === 'path') found = { engineDir: path.resolve(uprojectDir, association), source: 'EngineAssociation path' };
  if (kind === 'guid') found = lookUpSourceBuild(association, platform, regQuery, readInstallIni);
  if (found) return checked(found, isEngineDir, platform);

  const why =
    kind === 'empty'
      ? 'The .uproject has no EngineAssociation.'
      : `Could not find the engine for EngineAssociation "${association}".`;
  return { engineDir: null, reason: `${why} ${howToSetEngineDir(platform)}` };
}

/**
 * 'installed' when the engine is an installed build (from the Epic Games Launcher, or made with
 * BuildGraph): Engine/Build/InstalledBuild.txt exists. 'source' otherwise. Launcher builds can't
 * build Server or Client targets, so dedicated servers need a source build.
 */
export function engineBuildKind(engineDir) {
  if (!engineDir) return null;
  return fs.existsSync(path.join(engineDir, 'Engine', 'Build', 'InstalledBuild.txt')) ? 'installed' : 'source';
}

/** Paths of Build, RunUAT, UnrealEditor-Cmd and UnrealEditor inside an engine folder. */
export function engineTools(engineDir, platform) {
  // Paths use the target platform's separators, whatever system this runs on.
  const p = platform === 'win32' ? path.win32 : path.posix;
  const batch = (rel) => p.join(engineDir, 'Engine/Build/BatchFiles', rel);
  if (platform === 'win32') {
    return {
      build: batch('Build.bat'),
      runUat: batch('RunUAT.bat'),
      editorCmd: p.join(engineDir, 'Engine/Binaries/Win64/UnrealEditor-Cmd.exe'),
      editor: p.join(engineDir, 'Engine/Binaries/Win64/UnrealEditor.exe'),
    };
  }
  if (platform === 'darwin') {
    const macEditor = p.join(engineDir, 'Engine/Binaries/Mac/UnrealEditor.app/Contents/MacOS/UnrealEditor');
    return { build: batch('Mac/Build.sh'), runUat: batch('RunUAT.sh'), editorCmd: macEditor, editor: macEditor };
  }
  return {
    build: batch('Linux/Build.sh'),
    runUat: batch('RunUAT.sh'),
    editorCmd: p.join(engineDir, 'Engine/Binaries/Linux/UnrealEditor-Cmd'),
    editor: p.join(engineDir, 'Engine/Binaries/Linux/UnrealEditor'),
  };
}
