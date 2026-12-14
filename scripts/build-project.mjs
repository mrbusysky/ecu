#!/usr/bin/env node
// Preview by default. A launcher pins one plan and never reads commands from the project.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { runCli } from './lib/cli.mjs';
import { readJsonFile } from './lib/uproject.mjs';
import {
  buildPlan,
  argumentsFor,
  chooseTarget,
  fingerprint,
  generatedRules,
  hash,
  checkedPath,
} from './lib/build-plan.mjs';
import { assertIdle, runEngine } from './lib/build-host.mjs';
import {
  status,
  stateFile,
  withLock,
  workspace,
  workspaceProducts,
  writeLauncher,
  atomicWrite,
  products,
} from './lib/build-state.mjs';
import { inspectRecovery, moveRecovery, rejectTracked, verifySourcePlugin } from './lib/plugin-recovery.mjs';

const self = fileURLToPath(import.meta.url);
const options = [
  'project',
  'kind',
  'target',
  'configuration',
  'mode',
  'plugin',
  'expect',
  'operation',
  'confirm',
  'replace',
];
const flags = ['prepare', 'execute', 'status'];
function validate(args) {
  for (const [key, value] of Object.entries(args)) {
    if (flags.includes(key) ? value !== true : !options.includes(key) || typeof value !== 'string' || !value)
      throw new Error('Invalid build option --' + key);
  }
  if (flags.filter((key) => args[key]).length > 1) throw new Error('Choose only one action');
  if (args.operation && !args.status && (!args.execute || !args.expect))
    throw new Error('An operation requires --execute and --expect');
  if (args.prepare && !['build', 'regenerate', 'regenerate-build'].includes(args.mode ?? 'build'))
    throw new Error('Use an external terminal for query, cleaning and recovery');
  if (args.execute && ['clean', 'clean-build', 'reset-build'].includes(args.mode) && !args.confirm)
    throw new Error('Review the preview first and pass --confirm with its exact token');
}

function call(ctx, step, args, tool = ctx.plan.build, beforeLaunch) {
  ctx.io.idle();
  beforeLaunch?.();
  const result = ctx.io.run(tool, args);
  const output = (result.stdout ?? '') + '\n' + (result.stderr ?? '');
  ctx.record.steps.push({ step, code: result.status ?? null });
  if (result.error || result.status !== 0 || /Result:\s*(Failed|Canceled)/i.test(output)) {
    ctx.record.exitCode = result.status || 1;
    const error = output.split(/\r?\n/).find((line) => /\berror\b|Result:|failed/i.test(line));
    throw new Error(
      step + ' failed: ' + (result.error?.message || error || 'check the Unreal tool log').slice(0, 400),
    );
  }
  return output;
}

function query(ctx) {
  const { plan, dir, record } = ctx;
  const output = checkedPath(dir, randomUUID() + '.json');
  if (fs.existsSync(output)) throw new Error('Existing target report');
  const file = '-Project=' + plan.project;
  try {
    if (plan.hybrid) {
      call(ctx, 'rules', [
        plan.target,
        plan.platform,
        plan.configuration,
        file,
        '-Mode=JsonExport',
        '-OutputFile=' + output,
      ]);
      fs.unlinkSync(output);
      record.generatedRules = generatedRules(plan.root);
    }
    const log = call(ctx, 'query', [
      '-Mode=QueryTargets',
      file,
      '-Output=' + output,
      '-DontIncludeParentAssembly',
      '-IncludeAllTargets',
    ]);
    if (/Unable to construct target rules/i.test(log)) throw new Error('Target discovery incomplete');
    const { Targets } = readJsonFile(output);
    record.targets = Targets.map(({ Name, Type, Path, DefaultTarget }) => ({
      Name,
      Type,
      Path: Path && path.resolve(dir, Path),
      DefaultTarget,
    }));
    if (plan.mode !== 'query') {
      const name = chooseTarget(record.targets, plan.kind, plan.target);
      const source = record.targets.find((row) => row.Name === name && row.Type === plan.kind)?.Path;
      const rules = source && path.relative(plan.root, source);
      if (
        !rules ||
        !/^(?:Intermediate[\\/])?Source[\\/]/i.test(rules) ||
        path.basename(source).toLowerCase() !== name.toLowerCase() + '.target.cs'
      )
        throw new Error('Target ownership unverified');
      record.targetRules = source;
    }
  } finally {
    fs.rmSync(output, { force: true });
  }
}

function cleanInventory(file) {
  const stat = fs.lstatSync(file);
  if (['.git', '.hg', '.svn', '.p4config'].includes(path.basename(file)))
    throw new Error('Repository inside clean scope');
  if (stat.isSymbolicLink() || (!stat.isDirectory() && (!stat.isFile() || stat.nlink !== 1)))
    throw new Error('Unsafe clean path ' + file);
  if (!stat.isDirectory()) return [file, stat.size, stat.mtimeMs, stat.ino];
  return [
    file,
    fs
      .readdirSync(file)
      .sort()
      .map((name) => cleanInventory(path.join(file, name))),
  ];
}

// UBT rescans generated folders by name, including plugins that had no matching files at preview.
function cleanSearchScope(plan) {
  const roots = [plan.root];
  if (fingerprint(plan, roots) !== plan.inputs) throw new Error('Changed clean inputs');
  const entries = [];
  function list(dir, depth) {
    if (!fs.existsSync(dir)) return;
    const names = fs.readdirSync(dir).sort();
    entries.push([dir, names]);
    if (depth > 0) {
      for (const name of names) {
        const child = checkedPath(dir, name);
        if (fs.statSync(child).isDirectory()) list(child, depth - 1);
      }
    }
  }
  for (const root of roots) {
    list(checkedPath(root, 'Binaries', plan.platform), 0);
    // Configuration directories are under [architecture/]target. Their contents are checked in cleanInventory.
    list(checkedPath(root, 'Intermediate', 'Build', plan.platform), 2);
  }
  return hash(JSON.stringify(entries));
}

function cleanToken(plan, paths) {
  const plugins = new Set();
  for (const file of paths) {
    const relative = path.relative(plan.root, file);
    if (!path.isAbsolute(file) || !/^(?:Plugins[\\/][^\\/]+[\\/])?(?:Binaries|Intermediate)[\\/]/.test(relative))
      throw new Error('Clean includes paths outside generated outputs');
    const parts = relative.split(path.sep);
    checkedPath(plan.root, ...parts);
    if (parts[0] === 'Plugins') plugins.add(parts[1]);
    rejectTracked(path.normalize(file));
  }
  for (const plugin of plugins) verifySourcePlugin(plan.root, plugin);
  return hash(
    JSON.stringify([
      plan.project,
      plan.target,
      plan.kind,
      plan.platform,
      plan.configuration,
      plan.inputs,
      generatedRules(plan.root),
      cleanSearchScope(plan),
      paths.map(cleanInventory),
    ]),
  );
}

function clean(ctx) {
  const { plan, record, args } = ctx;
  const output = call(ctx, 'preview-clean', argumentsFor(plan, 'preview-clean'), plan.clean);
  if (!output.includes('Cleaning ' + plan.target + ' binaries...') || /^\s*Running .+\.(?:bat|sh):/im.test(output))
    throw new Error('Unknown clean scope or custom scripts. Review manually.');
  const paths = output
    .split(/\r?\n/)
    .map((line) => line.match(/^\s*Deleting (.+)\.\.\.\s*$/i)?.[1])
    .filter(Boolean)
    .sort();
  record.paths = paths;
  if (output.split(/\r?\n/).filter((line) => /^\s*Deleting /i.test(line)).length !== paths.length)
    throw new Error('Unrecognized clean output');
  record.confirm = cleanToken(plan, paths);
  if (plan.mode === 'preview-clean') return;
  if (!paths.length || record.confirm !== args.confirm)
    throw new Error('Empty or changed clean preview. Review again.');
  call(ctx, 'clean', argumentsFor(plan, 'clean'), plan.clean, () => {
    if (cleanToken(plan, paths) !== args.confirm) throw new Error('Changed clean inputs or scope');
  });
  if (paths.some((file) => fs.lstatSync(file, { throwIfNoEntry: false })))
    throw new Error('Clean incomplete. Reviewed outputs still exist.');
}

function regenerate(ctx) {
  const { plan, record } = ctx;
  const text = call(ctx, 'regenerate', argumentsFor(plan, 'regenerate'));
  if (!/Result:\s*Succeeded/i.test(text)) throw new Error('Unverified workspace generation');
  const name = path.basename(plan.project, path.extname(plan.project));
  const formats = [
    [/\bVisualStudio\b/i, [name + '.sln', name + '.slnx']],
    [/Xcode/i, [name + '.xcodeproj', name + '.xcworkspace']],
    [/VisualStudioCode|VSCode/i, [name + '.code-workspace']],
    [/Makefile/i, ['Makefile']],
    [/CMake/i, ['CMakeLists.txt']],
  ];
  const generator = text
    .split(/\r?\n/)
    .filter((line) => /Generating .*project files/i.test(line))
    .join('\n');
  const files = formats.flatMap(([pattern, names]) => (pattern.test(generator) ? names : []));
  record.workspace = files.filter((file) => fs.existsSync(checkedPath(plan.root, file)));
  if (!record.workspace.length) throw new Error('Check the primary IDE project and selected format manually');
  record.workspaceHashes = workspaceProducts(plan, record.workspace, record.targetRules);
}

function verifyInputs({ plan, record }) {
  if (fingerprint(plan) !== plan.inputs || generatedRules(plan.root) !== record.generatedRules)
    throw new Error('Build inputs changed. Recheck before resuming.');
}

function stages(ctx) {
  const { plan, record, args } = ctx;
  if (plan.query || plan.hybrid || plan.mode === 'query') query(ctx);
  if (plan.mode.includes('clean')) clean(ctx);
  if (plan.mode === 'reset-build') {
    ctx.io.idle();
    if (args.confirm !== plan.confirm) throw new Error('Recovery preview changed');
    verifyInputs(ctx);
    record.recovery = moveRecovery(plan.root, plan.plugin, plan.recovery);
    ctx.save();
  }
  if (plan.mode.startsWith('regenerate') || plan.mode === 'reset-build') regenerate(ctx);
  if (plan.mode.endsWith('build')) {
    const text = call(ctx, 'build', argumentsFor(plan, 'build'), plan.build, () => verifyInputs(ctx));
    if (!/Result:\s*Succeeded/i.test(text)) throw new Error('Build success not verified');
    record.upToDate = /Target is up to date/i.test(text);
    record.products = products(plan);
    record.pending = ['Verify fresh process and module identity', 'Run requested checks and inspect logs'];
    if (!record.products.some((p) => p.file.endsWith('.target')))
      record.pending.push('Verify plugin inclusion without a host receipt');
  }
  verifyInputs(ctx);
}

function execute(ctx) {
  const { record, save } = ctx;
  save();
  try {
    stages(ctx);
    record.state = 'success';
    record.exitCode = 0;
  } catch (error) {
    record.state = 'failed';
    record.problem = error.message;
    record.exitCode ||= 1;
  }
  record.finished = new Date().toISOString();
  save();
  return record;
}

function start(ctx, file) {
  const { args, plan, dir } = ctx;
  const prior = fs.existsSync(file) ? readJsonFile(file) : null;
  if (prior && (prior.schema !== 1 || prior.project !== plan.project))
    throw new Error('Existing result belongs to another task');
  if (
    args.operation &&
    (prior?.state !== 'prepared' ||
      prior.id !== args.operation ||
      prior.digest !== plan.digest ||
      prior.generatedRules !== plan.generatedRules)
  )
    throw new Error('Expired build handoff');
  if (prior && ['prepared', 'running'].includes(prior.state) && !args.operation && args.replace !== prior.id)
    throw new Error('Pending operation. Review --status before using --replace ' + prior.id);
  const record = {
    schema: 1,
    id: args.operation || randomUUID(),
    project: plan.project,
    mode: plan.mode,
    kind: plan.kind,
    configuration: plan.configuration,
    plugin: plan.plugin,
    platform: plan.platform,
    target: plan.target,
    engine: plan.version,
    digest: plan.digest,
    generatedRules: plan.generatedRules,
    started: new Date().toISOString(),
    state: 'running',
    steps: [],
    launcherHash: prior?.launcherHash,
  };
  const save = () => atomicWrite(file, JSON.stringify(record, null, 2) + '\n');
  if (args.prepare) {
    writeLauncher(plan, dir, self, record.id, prior, (launcher) => {
      Object.assign(record, launcher, { state: 'prepared' });
      save();
    });
    return record;
  }
  return execute({ ...ctx, record, save });
}

export function perform(args, io = { idle: assertIdle, run: runEngine }) {
  validate(args);
  const plan = buildPlan(args);
  if (args.status) {
    const file = stateFile(workspace(plan));
    const record = fs.existsSync(file) ? readJsonFile(file) : null;
    if (args.expect && args.expect !== record?.digest) return { state: 'stale' };
    return status(plan, record, args.operation);
  }
  if (args.expect && args.expect !== plan.digest) throw new Error('Inputs or engine changed since preparation');
  if (plan.mode === 'reset-build') {
    plan.recovery = inspectRecovery(plan.root, plan.plugin);
    plan.confirm = hash(JSON.stringify([plan.digest, plan.generatedRules, plan.recovery]));
  }
  if (!args.execute && !args.prepare) return plan;
  if (args.execute) io.idle();
  const dir = workspace(plan, true);
  return withLock(dir, () => start({ args, plan, dir, io }, stateFile(dir)));
}

if (process.argv[1] === self)
  runCli((args) => {
    const result = perform(args);
    if (result.exitCode) process.exitCode = result.exitCode;
    return result;
  });
