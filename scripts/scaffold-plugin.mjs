#!/usr/bin/env node
/**
 * Creates <Project>/Plugins/<Name> with one module, a descriptor and a starter automation test.
 * Usage: node scaffold-plugin.mjs --name MyTool [--project <folder>] [--module MyToolEditor]
 *        [--type Editor] [--author "Your Name"] [--friendly "My Tool"] [--category Editor] [--dry-run]
 */
import path from 'node:path';
import { runCli, requireArg, optionalArg } from './lib/cli.mjs';
import { findUProject } from './lib/uproject.mjs';
import { planPluginFiles, writeNewFiles } from './lib/scaffold.mjs';

const EXAMPLE = 'node scaffold-plugin.mjs --name MyTool --project C:/Game';

runCli((args) => {
  const pluginName = requireArg(args, 'name', EXAMPLE);
  const start = optionalArg(args, 'project', process.cwd());
  const uproject = findUProject(start);
  if (!uproject) throw new Error(`No .uproject found in ${path.resolve(start)} or its parents.`);

  const files = planPluginFiles({
    pluginName,
    moduleName: optionalArg(args, 'module', `${pluginName}Editor`),
    moduleType: optionalArg(args, 'type', 'Editor'),
    author: optionalArg(args, 'author', ''),
    friendlyName: optionalArg(args, 'friendly', ''),
    category: optionalArg(args, 'category', ''),
  });
  const pluginDir = path.join(path.dirname(uproject), 'Plugins', pluginName);
  if (args['dry-run']) return { pluginDir, dryRun: true, files: files.map((f) => f.relPath) };
  return { pluginDir, files: writeNewFiles(pluginDir, files) };
});
