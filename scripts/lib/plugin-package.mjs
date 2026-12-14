import fs from 'node:fs';
import path from 'node:path';
import { engineTools, resolveEngineDir } from './engine.mjs';
import { readJsonFile, readEngineAssociation } from './uproject.mjs';
import { engineSpawn } from './build-host.mjs';
import { checked, enclosingProject, inside, freshOutput, inventory, copyVerified, withWorkspace } from './plugin-package-files.mjs';
import { dependencyApplies, desktopTargets, expectedTargets, verifyPackage } from './plugin-package-verify.mjs';
import { binaryLayout, exportBinary, retainImports } from './plugin-binary.mjs';

export function parsePackageArgs(argv) {
  const args = { dependencies: [] };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (!/^--(plugin|output|engine|platform|project|dependency|execute|binary-only)$/.test(flag))
      throw new Error('Unexpected package argument: ' + flag);
    const key = flag === '--binary-only' ? 'binaryOnly' : flag.slice(2);
    if (Object.hasOwn(args, key)) throw new Error('Duplicate ' + flag);
    const value = key === 'execute' || key === 'binaryOnly' ? true : argv[++i];
    if (value !== true && (!value?.trim() || value.startsWith('--'))) throw new Error('Missing value for ' + flag);
    if (key === 'dependency') args.dependencies.push(value);
    else args[key] = value;
  }
  if (!args.plugin || !args.output) throw new Error('Specify --plugin <descriptor.uplugin> and --output <new directory>');
  return args;
}

function plugins(args) {
  const inputs = [];
  for (const descriptor of [args.plugin, ...(args.dependencies ?? [])]) {
    const file = checked(descriptor);
    const root = path.dirname(file);
    const name = path.basename(file, '.uplugin');
    if (!/^[a-zA-Z0-9_-]+$/.test(name) || !file.endsWith('.uplugin') || !fs.statSync(file).isFile())
      throw new Error('Expected a plugin descriptor: ' + file);
    if (inputs.some(p => p.name.toLowerCase() === name.toLowerCase() || inside(p.root, root) || inside(root, p.root)))
      throw new Error('Duplicate or overlapping plugin: ' + name);
    const input = inventory(root, true);
    if ([...input.files.keys()].filter(key => /\.uplugin$/i.test(key)).length !== 1)
      throw new Error('Ambiguous plugin folder: ' + root);
    inputs.push({ ...input, name, file, descriptor: readJsonFile(file) });
  }
  return inputs;
}

// Stop at plugin boundaries and pause discovery as soon as the requested version is found.
function* engineDescriptors(dir) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(checked(dir), { withFileTypes: true });
  const files = entries.filter(d => d.isFile() && d.name.endsWith('.uplugin'));
  for (const file of files) yield path.join(dir, file.name);
  if (!files.length) {
    for (const entry of entries) if (entry.isDirectory()) yield* engineDescriptors(path.join(dir, entry.name));
  }
}

function dependencyResolver(inputs, engine) {
  const explicit = new Map(inputs.map(input => [input.name, input.descriptor]));
  const candidates = new Map();
  const files = engineDescriptors(path.join(engine, 'Engine/Plugins'));
  return function resolve({ Name, Version }) {
    const matches = descriptor => Version === undefined || descriptor.Version === Version;
    const supplied = explicit.get(Name);
    if (supplied && matches(supplied)) return supplied;
    if (!supplied) {
      const read = entry => entry.descriptor ??= readJsonFile(checked(entry.file));
      for (const entry of candidates.get(Name) ?? []) if (matches(read(entry))) return entry.descriptor;
      for (let next = files.next(); !next.done; next = files.next()) {
        const key = path.basename(next.value, '.uplugin');
        const entry = { file: next.value };
        if (!candidates.has(key)) candidates.set(key, []);
        candidates.get(key).push(entry);
        if (key === Name && matches(read(entry))) return entry.descriptor;
      }
    }
    if (!supplied && !candidates.has(Name)) throw new Error('Provide --dependency for ' + Name);
    throw new Error('Dependency version mismatch for ' + Name + '. Expected ' + Version);
  };
}

function checkDependencies(inputs, engine, targets) {
  const resolve = dependencyResolver(inputs, engine);
  for (const target of targets) {
    // UAT enables every explicitly supplied plugin. Follow engine references once per target.
    const descriptors = new Set(inputs.map(input => input.descriptor));
    for (const descriptor of descriptors) {
      for (const ref of descriptor.Plugins ?? []) {
        if (dependencyApplies(ref, target)) descriptors.add(resolve(ref));
      }
    }
  }
}

function engineSelection(args, root) {
  const project = args.project ? checked(args.project) : enclosingProject(root);
  if (project && !/\.uproject$/i.test(project)) throw new Error('Expected --project <host.uproject>');
  const resolved = resolveEngineDir({
    association: project ? readEngineAssociation(project) : '',
    uprojectDir: project ? path.dirname(project) : root,
    env: args.engine ? { ...process.env, UE_ENGINE_DIR: path.resolve(args.engine) } : process.env,
    platform: process.platform,
  });
  if (!resolved.engineDir) throw new Error(resolved.reason);
  const engine = checked(resolved.engineDir);
  const tool = checked(engineTools(engine, process.platform).runUat);
  if (!fs.statSync(tool).isFile()) throw new Error('Missing RunUAT');
  const version = readJsonFile(checked(path.join(engine, 'Engine/Build/Build.version')));
  if (version.MajorVersion !== 5 || version.MinorVersion !== 9)
    throw new Error('This package check requires UE 5.9');
  return { engine, tool, project, engineVersion: '5.9.0' };
}

function buildPackage(plan, inputs, io, dir, layout) {
  const staged = inputs.map((input, index) => {
    const destination = path.join(dir, 'input-' + index);
    copyVerified(input, destination);
    return path.join(destination, path.basename(input.file));
  });
  const out = path.join(dir, 'package');
  const args = ['BuildPlugin', '-Plugin=' + staged[0], '-Package=' + out, '-TargetPlatforms=' + plan.platform,
    ...staged.slice(1).map(file => '-Dependencies=' + file)];
  if (layout?.imports.length) args.push('-NoDeleteHostProject');
  io.assertIdle();
  if (fs.lstatSync(out, { throwIfNoEntry: false })) throw new Error('UAT package path already exists');
  function verifyInputs() {
    for (const input of inputs)
      if (inventory(input.root, true).hash !== input.hash) throw new Error('Plugin inputs changed: ' + input.root);
  }
  try {
    const run = io.runEngine(plan.tool, args);
    if (layout?.imports.length && run.status === 0) retainImports(out, inputs[0].name, layout.imports);
    const verified = verifyPackage(run, out, plan, inputs[0]);
    return layout ? exportBinary(verified, inputs[0], plan.targets, layout) : verified;
  } finally {
    verifyInputs();
  }
}

function checkSources(primary, targets) {
  const files = [...primary.files].filter(([, stat]) => stat.bytes).map(([key]) => key);
  if (!targets.length && !files.some(key => /^Content\//i.test(key)))
    throw new Error('Missing content in a content-only plugin');
  for (const name of new Set(targets.flatMap(target => target.modules))) {
    if (!files.some(key => key.startsWith('Source/') && key.endsWith('/' + name + '.Build.cs')))
      throw new Error('Missing source rules for ' + name + '.Build.cs');
  }
}

export function packagePlugin(args, io) {
  const platform = { win32: 'Win64', darwin: 'Mac', linux: 'Linux' }[process.platform];
  if (!platform || (args.platform && args.platform !== platform)) throw new Error('Use the native desktop platform');
  const inputs = plugins(args);
  const selection = engineSelection(args, inputs[0].root);
  const roots = [selection.engine, ...inputs.map(input => input.root)];
  if (selection.project) roots.push(path.dirname(selection.project));
  const output = freshOutput(args.output, roots);
  engineSpawn(selection.tool, [output]);
  const plan = {
    ...selection, output, platform, preview: args.execute !== true,
    inputs: inputs.map(({ file, hash }) => ({ file, hash })),
    targets: expectedTargets(inputs[0].descriptor, platform),
    consumerLoad: 'pending',
  };
  checkSources(inputs[0], plan.targets);
  const layout = args.binaryOnly ? binaryLayout(inputs[0], plan.targets) : null;
  if (layout) Object.assign(plan, { binaryOnly: true, rules: [...layout.rules.keys()], imports: layout.imports });
  // Content-only plugins skip UBT but their desktop consumers still need dependencies.
  checkDependencies(inputs, selection.engine, plan.targets.length ? plan.targets : desktopTargets(platform));
  if (plan.preview) return plan;
  io.assertIdle();
  freshOutput(output, roots);
  return withWorkspace(output, dir => {
    const result = buildPackage(plan, inputs, io, dir, layout);
    freshOutput(output, roots);
    copyVerified(result, output);
    return { ...plan, verdict: 'passed', files: result.files.size, hash: result.hash };
  });
}
