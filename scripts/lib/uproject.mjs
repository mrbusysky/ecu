/** Finds the Unreal project around a folder and reads what ECU needs from it. */
import fs from 'node:fs';
import path from 'node:path';
import { readUnrealMcpConfig as readUnrealMcpConfigFrom } from './mcp-config.mjs';

const MAX_PARENT_LEVELS = 8;

function uprojectIn(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir);
  } catch {
    return null;
  }
  const name = entries.find((entry) => entry.toLowerCase().endsWith('.uproject'));
  return name ? path.join(dir, name) : null;
}

/** The .uproject in `startDir` or one of its parents, or null. */
export function findUProject(startDir) {
  let dir = path.resolve(startDir);
  if (dir.toLowerCase().endsWith('.uproject')) {
    return fs.statSync(dir, { throwIfNoEntry: false })?.isFile() ? dir : null;
  }
  for (let level = 0; level <= MAX_PARENT_LEVELS; level += 1) {
    const found = uprojectIn(dir);
    if (found) return found;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
  return null;
}

/** Only discovery from cwd may search a parent project. Explicit paths must identify exactly one. */
export function uniqueProject(input) {
  if (input !== undefined && (typeof input !== 'string' || !input.trim())) throw new Error('Expected --project <path>.');
  const selected = input === undefined ? findUProject(process.cwd()) : path.resolve(input);
  if (!selected) throw new Error('No .uproject found in this directory or its parents.');
  let file = selected;
  if (input === undefined || !/\.uproject$/i.test(selected)) {
    const dir = input === undefined ? path.dirname(selected) : selected;
    const projects = fs.readdirSync(dir).filter(name => /\.uproject$/i.test(name));
    if (projects.length !== 1) throw new Error('Missing or multiple .uproject files. Specify one .uproject.');
    file = path.join(dir, projects[0]);
  }
  if (!fs.lstatSync(file).isFile()) throw new Error('Expected a regular .uproject file.');
  return file;
}

/** Parses a JSON file; the error names the file. */
export function readJsonFile(file) {
  const text = fs.readFileSync(file, 'utf8');
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (error) {
    throw new Error(`${file} is not valid JSON: ${error.message}`, { cause: error });
  }
}

/** The project's EngineAssociation, or '' when it has none. */
export function readEngineAssociation(uprojectPath) {
  const descriptor = readJsonFile(uprojectPath);
  return typeof descriptor.EngineAssociation === 'string' ? descriptor.EngineAssociation : '';
}

export { readUnrealMcpConfig } from './mcp-config.mjs';

/** The URL of the `unreal-mcp` server in the project's agent config, or null. */
export function findUnrealMcpUrl(projectDir, options) {
  return readUnrealMcpConfigFrom(projectDir, options).url;
}
