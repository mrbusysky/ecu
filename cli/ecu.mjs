#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { atomic, json, layout, readJson, skillLocation, snapshot, sourceVersion } from './files.mjs';
import { activate, inspect, load, lock, recover } from './storage.mjs';
import { download, lookup, notice, settings } from './registry.mjs';
import { clientSteps, diagnostics, environment, register } from './clients.mjs';
import { skillRoutes } from './skill-routes.mjs';
import { compare, version } from './version.mjs';
import { clientMenu, isPortable, selectTargets, targets } from './targets.mjs';
import { isBundle, nativeTargets } from './native.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const commands = {
  setup: 'target register checks channel native',
  install: 'target register version native unreal',
  migrate: 'target register from',
  update: 'version register channel unreal',
  rollback: 'register unreal',
  repair: 'replace-modified register unreal',
  uninstall: 'register unreal',
  config: 'checks channel skip remind-days',
  versions: 'channel refresh',
  check: 'channel refresh',
  doctor: 'probe-acp probe-mcp unreal target skill',
  status: 'unreal',
  'list-installed': 'unreal',
  help: '',
};
const help = `ECU · Engine Control Unit
  setup                         Guided setup, or use --target
  install --target LIST         Comma-separated client IDs
  install --unreal --project FOLDER    UE project skills in Skills/ECU
  migrate --from FOLDER --target LIST
  update | rollback | repair [--replace-modified] | uninstall
  status | list-installed | versions | check [--refresh]
  doctor [--probe-acp] [--probe-mcp --project FOLDER]
  doctor --target ID [--project FOLDER] [--skill NAME]    Compare local skill routes for one client
  doctor --unreal --project FOLDER [--skill NAME]         Compare project skills or one skill route
  config [--checks on|off] [--channel stable|beta] [--skip VERSION|none] [--remind-days N]

${clientMenu()}
Global options     --dry-run  --offline  --json  --project FOLDER
Unreal skills      Repeat --unreal --project FOLDER for status, update, repair, rollback or uninstall
Project opt-in     install or setup --target LIST --native (executable hooks or local plugin bundles)
Native clients     ${nativeTargets.join(', ')}
Install or update  --version X.Y.Z
Client changes     --register also runs the displayed client commands
Use a dry run before changing clients. Offline mode never invokes client registration.`;

function checkingRoutes(options) {
  return options.command === 'doctor' && (options.target || options.skill);
}

function validateScope(options) {
  if (checkingRoutes(options)) {
    if (!options.target && !options.unreal) throw new Error('Use --skill with --target ID or --unreal');
    if (options.target && !targets.includes(options.target)) throw new Error('Choose one client ID from ecu help');
    if (options.probeAcp || options.probeMcp) throw new Error('Skill route checks cannot run active probes');
  }
  if (options.unreal && (!options.project || options.target || options.native || options.register))
    throw new Error('Use --unreal with --project FOLDER and without --target, --native or --register');
  if ((options.probeAcp || options.probeMcp) && (options.offline || options.dryRun))
    throw new Error('Active probes are unavailable offline or during a dry run');
  if (options.probeMcp && !options.project) throw new Error('Use --probe-mcp with --project FOLDER');
}

function parse(argv) {
  const [command = 'help', ...rest] = argv;
  if (command === '--help') return { command: 'help' };
  if (!Object.hasOwn(commands, command)) throw new Error('Unknown command. Run ecu help.');
  const options = { command, offline: process.env.ECU_OFFLINE === '1' };
  const allowed = new Set([
    '--json',
    '--offline',
    '--dry-run',
    '--project',
    ...commands[command].split(' ').map((v) => '--' + v),
  ]);
  while (rest.length) {
    const flag = rest.shift();
    if (!allowed.delete(flag) || flag === '--') throw new Error('Invalid or duplicate option ' + flag);
    const key = flag.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    if (
      [
        'json',
        'dryRun',
        'offline',
        'register',
        'replaceModified',
        'refresh',
        'native',
        'unreal',
        'probeAcp',
        'probeMcp',
      ].includes(key)
    )
      options[key] = true;
    else {
      if (!rest[0] || rest[0].startsWith('--')) throw new Error('Missing value for ' + flag);
      options[key] = rest.shift();
    }
  }
  validateScope(options);
  if (options.register && options.offline) throw new Error('Registration requires a separate online client step');
  if (options.version) version(options.version);
  if (options.target && command !== 'doctor') options.target = selectTargets(options.target, options.project);
  if (options.native && (!options.project || !options.target?.every((id) => nativeTargets.includes(id))))
    throw new Error('Use --native with --project and explicit supported --target IDs. See ecu help.');
  return options;
}
async function guided(paths, options) {
  if (!process.stdin.isTTY || options.json) throw new Error('Non-interactive setup requires --target');
  const ui = createInterface({ input: process.stdin, output: process.stdout });
  try {
    process.stdout.write(json(environment(paths)));
    process.stdout.write(clientMenu(paths.project) + '\nSetup replaces the client list in this scope.\n');
    options.target = selectTargets(await ui.question('Client IDs, comma-separated > '), paths.project);
    options.channel = (await ui.question('Channel [stable] or beta > ')) || 'stable';
    options.checks = (await ui.question('Update checks on or off [off] > ')) || 'off';
    if (!options.offline && !options.target.every(isPortable))
      options.register = (await ui.question('Run client registration commands? [y/N] > ')) === 'y';
    settings(paths, options);
    const preview = await mutate(paths, { ...options, dryRun: true }, root);
    process.stdout.write(
      json({ ...preview, changes: preview.changes.length, examples: preview.changes.slice(0, 5) }),
    );
    if (!options.dryRun && (await ui.question('Apply this plan? [y/N] > ')) !== 'y') options.dryRun = true;
  } finally {
    ui.close();
  }
}

function selectedTargets(options, installed) {
  const cmd = options.command;
  let selected = options.target ?? installed?.targets;
  if (cmd === 'install' && installed && selected)
    selected = targets.filter((t) => selected.includes(t) || installed.targets.includes(t));
  if (!selected) throw new Error('Use --target for the first install');
  if (cmd === 'migrate' && (!options.from || !options.target))
    throw new Error('Specify --from with an existing ECU folder and --target');
  return selected;
}

async function requestedVersion(paths, options, local) {
  const cmd = options.command;
  if (cmd === 'update' && !options.offline && !options.version) {
    const info = await lookup(paths, { ...options, refresh: true });
    if (info.stale || info.warning || !info.latest) throw new Error(info.warning ?? 'Cannot confirm release');
    return info.latest;
  }
  return options.version ?? local;
}

function nativeSelection(options, installed, selected) {
  const previous = ['update', 'install'].includes(options.command) ? (installed?.native ?? []) : [];
  const requested = options.native ? options.target : [];
  return selected.filter((id) => requested.includes(id) || previous.includes(id));
}

async function candidate(paths, options, prior, source) {
  const installed = prior.data;
  const cmd = options.command;
  if (cmd === 'rollback') {
    const previous = load(paths, prior.state.previous);
    if (!previous) throw new Error('No previous installation');
    return previous;
  }
  if (['update', 'repair', 'uninstall'].includes(cmd) && !installed) throw new Error('No managed installation');
  if (cmd === 'repair') return installed;
  if (cmd === 'uninstall') return null;
  const selected = paths.unreal ? ['unreal'] : selectedTargets(options, installed);
  const native = nativeSelection(options, installed, selected);
  const folder = options.from ? path.resolve(options.from) : source;
  const local = sourceVersion(folder);
  const requested = await requestedVersion(paths, options, local);
  if (installed && compare(requested, installed.version) < 0 && !options.version) {
    throw new Error('Downgrade requires --version or rollback');
  }
  if (local === requested) {
    const data = snapshot(folder, selected, native);
    if (options.from) data.source = 'migration';
    return data;
  }
  if (options.offline) throw new Error('Offline mode requires the selected version of the CLI');
  return download(requested, selected, undefined, native);
}

function configure(paths, options) {
  const result = settings(paths, options);
  if (!options.dryRun && ['checks', 'channel', 'skip', 'remindDays'].some((k) => options[k] !== undefined)) {
    lock(paths, () => atomic(paths.config, json(result)));
  }
  return result;
}

function registrationPlan(paths, prior, next, outcome, skillsOnly) {
  if (paths.unreal) return [];
  if (skillsOnly) {
    // Adding a skill can also upgrade the shared installation. Show refresh steps for affected caches.
    const changed = new Set(outcome.changes.map((key) => key.split('/')[0]));
    const affected = outcome.targets.filter(
      (id) => !isPortable(id) && changed.has(id === 'antigravity' ? 'agy' : 'current'),
    );
    return clientSteps(paths, affected, 'update');
  }
  const selected = next?.targets ?? prior.data.targets;
  const previous = prior.data?.targets ?? [];
  return [
    ...clientSteps(
      paths,
      previous.filter((t) => !selected.includes(t)),
      'uninstall',
    ),
    ...clientSteps(
      paths,
      selected.filter((t) => !previous.includes(t)),
      'install',
    ),
    ...clientSteps(
      paths,
      selected.filter((t) => previous.includes(t)),
      next ? 'update' : 'uninstall',
    ),
  ];
}

function skillRoots(paths, selected, native = []) {
  if (paths.unreal) return { unreal: paths.unreal };
  return Object.fromEntries(
    selected
      .filter(isPortable)
      .map((id) => [id, skillLocation(paths, id, [], native.includes(id) && isBundle(id))]),
  );
}

async function mutate(paths, options, source) {
  if (fs.existsSync(paths.journal)) {
    if (options.dryRun) throw new Error('Pending recovery. Run repair before preview.');
    lock(paths, () => recover(paths));
  }
  const prior = inspect(paths);
  const next = await candidate(paths, options, prior, source);
  // Adding skills must never trigger a plugin reinstall, even with --register.
  const skillsOnly = options.command === 'install' && options.target?.every(isPortable);
  const apply = () => {
    if (readJson(paths.state)?.transaction !== prior.state.transaction || fs.existsSync(paths.journal)) {
      throw new Error('Installation changed during planning. Retry.');
    }
    const outcome = activate(paths, prior, next, {
      dryRun: !!options.dryRun,
      migrate: options.command === 'migrate',
      replace: options.replaceModified,
    });
    const steps = registrationPlan(paths, prior, next, outcome, skillsOnly);
    const result = { ...outcome, clientCommands: steps, registered: false, native: next?.native ?? [] };
    if (paths.unreal || outcome.targets.some(isPortable))
      result.skillRoots = skillRoots(paths, outcome.targets, result.native);
    if (options.dryRun) return result;
    if (options.command === 'setup') atomic(paths.config, json(settings(paths, options)));
    if (!skillsOnly && options.register && steps.length) {
      try {
        register(steps);
        result.registered = true;
      } catch (e) {
        result.error = 'Local files applied. ' + e.message;
      }
    }
    return result;
  };
  return options.dryRun ? apply() : lock(paths, apply);
}

async function status(paths, options, config, reference) {
  const cmd = options.command;
  const { data, problems, state, unrealSkills } = inspect(paths, reference);
  const { targets = [], native = [] } = data ?? {};
  const interrupted = fs.existsSync(paths.journal);
  if (interrupted) problems.push({ issue: 'interrupted operation', action: 'repair' });
  const report = {
    installed: data?.version ?? null,
    targets,
    source: data?.source ?? null,
    managedFiles: Object.keys(state.checksums ?? {}).length,
    previous: load(paths, state.previous)?.version ?? null,
    problems,
    root: paths.project ?? paths.current,
    antigravity: paths.project ? undefined : paths.agy,
    native,
    skillRoots: skillRoots(paths, targets, native),
  };
  if (cmd === 'doctor') report.environment = await diagnostics(paths, options, data?.version);
  if (unrealSkills) return { ...report, unrealSkills };
  if (data && cmd !== 'list-installed' && config.checks === 'on') {
    const info = await lookup(paths, options);
    report.update = notice(info, data.version, config);
    report.warning = info.warning;
  }
  return report;
}
export async function execute(argv, { home = os.homedir(), source = root } = {}) {
  const options = parse(argv);
  const cmd = options.command;
  if (cmd === 'help') return { help };
  if (cmd === 'doctor' && options.project?.toLowerCase().endsWith('.uproject')) {
    if (!fs.statSync(options.project).isFile()) throw new Error('Expected a .uproject file');
    options.uproject = path.resolve(options.project);
    options.project = path.dirname(options.uproject);
  }
  if (checkingRoutes(options)) return skillRoutes(home, source, options);
  const paths = layout(home, options.project, options.unreal);
  const config = settings(paths, options);
  if (cmd === 'config') return configure(paths, options);
  if (['check', 'versions'].includes(cmd)) {
    const info = await lookup(paths, options);
    const installed = inspect(paths).data?.version ?? null;
    return { ...info, installed, update: notice(info, installed, config) };
  }
  if (['doctor', 'status', 'list-installed'].includes(cmd)) {
    const reference = paths.unreal && cmd === 'doctor' ? snapshot(source, ['unreal']) : undefined;
    return status(paths, options, config, reference);
  }
  if (cmd === 'setup' && !options.target) await guided(paths, options);
  return mutate(paths, options, source);
}

function render(result) {
  if (result.help) return result.help + '\n';
  if (!result.changes) return json(result);
  const lines = [
    (result.dryRun ? 'Preview' : 'Applied') + ' · ' + result.changes.length + ' file changes',
    result.skillRoots?.unreal
      ? 'Scope · Unreal project skills'
      : 'Clients · ' + (result.targets.join(', ') || 'none'),
    'Version · ' + (result.version ?? 'removed'),
  ];
  if (result.dryRun) lines.push(...result.changes);
  if (result.native?.length) lines.push('Native · ' + result.native.join(', '));
  for (const id of result.native?.filter(isBundle) ?? [])
    lines.push('Load ' + id + ' plugin from ' + path.dirname(result.skillRoots[id]));
  for (const [id, dir] of Object.entries(result.skillRoots ?? {})) lines.push(id + ' skills · ' + dir);
  for (const name of result.preserved) lines.push('Preserved ' + name);
  if (result.error) lines.push(result.error);
  if (!result.registered && result.clientCommands.length) {
    lines.push(
      'Client commands to review',
      ...result.clientCommands.map((args) =>
        args.map((arg) => (/\s/.test(arg) ? JSON.stringify(arg.replaceAll('\\', '/')) : arg)).join(' '),
      ),
    );
  }
  return lines.join('\n') + '\n';
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const machine = argv.includes('--json');
  try {
    const result = await execute(argv);
    process.stdout.write(machine ? json(result) : render(result));
    if (result.error || (argv[0] === 'doctor' && result.problems.length)) process.exitCode = 1;
  } catch (e) {
    if (machine) process.stdout.write(json({ error: e.message }));
    else process.stderr.write(e.message + '\n');
    process.exitCode = 1;
  }
}
