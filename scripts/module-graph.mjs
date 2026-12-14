#!/usr/bin/env node
/**
 * Checks how the modules of an Unreal project or plugin depend on each other (see
 * skills/unreal-standards/references/modularity.md): Runtime → Editor dependencies, cycles between
 * modules or plugins, plugin dependencies missing from a .uplugin, and descriptor mismatches.
 * Usage: node module-graph.mjs [--path <project folder, plugin folder or any folder inside one>] [--strict]
 * --strict exits with code 2 when a CRITICAL or HIGH problem is found.
 * --affected <Module> adds the downstream project modules with one dependency path each.
 */
import fs from 'node:fs';
import path from 'node:path';
import { runCli, optionalArg, requireArg } from './lib/cli.mjs';
import { moduleImpact } from './lib/module-impact.mjs';
import { findUProject } from './lib/uproject.mjs';
import { checkModules } from './lib/module-checks.mjs';

const MAX_PARENT_LEVELS = 8;

function hasDescriptor(dir, extension) {
  try {
    return fs.readdirSync(dir).some((name) => name.toLowerCase().endsWith(extension));
  } catch {
    return false;
  }
}

/** The nearest folder at or above `start` holding a .uplugin, unless a .uproject comes first. */
function findRoot(start) {
  let dir = path.resolve(start);
  for (let level = 0; level <= MAX_PARENT_LEVELS; level += 1) {
    if (hasDescriptor(dir, '.uplugin') && !hasDescriptor(dir, '.uproject')) return dir;
    if (hasDescriptor(dir, '.uproject')) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  const uproject = findUProject(start);
  return uproject ? path.dirname(uproject) : null;
}

runCli((args) => {
  const start = optionalArg(args, 'path', process.cwd());
  const root = findRoot(start);
  if (!root) throw new Error(`No .uproject or .uplugin found in ${path.resolve(start)} or its parents.`);
  const { modules, problems } = checkModules(root);
  const result = {
    root,
    modules,
    problems: problems.map(({ key: _key, ...rest }) => rest),
    note: 'Checks the project\'s own modules, plus well-known engine editor modules. Engine plugins are not checked against "Plugins" lists.',
  };
  if (args.affected !== undefined) result.impact = moduleImpact(modules, requireArg(args, 'affected', '--affected Inventory'));
  if (args.strict && problems.some((p) => p.severity === 'CRITICAL' || p.severity === 'HIGH')) process.exitCode = 2;
  return result;
});
