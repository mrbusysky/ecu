import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';

function program(command, directories, extensions, windows) {
  for (const dir of directories) {
    for (const ext of extensions) {
      const file = path.join(dir, command + ext);
      try {
        if (!windows) fs.accessSync(file, fs.constants.X_OK);
        if (fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return file;
      } catch {
        // Inaccessible PATH entry.
      }
    }
  }
  return null;
}

// Match UE 5.9's AIAssistantExternalAgent search without running a client.
export function acpLaunchers(env = process.env, platform = process.platform) {
  const windows = platform === 'win32';
  const dirs = (env.PATH ?? env.Path ?? '').split(windows ? ';' : ':').filter((dir) => path.isAbsolute(dir));
  const extensions = windows
    ? (env.PATHEXT || '.COM;.EXE;.BAT;.CMD')
        .toLowerCase()
        .split(';')
        .filter((s) => /^\.[a-z0-9]+$/.test(s))
    : [''];
  const locate = (name) => program(name, dirs, extensions, windows);
  if (windows && env.APPDATA && path.isAbsolute(env.APPDATA) && locate('node'))
    dirs.push(path.join(env.APPDATA, 'npm'));
  const entry = (command, args = []) => ({ command, args, path: locate(command) });
  return { claude: entry('claude-agent-acp'), codex: entry('codex-acp'), antigravity: entry('agy', ['acp']) };
}

// Node cannot directly spawn Windows batch shims. Resolve the known npm entry point without a shell.
function invocation(launcher) {
  const { command, path: file, args } = launcher;
  if (process.platform !== 'win32' || /\.(exe|com)$/i.test(file)) return [file, args];
  if (!/\.cmd$/i.test(file) || !['claude-agent-acp', 'codex-acp'].includes(command)) return null;
  const dir = path.join(path.dirname(file), 'node_modules', '@agentclientprotocol', command);
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    const bin = pkg.bin?.[command];
    if (pkg.name !== '@agentclientprotocol/' + command || bin !== 'dist/index.js') return null;
    const script = path.join(dir, bin);
    return fs.statSync(script).isFile() ? [process.execPath, [script]] : null;
  } catch {
    return null;
  }
}

const request = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: { protocolVersion: 1, clientCapabilities: {}, clientInfo: { name: 'ecu-doctor', version: '1' } },
};

export async function probeAcp(launcher, timeoutMs = 10000) {
  if (!launcher.path) return 'missing';
  const cmd = invocation(launcher);
  if (!cmd) return 'unsupported launcher';
  return new Promise((resolve) => {
    const child = spawn(cmd[0], cmd[1], {
      cwd: os.tmpdir(),
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore'],
    });
    const timer = setTimeout(() => finish('timeout'), timeoutMs);
    let done = false;
    function finish(status) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      child.stdin.end();
      if (child.exitCode === null && child.pid) child.kill();
      resolve(status);
    }
    child.on('error', () => finish('failed'));
    child.stdin.on('error', () => finish('failed'));
    child.on('close', () => finish('failed'));
    let pending = '';
    child.stdout.setEncoding('utf8').on('data', (part) => {
      pending += part;
      if (pending.length > 256 * 1024) return finish('failed');
      const lines = pending.split('\n');
      pending = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const reply = JSON.parse(line);
          if (reply.id !== request.id || reply.jsonrpc !== '2.0') continue;
          if (reply.error || !Number.isInteger(reply.result?.protocolVersion)) return finish('failed');
          return finish(
            reply.result.protocolVersion === request.params.protocolVersion ? 'ready' : 'incompatible',
          );
        } catch {
          return finish('failed');
        }
      }
    });
    child.stdin.write(JSON.stringify(request) + '\n');
  });
}
