import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { windowsPowerShell } from './editor-host.mjs';

// Query the whole host independently of the current agent's process ancestry.
// Never include command lines (which can contain secrets) in the handoff.
function processes() {
  const windows = process.platform === 'win32';
  const exe = windows ? windowsPowerShell() : ['/bin/ps', '/usr/bin/ps'].find((file) => fs.existsSync(file));
  if (!exe) return null;
  const script = [
    "$ErrorActionPreference='Stop'",
    'Get-CimInstance Win32_Process | ForEach-Object {',
    "if ($_.Name -eq 'dotnet.exe') { if (!$_.CommandLine) {throw 'Unknown dotnet process'}; $_.CommandLine }",
    'else { $_.Name } }',
  ].join('\n');
  const args = windows
    ? ['-NoProfile', '-NonInteractive', '-Command', script]
    : ['-Aww', '-o', 'pid=', '-o', 'comm=', '-o', 'args='];
  const result = spawnSync(exe, args, {
    encoding: 'utf8',
    cwd: os.tmpdir(),
    windowsHide: true,
    timeout: 10000,
    maxBuffer: 8 * 1024 * 1024,
  });
  if (result.status !== 0) return null;
  return windows ? result.stdout : processNames(result.stdout);
}

export function processNames(table) {
  return table
    .trim()
    .split(/\r?\n/)
    .map((row) => {
      const match = /^\s*(\d+)\s+(\S+)\s+(.*)$/.exec(row);
      if (!match) throw new Error('Cannot identify running processes');
      const [, pid, exe, args] = match;
      if (Number(pid) === process.pid) return '';
      if (/(?:^|\/)dotnet$/i.test(exe) || /\/dotnet\s+.*(?:UnrealBuildTool|AutomationTool)\.dll/i.test(row))
        return args;
      // macOS comm may include a full path with spaces. Linux truncates comm at 15 bytes.
      const mac = row.match(
        /(?:^|\/)(UnrealEditor(?:-Cmd)?|LiveCodingConsole|AutomationTool|UnrealBuildTool)(?:-[\w-]+)?(?:\s+|$)/,
      );
      return mac?.[1] ?? path.posix.basename(exe);
    })
    .join('\n');
}

export function assertIdle(list = processes()) {
  if (process.env.ECU_IN_EDITOR === '1' || !list?.trim())
    throw new Error('Cannot verify editor shutdown. Use an external terminal.');
  if (
    /(?:^|[\\/"\s])(?:UnrealEditor(?:-Cmd)?|UnrealBuildTool|AutomationTool|LiveCodingConso(?:le)?|RunUAT)(?:[.\s"-]|$)/im.test(
      list,
    )
  ) {
    throw new Error('Unreal editor or build process detected. Save, close or wait before running.');
  }
}

export function safeBatchValue(value) {
  if (/[%!"&|<>^\r\n\0]/.test(value)) throw new Error('Unsupported Windows batch path or argument');
  return '"' + value + '"';
}

export function engineSpawn(tool, args, platform = process.platform) {
  if (platform !== 'win32') {
    if (!path.posix.isAbsolute(tool)) throw new Error('An absolute engine path is required');
    return { command: tool, args, options: {} };
  }
  if (!path.win32.isAbsolute(tool) || !/\\(?:Build|RunUAT|Clean)\.bat$/i.test(tool))
    throw new Error('Expected a resolved Unreal batch file');
  const command = path.win32.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'cmd.exe');
  const line = [tool, ...args].map(safeBatchValue).join(' ');
  return {
    command,
    args: ['/d', '/v:off', '/s', '/c', '"' + line + '"'],
    options: { windowsVerbatimArguments: true },
  };
}

export function runEngine(tool, args) {
  const plan = engineSpawn(tool, args);
  return spawnSync(plan.command, plan.args, {
    ...plan.options,
    cwd: path.dirname(tool),
    encoding: 'utf8',
    windowsHide: true,
    timeout: 45 * 60 * 1000,
    maxBuffer: 32 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}
