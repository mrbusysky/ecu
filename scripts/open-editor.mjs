#!/usr/bin/env node
/**
 * Starts the Unreal Editor on the project in the background and returns once the process has
 * started, so a tool call never blocks on (or kills) the editor. Usage: node open-editor.mjs [--project <folder>]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { runCli, optionalArg } from './lib/cli.mjs';
import { describeProject } from './lib/project.mjs';

/** Resolves with the child once it has started; rejects if it can't start. */
function startDetached(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { detached: true, stdio: 'ignore', cwd: os.tmpdir() });
    child.once('error', (error) => reject(new Error(`Could not start the editor (${command}): ${error.message}`)));
    child.once('spawn', () => {
      child.unref();
      resolve(child);
    });
  });
}

runCli(async (args) => {
  const start = optionalArg(args, 'project', process.cwd());
  const project = describeProject(start);
  if (!project) throw new Error(`No .uproject found in ${path.resolve(start)} or its parents.`);
  if (!project.tools) throw new Error(project.problem);
  if (!fs.existsSync(project.tools.editor)) throw new Error(`Editor not found at ${project.tools.editor}.`);
  const child = await startDetached(project.tools.editor, [project.uproject]);
  return { started: true, pid: child.pid, editor: project.tools.editor, uproject: project.uproject };
});
