import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { describeProject } from './project.mjs';
import { readJsonFile, uniqueProject } from './uproject.mjs';
import { validateUnrealName } from './names.mjs';
import { engineSpawn } from './build-host.mjs';

export const hash = (value) => createHash('sha256').update(value).digest('hex');

export function checkedPath(root, ...parts) {
  let dir = root;
  for (const part of parts) {
    dir = path.join(dir, part);
    if (fs.lstatSync(dir, { throwIfNoEntry: false })?.isSymbolicLink())
      throw new Error('Linked build path: ' + dir);
  }
  return dir;
}

function projectFile(input) {
  if (typeof input !== 'string') throw new Error('Specify --project <.uproject or directory>');
  return fs.realpathSync(uniqueProject(input));
}

function collect(dir, files, plugins = false, pluginRoots) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir).sort();
  const isPlugin = plugins && entries.some((n) => /\.uplugin$/i.test(n));
  if (isPlugin) pluginRoots?.push(dir);
  for (const name of entries) {
    if (
      name === '.git' ||
      (isPlugin &&
        ['Binaries', 'Intermediate', 'Saved', 'DerivedDataCache', 'Content', 'Documentation'].includes(name))
    )
      continue;
    const file = checkedPath(dir, name);
    if (fs.statSync(file).isDirectory()) {
      collect(file, files, plugins && !isPlugin, pluginRoots);
    } else files.push(file);
  }
}

export function fileHash(file) {
  const sha = createHash('sha256');
  const fd = fs.openSync(file, 'r');
  try {
    const buf = Buffer.allocUnsafe(Math.min(fs.fstatSync(fd).size + 1, 256 * 1024));
    for (let size; (size = fs.readSync(fd, buf)) > 0;) sha.update(buf.subarray(0, size));
    return sha.digest('hex');
  } finally {
    fs.closeSync(fd);
  }
}

// UBT can create temporary rules during hybrid export. Keep their evidence separate from source inputs.
export function generatedRules(root) {
  const files = [];
  collect(checkedPath(root, 'Intermediate', 'Source'), files);
  return hash(JSON.stringify(files.map((file) => [file, fileHash(file)])));
}

// UE 5.9.0 CL 61469031 stock DefaultInput.ini, including the final blank line (CRLF and LF).
// Match the entire file. An extra section, binding or changed value must stay visible.
const stockInput = new Set([
  '61e3fb622f7ba0121c8036ac599acc7122bb3987a97b02b25ad13c56d5ce8e3a',
  'e1b7a60e4da1acca28b8540ed7b2746551df9ae1ddc0056eb45a0932ed82ea78',
]);

// AndroidFileServer writes a random GUID and these defaults on first editor startup.
function enginePrefixes(file, digest) {
  if (fs.statSync(file).size > 1024 * 1024) return [];
  const bytes = fs.readFileSync(file);
  if (hash(bytes) !== digest) return [];
  const text = bytes.toString('latin1');
  const section = '[/Script/AndroidFileServerEditor.AndroidFileServerRuntimeSettings]';
  const start = text.indexOf(section);
  if (start < 0) return [];
  const newline = text.startsWith('\r\n', start + section.length) ? '\r\n' : '\n';
  const block = [
    section,
    'bEnablePlugin=True',
    'bAllowNetworkConnection=True',
    'SecurityToken=GUID',
    'bIncludeInShipping=False',
    'bAllowExternalStartInShipping=False',
    'bCompileAFSProject=False',
    'bUseCompression=False',
    'bLogFiles=False',
    'bReportStats=False',
    'ConnectionType=USBOnly',
    'bUseManualIPAddress=False',
    'ManualIPAddress=',
    '',
    '',
  ].join(newline);
  const suffix = text.slice(start);
  const token = /SecurityToken=([0-9A-F]{32})/.exec(suffix)?.[1];
  if (!token || suffix !== block.replace('GUID', token)) return [];
  if (start === 0) return [null, hash('')];
  if (!text.slice(0, start).endsWith(newline + newline)) return [];
  return [hash(bytes.subarray(0, start - newline.length))];
}

// A null candidate means the file did not exist when the editor was built.
function beforeLaunch(root, file, digest) {
  if (file === path.join(root, 'Config', 'DefaultInput.ini') && stockInput.has(digest)) return [null];
  if (file === path.join(root, 'Config', 'DefaultEngine.ini')) return enginePrefixes(file, digest);
  return [];
}

export function fingerprint(plan, pluginRoots, priorInputs) {
  const files = [plan.project, plan.build, plan.versionFile];
  for (const script of [
    '../build-project',
    'build-plan',
    'build-state',
    'build-host',
    'plugin-recovery',
    'plugin-package-verify',
  ]) {
    files.push(fileURLToPath(new URL(script + '.mjs', import.meta.url)));
  }
  if (plan.mode.includes('clean') && plan.clean !== plan.build) files.push(plan.clean);
  for (const name of ['Config', 'Source', 'Shaders', 'Plugins'])
    collect(checkedPath(plan.root, name), files, name === 'Plugins', pluginRoots);
  const stream = createHash('sha256');
  stream.update(JSON.stringify([plan.installed, process.arch]));
  // Fork only at recognized project defaults. Hash every other file once, even for --status.
  const streams = [stream];
  for (const file of files) {
    const digest = fileHash(file);
    const alternatives = priorInputs ? beforeLaunch(plan.root, file, digest) : [];
    const entry = JSON.stringify([file, digest]);
    const count = streams.length;
    for (let index = 0; index < count; index++) {
      const current = streams[index];
      for (const prior of alternatives) {
        const fork = current.copy();
        if (prior !== null) fork.update(JSON.stringify([file, prior]));
        streams.push(fork);
      }
      current.update(entry);
    }
  }
  for (const fork of streams.slice(1)) priorInputs.push(fork.digest('hex'));
  return stream.digest('hex');
}

export function chooseTarget(entries, kind, requested) {
  const matches = entries.filter((row) => row.Type === kind && (!requested || row.Name === requested));
  const choices = matches.length === 1 ? matches : matches.filter((row) => row.DefaultTarget === true);
  if (choices.length !== 1)
    throw new Error('Unknown or ambiguous ' + kind + ' target. Check the UBT query and specify --target.');
  return targetName(choices[0].Name);
}
function targetName(name) {
  if (typeof name !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(name)) throw new Error('Invalid target name');
  return name;
}

function targets(root, kind, requested, projectName) {
  const files = [];
  for (const parts of [['Source'], ['Intermediate', 'Source']]) collect(checkedPath(root, ...parts), files);
  const rules = files.filter((f) => /\.Target\.cs$/i.test(f));
  const generic = kind === 'Editor' ? 'UnrealEditor' : 'UnrealGame';
  if (!rules.length) {
    if (files.length) throw new Error('Project source found without a target. Verify the project rules.');
    if (requested && requested !== generic && requested !== projectName + (kind === 'Editor' ? 'Editor' : ''))
      throw new Error('Unknown target');
    return { target: requested || generic, query: false, hybrid: !!requested && requested !== generic };
  }
  const entries = rules.map((file) => ({
    Name: path.basename(file).slice(0, -10),
    Type: /\bType\s*=\s*TargetType\.(Editor|Game)\b/.exec(fs.readFileSync(file, 'utf8'))?.[1],
  }));
  if (requested && !entries.some((row) => row.Name === requested && (!row.Type || row.Type === kind)))
    throw new Error('Unknown target or wrong kind');
  return { target: requested ? targetName(requested) : chooseTarget(entries, kind), query: true, hybrid: false };
}

function validateSelection({ mode, plugin, kind, platform, root, project }) {
  if (mode === 'reset-build' && (!plugin || platform !== 'Win64' || process.arch !== 'x64' || kind !== 'Editor'))
    throw new Error('Reset requires --plugin on Win64 x64 Editor');
  if (mode.includes('clean') && plugin) throw new Error('Target clean cannot be restricted to one plugin');
  if (mode.includes('clean') && root.split(path.sep).some((part) => part.toLowerCase() === 'programs'))
    throw new Error('Programs targets may clean engine makefiles. Verify manually.');
  if (plugin) {
    validateUnrealName(plugin);
    const descriptor = checkedPath(root, 'Plugins', plugin, plugin + '.uplugin');
    const ref = readJsonFile(project).Plugins?.find((p) => p.Name?.toLowerCase() === plugin.toLowerCase());
    if (ref?.Enabled === false || (!ref?.Enabled && readJsonFile(descriptor).EnabledByDefault === false))
      throw new Error('Missing or disabled plugin');
    if (!fs.statSync(descriptor).isFile()) throw new Error('Invalid plugin descriptor');
  }
}

function workspaceTarget(mode, platform, resolved) {
  if (
    (mode.startsWith('regenerate') || mode === 'reset-build') &&
    !resolved.query &&
    !resolved.hybrid &&
    platform !== 'Mac'
  )
    throw new Error('Workspace generation needs project source or a confirmed hybrid target.');
}

export function buildPlan(args) {
  const project = projectFile(args.project);
  const info = describeProject(project, { uproject: project, inEditor: true });
  if (!info.tools || info.problem) throw new Error(info.problem || 'Unresolved engine');
  const { kind = 'Editor', configuration = 'Development', mode = 'build', plugin } = args;
  if (
    !['Editor', 'Game'].includes(kind) ||
    !['Development', 'DebugGame', 'Shipping'].includes(configuration) ||
    (kind === 'Editor' && configuration === 'Shipping')
  )
    throw new Error('Unsupported target or configuration');
  if (
    ![
      'build',
      'regenerate',
      'regenerate-build',
      'reset-build',
      'preview-clean',
      'clean',
      'clean-build',
      'query',
    ].includes(mode)
  )
    throw new Error('Unsupported operation');
  const platform = { win32: 'Win64', darwin: 'Mac', linux: 'Linux' }[process.platform];
  if (!platform) throw new Error('Unsupported desktop platform');
  const root = info.projectDir;
  const build = info.tools.build;
  const versionFile = path.join(info.engineDir, 'Engine/Build/Build.version');
  const version = readJsonFile(versionFile);
  if (/^\d+\.\d+$/.test(info.engineAssociation) && info.engineAssociation !== '5.9')
    throw new Error('Engine association mismatch');
  if (version.MajorVersion !== 5 || version.MinorVersion !== 9)
    throw new Error('Verify build arguments manually outside UE 5.9');
  if (!fs.statSync(build).isFile()) throw new Error('Invalid engine build script');
  const clean = process.platform === 'win32' ? path.join(path.dirname(build), 'Clean.bat') : build;
  validateSelection({ mode, plugin, kind, platform, root, project });
  const resolved = mode === 'query' ? { target: null } : targets(root, kind, args.target, info.projectName);
  workspaceTarget(mode, platform, resolved);
  const plan = {
    project,
    root,
    build,
    clean,
    platform,
    configuration,
    kind,
    mode,
    plugin,
    versionFile,
    version,
    engineSource: info.engineSource,
    association: info.engineAssociation,
    installed: info.engineBuild === 'installed',
    ...resolved,
  };
  engineSpawn(build, [project]);
  return withDigests(plan, args.status);
}

function withDigests(plan, checkingStatus) {
  const { project, build, platform, kind, configuration, mode, plugin, target } = plan;
  const priorInputs = checkingStatus && kind === 'Editor' && mode.endsWith('build') ? [] : undefined;
  const inputs = fingerprint(plan, undefined, priorInputs);
  const digestFor = (value) =>
    hash(JSON.stringify({ project, build, platform, kind, configuration, mode, plugin, target, inputs: value }));
  return {
    ...plan,
    inputs,
    generatedRules: generatedRules(plan.root),
    digest: digestFor(inputs),
    ...(priorInputs && { priorDigests: priorInputs.map(digestFor) }),
  };
}

export function argumentsFor(plan, step) {
  const { target, platform, configuration, project } = plan;
  const file = '-Project=' + project;
  if (step === 'regenerate')
    return ['-ProjectFiles', file, '-Game', plan.installed ? '-Rocket' : '-Engine', '-Progress'];
  if (step === 'clean' || step === 'preview-clean')
    return [
      '-Target=' + [target, platform, configuration].join(' '),
      file,
      '-WaitMutex',
      '-SkipPreBuildTargets',
      ...(platform === 'Win64' ? [] : ['-Clean']),
      ...(step === 'preview-clean' ? ['-DryRun'] : []),
    ];
  return [target, platform, configuration, file, '-WaitMutex', '-NoHotReloadFromIDE'];
}
