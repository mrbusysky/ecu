#!/usr/bin/env node
/**
 * Creates <Project>/Plugins/<Name> with one or two modules and starter automation tests.
 * Usage: node scaffold-plugin.mjs --name MyTool [--project <folder>] [--module MyToolEditor]
 *        [--type Editor|Runtime|Mixed] [--phase Default] [--runtime-module MyToolRuntime]
 *        [--runtime-phase Default] [--content] [--author "Your Name"] [--friendly "My Tool"] [--category Editor] [--dry-run]
 */
import path from 'node:path';
import fs from 'node:fs';
import { runCli, requireArg, optionalArg } from './lib/cli.mjs';
import { findUProject } from './lib/uproject.mjs';
import { planPluginFiles, scaffoldPreview, validateScaffoldArgs, writeNewFiles } from './lib/scaffold.mjs';
import { readDescriptor, requireNewDirectory } from './lib/scaffold-write.mjs';

const EXAMPLE = 'node scaffold-plugin.mjs --name MyTool --project C:/Game';

runCli((args) => {
  validateScaffoldArgs(args, ['project', 'name', 'module', 'type', 'author', 'friendly', 'category',
    'phase', 'runtime-module', 'runtime-phase'], ['dry-run', 'content']);
  const pluginName = requireArg(args, 'name', EXAMPLE);
  const start = optionalArg(args, 'project', process.cwd());
  const uproject = findUProject(start);
  if (!uproject) throw new Error(`No .uproject found in ${path.resolve(start)} or its parents.`);
  const projectDir = path.dirname(uproject);
  if (!start.toLowerCase().endsWith('.uproject') &&
      fs.readdirSync(projectDir).filter((file) => file.toLowerCase().endsWith('.uproject')).length > 1) {
    throw new Error('Multiple .uproject files. Supply the exact project file.');
  }
  readDescriptor(uproject);

  const files = planPluginFiles({
    pluginName,
    moduleName: args.module,
    runtimeModule: args['runtime-module'],
    phase: args.phase,
    runtimePhase: args['runtime-phase'],
    content: args.content,
    moduleType: optionalArg(args, 'type', 'Editor'),
    author: optionalArg(args, 'author', ''),
    friendlyName: optionalArg(args, 'friendly', ''),
    category: optionalArg(args, 'category', ''),
  });
  const pluginDir = path.join(projectDir, 'Plugins', pluginName);
  requireNewDirectory(pluginDir);
  const written = writeNewFiles(pluginDir, files, { dryRun: args['dry-run'] });
  if (args['dry-run']) return { pluginDir, ...scaffoldPreview(pluginName, JSON.parse(files[0].content), files) };
  return { pluginDir, files: written };
});
