import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { findOnPath } from '../scripts/lib/which.mjs';
import { resolveEngineDir } from '../scripts/lib/engine.mjs';
import { clients, isPortable, targets } from './targets.mjs';

function findClient(name, home = os.homedir(), env = process.env) {
  const bin = findOnPath(name, { env });
  if (bin || name !== 'claude') return bin;
  const local = path.join(home, '.local/bin', process.platform === 'win32' ? 'claude.exe' : 'claude');
  return fs.statSync(local, { throwIfNoEntry: false })?.isFile() ? local : null;
}

// Detection may report a Windows launcher. Registration only uses findClient's real executables.
export function detectClient(id, home, env = process.env) {
  for (const name of clients[id].executables) {
    const exe = findClient(name, home, env);
    if (exe) return exe;
    if (process.platform !== 'win32') continue;
    for (const dir of (env.PATH ?? env.Path ?? '').split(path.delimiter)) {
      if (!path.isAbsolute(dir)) continue;
      const shim = path.join(dir, name + '.cmd');
      if (fs.statSync(shim, { throwIfNoEntry: false })?.isFile()) return shim;
    }
  }
  return null;
}

export function discoverEngines(engineDir, launcher, override) {
  const engines = new Set(engineDir ? [engineDir] : []);
  if (launcher && fs.existsSync(launcher)) {
    for (const name of fs.readdirSync(launcher)) {
      const candidate = path.join(launcher, name);
      if (/^UE_\d/.test(name) && fs.existsSync(path.join(candidate, 'Engine/Build/Build.version')))
        engines.add(candidate);
    }
  }
  const root = engineDir || (!override && [...engines].find((item) => path.basename(item) === 'UE_5.9'));
  return { root, engines: [...engines] };
}

function engineReport(paths) {
  const engine = resolveEngineDir({
    association: '5.9',
    uprojectDir: paths.home,
    env: process.env,
    platform: process.platform,
  });

  const launcher =
    process.platform === 'win32'
      ? path.join(process.env.ProgramFiles ?? 'C:/Program Files', 'Epic Games')
      : process.platform === 'darwin'
        ? '/Users/Shared/Epic Games'
        : null;
  const { engines, root } = discoverEngines(engine.engineDir, launcher, process.env.UE_ENGINE_DIR);
  return { engines, root, engine };
}

export function environment(paths) {
  const programs = Object.fromEntries(
    ['clang-format', 'clang++', 'g++', 'cl', 'npm'].map((name) => [name, findClient(name, paths.home)]),
  );
  for (const id of targets) programs[id === 'antigravity' ? 'agy' : id] = detectClient(id, paths.home);
  const { engines, root, engine } = engineReport(paths);
  const vs =
    process.env['ProgramFiles'] && path.join(process.env['ProgramFiles'], 'Microsoft Visual Studio', '2022');
  const npm = path.join(path.dirname(process.execPath), 'node_modules/npm/package.json');
  const activeNpm = /^npm\/([^ ]+)/.exec(process.env.npm_config_user_agent ?? '')?.[1];
  const bundled = fs.existsSync(npm) ? JSON.parse(fs.readFileSync(npm)).version : null;
  if (!programs.npm && bundled) programs.npm = path.join(path.dirname(npm), 'bin/npm-cli.js');
  return {
    platform: os.platform(),
    arch: os.arch(),
    node: process.versions.node,
    programs,
    npm: activeNpm ?? bundled ?? programs.npm,
    visualStudio2022: Boolean(vs && fs.existsSync(vs)),
    engine: root || engine.reason,
    engines,
    compatibility: {
      node: Number(process.versions.node.split('.')[0]) >= 22,
      npm: fs.existsSync(npm) || !!programs.npm,
    },
    clientCaches: [
      '.codex/plugins/cache/ecu-managed/ecu',
      '.claude/plugins/cache/ecu-managed/ecu',
      '.codex/plugins/cache/ecu-local/ecu',
      '.claude/plugins/cache/ecu-local/ecu',
    ].filter((rel) => fs.existsSync(path.join(paths.home, rel))),
    editorPlugins: root
      ? ['ModelContextProtocol', 'ToolsetRegistry', 'PythonScriptPlugin'].map((name) => ({
          name,
          found: ['Experimental', 'Developer', 'Editor', 'Runtime', ''].some((folder) =>
            fs.existsSync(path.join(root, 'Engine/Plugins', folder, name, name + '.uplugin')),
          ),
        }))
      : [],
    existingAntigravity: fs.existsSync(path.join(paths.agy, 'plugin.json')),
  };
}

// Client registration remains separate from the recoverable file transaction.
export function clientSteps(paths, selected, operation) {
  const steps = [];
  for (const name of selected) {
    if (isPortable(name)) continue;
    if (name === 'antigravity') {
      if (operation !== 'uninstall') steps.push(['agy', 'plugin', 'validate', paths.agy, '--strict']);
      continue;
    }
    const id = 'ecu@ecu-managed';
    const codex = name === 'codex';
    const add = [name, 'plugin', codex ? 'add' : 'install', id];
    const remove = [name, 'plugin', codex ? 'remove' : 'uninstall', id];
    if (operation === 'uninstall') {
      steps.push(remove, [name, 'plugin', 'marketplace', 'remove', 'ecu-managed']);
    } else if (operation === 'install') {
      steps.push([name, 'plugin', 'marketplace', 'add', paths.current], add);
    } else if (codex) steps.push(remove, add);
    else steps.push([name, 'plugin', 'marketplace', 'update', 'ecu-managed'], [name, 'plugin', 'update', id]);
  }
  return steps;
}

export function register(steps, run = spawnSync, find = findClient) {
  const outcomes = [];
  for (const [name, ...args] of steps) {
    const exe = find(name);
    const result = exe && run(exe, args, { windowsHide: true, encoding: 'utf8', timeout: 60000 });
    if (result?.status !== 0) {
      const reason = exe ? 'client rejected the command' : 'executable missing from PATH';
      throw new Error(
        name +
          ' ' +
          args.join(' ') +
          ' failed (' +
          reason +
          '). Verify client state before retrying. Completed ' +
          outcomes.length +
          ' commands.',
      );
    }
    outcomes.push([name, ...args]);
  }
  return outcomes;
}
