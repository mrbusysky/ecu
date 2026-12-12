#!/usr/bin/env node
/**
 * Adds a module to an existing plugin: checks the .uplugin can be written, writes the module's
 * source files, then adds the module to the .uplugin.
 * Usage: node add-module.mjs --plugin <plugin folder or .uplugin> --name MyToolCore
 *        [--type Runtime] [--phase Default] [--author "Your Name"]
 */
import fs from 'node:fs';
import path from 'node:path';
import { runCli, requireArg, optionalArg } from './lib/cli.mjs';
import { readJsonFile } from './lib/uproject.mjs';
import { planModuleFiles, addModuleToDescriptor, writeNewFiles } from './lib/scaffold.mjs';

const EXAMPLE = 'node add-module.mjs --plugin C:/Game/Plugins/MyTool --name MyToolCore --type Runtime';

function findDescriptor(pluginArg) {
  if (pluginArg.toLowerCase().endsWith('.uplugin')) return path.resolve(pluginArg);
  const dir = path.resolve(pluginArg);
  const entries = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
  const name = entries.find((entry) => entry.toLowerCase().endsWith('.uplugin'));
  if (!name) throw new Error(`No .uplugin file in ${dir}.`);
  return path.join(dir, name);
}

function assertWritable(file) {
  try {
    fs.accessSync(file, fs.constants.W_OK);
  } catch {
    throw new Error(`Cannot write ${file} (read-only, or checked in under source control). Make it writable; nothing was changed.`);
  }
}

runCli((args) => {
  const descriptorPath = findDescriptor(requireArg(args, 'plugin', EXAMPLE));
  const moduleName = requireArg(args, 'name', EXAMPLE);
  const moduleType = optionalArg(args, 'type', 'Runtime');
  const updated = addModuleToDescriptor(readJsonFile(descriptorPath), {
    name: moduleName,
    type: moduleType,
    loadingPhase: optionalArg(args, 'phase', 'Default'),
  });
  const files = planModuleFiles({
    pluginName: path.basename(descriptorPath, '.uplugin'),
    moduleName,
    moduleType,
    author: optionalArg(args, 'author', ''),
  });
  assertWritable(descriptorPath);
  const written = writeNewFiles(path.dirname(descriptorPath), files);
  fs.writeFileSync(descriptorPath, `${JSON.stringify(updated, null, '\t')}\n`);
  return { descriptor: descriptorPath, module: moduleName, files: written };
});
