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
const HOW_TO_FIX =
  'Set UE_ENGINE_DIR to the engine folder (the one that contains Engine/), e.g. $env:UE_ENGINE_DIR = "C:\\Program Files\\Epic Games\\UE_5.9".';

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

function checked(found, isEngineDir) {
  if (isEngineDir(found.engineDir)) return found;
  return {
    engineDir: null,
    reason: `${found.engineDir} (from ${found.source}) is not an engine folder: Engine/Build/Build.version is missing. ${HOW_TO_FIX}`,
  };
}

function fromRegistry(regQuery, key, valueName, source) {
  const value = parseRegQueryValue(regQuery(key, valueName), valueName);
  return value ? { engineDir: value, source } : null;
}

function lookUpVersion(association, platform, regQuery) {
  if (platform === 'win32') {
    const key = `${LAUNCHER_KEY}\\${association}`;
    return fromRegistry(regQuery, key, 'InstalledDirectory', 'launcher registry');
  }
  if (platform === 'darwin') {
    return { engineDir: `${MAC_LAUNCHER_ROOT}/UE_${association}`, source: 'default macOS launcher folder' };
  }
  return null;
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
}) {
  if (env.UE_ENGINE_DIR) return checked({ engineDir: env.UE_ENGINE_DIR, source: 'UE_ENGINE_DIR' }, isEngineDir);

  const kind = classifyAssociation(association);
  let found = null;
  if (kind === 'path') found = { engineDir: path.resolve(uprojectDir, association), source: 'EngineAssociation path' };
  if (kind === 'version') found = lookUpVersion(association, platform, regQuery);
  if (kind === 'guid' && platform === 'win32') {
    found = fromRegistry(regQuery, SOURCE_BUILDS_KEY, association, 'source-build registry');
  }
  if (found) return checked(found, isEngineDir);

  const why =
    kind === 'empty'
      ? 'The .uproject has no EngineAssociation.'
      : `Could not find the engine for EngineAssociation "${association}".`;
  return { engineDir: null, reason: `${why} ${HOW_TO_FIX}` };
}

/** Paths of Build, RunUAT, UnrealEditor-Cmd and UnrealEditor inside an engine folder. */
export function engineTools(engineDir, platform) {
  const batch = (rel) => path.join(engineDir, 'Engine/Build/BatchFiles', rel);
  if (platform === 'win32') {
    return {
      build: batch('Build.bat'),
      runUat: batch('RunUAT.bat'),
      editorCmd: path.join(engineDir, 'Engine/Binaries/Win64/UnrealEditor-Cmd.exe'),
      editor: path.join(engineDir, 'Engine/Binaries/Win64/UnrealEditor.exe'),
    };
  }
  if (platform === 'darwin') {
    const macEditor = path.join(engineDir, 'Engine/Binaries/Mac/UnrealEditor.app/Contents/MacOS/UnrealEditor');
    return { build: batch('Mac/Build.sh'), runUat: batch('RunUAT.sh'), editorCmd: macEditor, editor: macEditor };
  }
  return {
    build: batch('Linux/Build.sh'),
    runUat: batch('RunUAT.sh'),
    editorCmd: path.join(engineDir, 'Engine/Binaries/Linux/UnrealEditor-Cmd'),
    editor: path.join(engineDir, 'Engine/Binaries/Linux/UnrealEditor'),
  };
}
