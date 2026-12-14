import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { checkedPath, hash, fileHash } from './build-plan.mjs';
import { applicable } from './plugin-package-verify.mjs';
import { safeBatchValue } from './build-host.mjs';
import { readJsonFile } from './uproject.mjs';

export function workspace(plan, write = false) {
  const folder = checkedPath(plan.root, 'Saved', 'ECU');
  if (write) fs.mkdirSync(folder, { recursive: true });
  return folder;
}

export function atomicWrite(file, data, mode = 0o600) {
  const tmp = file + '.' + randomUUID() + '.tmp';
  fs.writeFileSync(tmp, data, { flag: 'wx', mode });
  try {
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

export function stateFile(dir) {
  return checkedPath(dir, 'BuildResult.json');
}

export function withLock(dir, fn) {
  const lock = checkedPath(dir, 'Build.lock');
  fs.writeFileSync(lock, String(process.pid), { flag: 'wx' });
  try {
    return fn();
  } finally {
    fs.unlinkSync(lock);
  }
}

function shell(value) {
  if (/[\r\n\0]/.test(value)) throw new Error('Invalid launcher argument');
  return "'" + value.replaceAll("'", "'\\''") + "'";
}

export function launcherText(platform, argv) {
  if (platform !== 'Win64') return '#!/bin/sh\n# ECU build handoff v1\nexec ' + argv.map(shell).join(' ') + '\n';
  if (argv.some((value) => /[^\x20-\x7e]/.test(value)))
    throw new Error('Use the terminal runner for non-ASCII paths on Windows');
  return [
    '@echo off',
    'rem ECU build handoff v1',
    'setlocal DisableDelayedExpansion',
    argv.map(safeBatchValue).join(' '),
    'set "result=%ERRORLEVEL%"',
    'echo ECU returned %result%',
    'pause',
    'exit /b %result%',
    '',
  ].join('\r\n');
}

export function writeLauncher(plan, dir, runner, id, previous, persist) {
  const ext = { Win64: 'bat', Linux: 'sh', Mac: 'command' }[plan.platform];
  const file = checkedPath(dir, 'ECUBuild.' + ext);
  const args = [
    process.execPath,
    runner,
    '--project',
    plan.project,
    '--target',
    plan.target,
    '--kind',
    plan.kind,
    '--configuration',
    plan.configuration,
    '--mode',
    plan.mode,
    '--execute',
    '--expect',
    plan.digest,
    '--operation',
    id,
  ];
  if (plan.plugin) args.push('--plugin', plan.plugin);
  const body = launcherText(plan.platform, args);
  const prior = fs.existsSync(file) ? fs.readFileSync(file) : null;
  if (prior) {
    if (previous?.launcherHash !== hash(prior))
      throw new Error('Existing launcher is not the prior ECU handoff. Preserve it and use the terminal.');
    atomicWrite(file, body, 0o700);
  } else fs.writeFileSync(file, body, { flag: 'wx', mode: 0o700 });
  const owner = fs.lstatSync(file);
  const launcherHash = hash(body);
  try {
    persist({ launcher: file, launcherHash });
  } catch (error) {
    // Restore only this attempt's launcher. Never roll back a concurrent edit or replacement.
    const now = fs.lstatSync(file, { throwIfNoEntry: false });
    if (
      !now?.isFile() ||
      now.nlink !== 1 ||
      now.dev !== owner.dev ||
      now.ino !== owner.ino ||
      fileHash(file) !== launcherHash
    )
      throw new Error('Build result not saved. Launcher changed during preparation. Inspect ' + file, {
        cause: error,
      });
    if (prior) atomicWrite(file, prior, 0o700);
    else fs.unlinkSync(file);
    throw error;
  }
}

function receipt(plan) {
  const dir = checkedPath(plan.root, 'Binaries', plan.platform);
  const base =
    plan.configuration === 'Development'
      ? plan.target
      : plan.target + '-' + plan.platform + '-' + plan.configuration;
  const file = checkedPath(dir, base + '.target');
  if (!fs.existsSync(file)) {
    if (plan.target !== 'UnrealEditor') throw new Error('Missing target receipt');
    return [];
  }
  const data = readJsonFile(file);
  if (
    data.TargetName !== plan.target ||
    data.Platform !== plan.platform ||
    data.Configuration !== plan.configuration ||
    data.TargetType !== plan.kind ||
    path.resolve(dir, data.Project) !== plan.project
  )
    throw new Error('Unexpected target receipt');
  if (plan.plugin && !data.BuildPlugins?.includes(plan.plugin))
    throw new Error('Plugin missing from target receipt');
  const binaries = [];
  let executable = false;
  for (const product of data.BuildProducts ?? []) {
    if (!['DynamicLibrary', 'Executable'].includes(product.Type) || !product.Path.startsWith('$(ProjectDir)/'))
      continue;
    const parts = product.Path.slice('$(ProjectDir)/'.length).split('/');
    if (parts.some((p) => !p || p === '.' || p === '..' || /[\\:]/.test(p)))
      throw new Error('Invalid product path');
    binaries.push(checkedPath(plan.root, ...parts));
    if (product.Type === 'Executable') executable = true;
  }
  if (plan.kind === 'Game' && !executable) throw new Error('Missing game binary evidence');
  return [file, ...binaries];
}

function pluginProducts(plan, files) {
  const root = checkedPath(plan.root, 'Plugins', plan.plugin);
  const descriptor = readJsonFile(checkedPath(root, plan.plugin + '.uplugin'));
  const dir = checkedPath(root, 'Binaries', plan.platform);
  const name =
    plan.configuration === 'Development'
      ? 'UnrealEditor'
      : 'UnrealEditor-' + plan.platform + '-' + plan.configuration;
  const file = checkedPath(dir, name + '.modules');
  const manifest = readJsonFile(file);
  if (files.length && manifest.BuildId !== readJsonFile(files[0]).Version?.BuildId)
    throw new Error('Plugin build identity mismatch');
  const dlls = [];
  for (const module of descriptor.Modules ?? []) {
    if (
      !applicable(module, {
        name: plan.target,
        kind: plan.kind,
        platform: plan.platform,
        configuration: plan.configuration,
      })
    )
      continue;
    const { Name } = module;
    const binary = Object.hasOwn(manifest.Modules, Name) ? manifest.Modules[Name] : null;
    if (!binary) throw new Error('Missing plugin module ' + Name);
    if (path.basename(binary) !== binary || !/\.(dll|so|dylib)$/i.test(binary))
      throw new Error('Invalid module binary');
    const product = checkedPath(dir, binary);
    if (files.length && !files.includes(product)) throw new Error('Module absent from target receipt');
    dlls.push(product);
  }
  if (!dlls.length) throw new Error('No plugin modules in editor manifest');
  return [file, ...dlls];
}

export function products(plan) {
  const files = receipt(plan);
  if (plan.plugin && plan.kind === 'Editor') files.push(...pluginProducts(plan, files));
  if (!files.length) throw new Error('Missing build receipt or module evidence. Verify outputs manually.');
  return [...new Set(files)].map((file) => ({ file: path.relative(plan.root, file), sha256: fileHash(file) }));
}

function visualStudioProject(plan, solution, rules) {
  const project = path.basename(plan.project);
  const vcx = path.parse(project).name + '.vcxproj';
  const link = 'Intermediate/ProjectFiles/' + vcx;
  const content = fs.readFileSync(solution, 'utf8').replaceAll('\\', '/');
  if (!content.includes('"' + link + '"')) throw new Error('Solution is missing the host project');
  const file = checkedPath(plan.root, 'Intermediate', 'ProjectFiles', vcx);
  const source = fs.readFileSync(file, 'utf8').replaceAll('\\', '/');
  const includes = new Set(
    [...source.matchAll(/\bInclude="([^"]+)"/g)].map((match) => path.resolve(path.dirname(file), match[1])),
  );
  if (
    !includes.has(plan.project) ||
    !includes.has(rules) ||
    !/^(?:Intermediate[\\/])?Source[\\/]/i.test(path.relative(plan.root, rules)) ||
    path.basename(rules).toLowerCase() !== plan.target.toLowerCase() + '.target.cs' ||
    !fs.existsSync(rules)
  )
    throw new Error('Visual Studio project is missing the selected host or target rules');
  return fileHash(file);
}

export function workspaceProducts(plan, names, rules) {
  if (!Array.isArray(names) || !names.length) throw new Error('Missing IDE workspace');
  return names.map((name) => {
    if (!name || path.basename(name) !== name || name === '.' || name === '..')
      throw new Error('Invalid workspace name');
    const file = checkedPath(plan.root, name);
    const primary = name.endsWith('.xcodeproj')
      ? checkedPath(file, 'project.pbxproj')
      : name.endsWith('.xcworkspace')
        ? checkedPath(file, 'contents.xcworkspacedata')
        : file;
    if (!fs.statSync(primary).isFile() || !fs.statSync(primary).size) throw new Error('Empty IDE workspace');
    if (/\.slnx?$/i.test(name)) return hash(fileHash(primary) + visualStudioProject(plan, primary, rules));
    return fileHash(primary);
  });
}

function complete(plan, record) {
  const steps = [];
  if (plan.query || plan.hybrid || plan.mode === 'query') steps.push('query');
  if (plan.mode.includes('clean')) steps.push('preview-clean');
  if (plan.mode.startsWith('clean')) steps.push('clean');
  if (plan.mode.startsWith('regenerate') || plan.mode === 'reset-build') steps.push('regenerate');
  if (plan.mode.endsWith('build')) steps.push('build');
  if (!Array.isArray(record.steps) || record.steps.some((row) => row?.code !== 0)) return false;
  const actual = record.steps.slice(record.steps[0]?.step === 'rules' ? 1 : 0);
  return (
    record.exitCode === 0 &&
    record.finished &&
    Array.isArray(actual) &&
    actual.length === steps.length &&
    steps.every((step, i) => actual[i]?.step === step && actual[i].code === 0)
  );
}

function matchesBuild(plan, record) {
  if (!record) return false;
  const prior = record.state === 'success' && plan.priorDigests?.includes(record.digest);
  if (!prior && record.digest !== plan.digest) return false;
  return ['generatedRules', 'project', 'kind', 'platform', 'configuration', 'mode', 'target', 'plugin'].every(
    (key) => record[key] === plan[key],
  );
}

export function status(plan, record, operation) {
  if (!matchesBuild(plan, record) || record.schema !== 1 || !record.id || (operation && operation !== record.id))
    return { state: 'stale' };
  if (record.state === 'running') return { ...record, state: 'incomplete' };
  if (record.state === 'success' && !complete(plan, record)) return { state: 'stale' };
  if (record.state === 'success') {
    try {
      if (plan.mode.startsWith('regenerate') || plan.mode === 'reset-build') {
        const evidence = workspaceProducts(plan, record.workspace, record.targetRules);
        if (JSON.stringify(evidence) !== JSON.stringify(record.workspaceHashes)) return { state: 'stale' };
      }
      if (plan.mode.endsWith('build') && JSON.stringify(products(plan)) !== JSON.stringify(record.products))
        return { state: 'stale' };
    } catch {
      return { state: 'stale' };
    }
  }
  return record;
}
