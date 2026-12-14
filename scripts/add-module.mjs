#!/usr/bin/env node
/**
 * Adds a module to an existing plugin: checks the .uplugin can be written, writes the module's
 * source files, then adds the module to the .uplugin.
 * Usage: node add-module.mjs --plugin <plugin folder or .uplugin> --name MyToolCore
 *        [--type Runtime] [--phase Default] [--author "Your Name"] [--dry-run] [--if-hash <preview hash>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { runCli, requireArg, optionalArg } from './lib/cli.mjs';
import { planModuleFiles, addModuleToDescriptor, scaffoldPreview, validateScaffoldArgs, writeNewFiles } from './lib/scaffold.mjs';
import { readDescriptor, assertWritable, moduleEdit, replaceDescriptor, requireAvailableNames, requireNewDirectory } from './lib/scaffold-write.mjs';

const EXAMPLE = 'node add-module.mjs --plugin C:/Game/Plugins/MyTool --name MyToolCore --type Runtime';

function findDescriptor(pluginArg) {
  if (pluginArg.toLowerCase().endsWith('.uplugin')) return path.resolve(pluginArg);
  const dir = path.resolve(pluginArg);
  const entries = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
  const matches = entries.filter((entry) => entry.toLowerCase().endsWith('.uplugin'));
  if (matches.length > 1) throw new Error('Multiple plugins in ' + dir + '. Supply the exact .uplugin file.');
  const [name] = matches;
  if (!name) throw new Error(`No .uplugin file in ${dir}.`);
  return path.join(dir, name);
}

runCli((args) => {
  validateScaffoldArgs(args, ['plugin', 'name', 'type', 'phase', 'author', 'if-hash'], ['dry-run']);
  const descriptorPath = findDescriptor(requireArg(args, 'plugin', EXAMPLE));
  const moduleName = requireArg(args, 'name', EXAMPLE);
  const moduleType = optionalArg(args, 'type', 'Runtime');
  const original = readDescriptor(descriptorPath);
  const updated = addModuleToDescriptor(original.data, {
    name: moduleName,
    type: moduleType,
    loadingPhase: optionalArg(args, 'phase', 'Default'),
  });
  const pluginName = path.parse(descriptorPath).name;
  const files = planModuleFiles({
    pluginName,
    moduleName,
    moduleType,
    author: optionalArg(args, 'author', ''),
  });
  const pluginDir = path.dirname(descriptorPath);
  const content = moduleEdit(original, updated.Modules.at(-1));
  requireNewDirectory(path.join(pluginDir, 'Source', moduleName));
  requireAvailableNames({ existingPlugin: descriptorPath, modules: [moduleName] });
  assertWritable(descriptorPath, original, args['if-hash'] ?? original.hash);
  const written = writeNewFiles(pluginDir, files, {
    dryRun: args['dry-run'],
    finalize: () => replaceDescriptor(descriptorPath, original, content),
  });
  if (args['dry-run']) {
    return { descriptorPath, originalHash: original.hash, ...scaffoldPreview(pluginName, updated, files) };
  }
  return { descriptor: descriptorPath, module: moduleName, files: written };
});
