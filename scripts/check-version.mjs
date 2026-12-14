#!/usr/bin/env node
/** Compare intended release metadata with saved files. Never edits or launches Unreal. */
import fs from 'node:fs';
import path from 'node:path';
import { runCli, requireArg } from './lib/cli.mjs';
import { validateScaffoldArgs } from './lib/scaffold.mjs';
import { readDescriptor } from './lib/scaffold-write.mjs';

function descriptorPath(args, type) {
  const file = path.resolve(args[type]);
  if (path.extname(file).toLowerCase() !== '.u' + type) throw new Error('Expected a .u' + type + ' file.');
  return file;
}

function checkPlugin(args) {
  validateScaffoldArgs(args, ['plugin', 'version', 'version-name', 'active-plugin', 'panel-version-name']);
  const example = '--plugin Example.uplugin --version 2 --version-name 0.2.0';
  const expected = requireArg(args, 'version', example);
  const name = requireArg(args, 'version-name', example);
  if (!/^(0|[1-9]\d*)$/.test(expected) || Number(expected) > 2147483647) {
    throw new Error('Expected --version to be a nonnegative int32.');
  }
  const plugin = descriptorPath(args, 'plugin');
  const { data, hash } = readDescriptor(plugin);
  if (data.Version !== Number(expected) || data.VersionName !== name) {
    throw new Error('Plugin Version or VersionName mismatch in ' + plugin);
  }
  const active = args['active-plugin'];
  const panel = args['panel-version-name'];
  if (active && fs.realpathSync(active) !== fs.realpathSync(plugin)) {
    throw new Error('Active plugin path mismatch. Check duplicate installations.');
  }
  if (panel && panel !== name) throw new Error('Plugins panel VersionName mismatch. Refresh and verify.');
  return { plugin, hash, version: data.Version, versionName: name, activePathCompared: !!active, panelCompared: !!panel };
}

function checkGame(args) {
  validateScaffoldArgs(args, ['project', 'project-version']);
  const expected = requireArg(args, 'project-version', '--project Demo.uproject --project-version 1.0.0');
  const project = descriptorPath(args, 'project');
  readDescriptor(project);
  const file = path.join(path.dirname(project), 'Config', 'DefaultGame.ini');
  const values = [];
  let inSettings = false;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const text = line.trim();
    if (text.startsWith('[')) inSettings = text.toLowerCase() === '[/script/enginesettings.generalprojectsettings]';
    const match = inSettings && /^ProjectVersion\s*=\s*(.*)$/i.exec(text);
    if (match) values.push(match[1].replace(/^"(.*)"$/, '$1'));
  }
  if (values.length !== 1) throw new Error('Missing or ambiguous ProjectVersion in ' + file);
  if (values[0] !== expected) throw new Error('ProjectVersion mismatch in ' + file);
  return { project, file, projectVersion: values[0] };
}

runCli((args) => {
  if (Boolean(args.plugin) === Boolean(args.project)) throw new Error('Specify exactly one of --plugin or --project.');
  return args.plugin ? checkPlugin(args) : checkGame(args);
});
