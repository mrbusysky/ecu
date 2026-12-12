/**
 * Finds out whether ECU runs inside the Unreal Editor: in the Unreal Assistant panel (or the
 * editor's Terminal plugin), the agent is a child process of UnrealEditor. Then closing the editor
 * ends the agent's own session, so ECU must never close it, and the editor gives the agent its MCP
 * tools directly, with no config file. ECU_IN_EDITOR=1 or 0 overrides the check.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const EDITOR_PROCESS = /^unrealeditor(?:-cmd)?(?:\.exe)?$/i;
const MAX_ANCESTORS = 32;
const LIST_TIMEOUT_MS = 5000;
const DEFAULT_SYSTEM_ROOT = 'C:\\Windows';
const PS_CANDIDATES = ['/bin/ps', '/usr/bin/ps'];
const WINDOWS_QUERY = 'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name | ConvertTo-Csv -NoTypeInformation';

/** The real Windows PowerShell in the system folder, never one found in the project. */
export function windowsPowerShell(env = process.env) {
  const systemRoot = env.SystemRoot || env.windir || DEFAULT_SYSTEM_ROOT;
  return path.win32.join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
}

/** Map of pid → { ppid, name } from PowerShell's CSV ("ProcessId","ParentProcessId","Name"). */
export function parseWindowsProcesses(text) {
  const processes = new Map();
  for (const line of String(text).split(/\r?\n/).slice(1)) {
    const cells = [...line.matchAll(/"([^"]*)"/g)].map((m) => m[1]);
    if (cells.length < 3) continue;
    processes.set(Number(cells[0]), { ppid: Number(cells[1]), name: cells[2] });
  }
  return processes;
}

/** Map of pid → { ppid, name } from `ps -A -o pid=,ppid=,comm=`. */
export function parsePsProcesses(text) {
  const processes = new Map();
  for (const line of String(text).split(/\r?\n/)) {
    const match = /^\s*(\d+)\s+(\d+)\s+(.+?)\s*$/.exec(line);
    if (match) processes.set(Number(match[1]), { ppid: Number(match[2]), name: path.basename(match[3]) });
  }
  return processes;
}

function run(program, args) {
  const result = spawnSync(program, args, { encoding: 'utf8', timeout: LIST_TIMEOUT_MS, cwd: os.tmpdir(), windowsHide: true });
  return result.status === 0 ? result.stdout : null;
}

/** All processes, or null when they can't be listed. Programs run by absolute path only. */
export function listProcesses({ platform = process.platform, env = process.env } = {}) {
  if (platform === 'win32') {
    const text = run(windowsPowerShell(env), ['-NoProfile', '-NonInteractive', '-Command', WINDOWS_QUERY]);
    return text === null ? null : parseWindowsProcesses(text);
  }
  const ps = PS_CANDIDATES.find((candidate) => fs.existsSync(candidate));
  const text = ps ? run(ps, ['-A', '-o', 'pid=,ppid=,comm=']) : null;
  return text === null ? null : parsePsProcesses(text);
}

/** The nearest UnrealEditor process above `pid`, or null. */
export function findEditorAncestor(processes, pid) {
  const seen = new Set();
  let current = processes.get(pid);
  for (let depth = 0; current && depth < MAX_ANCESTORS && !seen.has(current.ppid); depth += 1) {
    seen.add(current.ppid);
    const parent = processes.get(current.ppid);
    if (parent && EDITOR_PROCESS.test(parent.name)) return { pid: current.ppid, name: parent.name };
    current = parent;
  }
  return null;
}

/** { inEditor, source: 'ECU_IN_EDITOR'|'process'|'unknown', process? } */
export function detectEditorHost({ env = process.env, platform = process.platform, pid = process.pid, list = listProcesses } = {}) {
  if (env.ECU_IN_EDITOR === '1') return { inEditor: true, source: 'ECU_IN_EDITOR' };
  if (env.ECU_IN_EDITOR === '0') return { inEditor: false, source: 'ECU_IN_EDITOR' };
  let processes = null;
  try {
    processes = list({ platform, env });
  } catch {
    processes = null;
  }
  if (!processes) return { inEditor: false, source: 'unknown' };
  const editor = findEditorAncestor(processes, pid);
  return editor ? { inEditor: true, source: 'process', process: editor.name } : { inEditor: false, source: 'process' };
}
