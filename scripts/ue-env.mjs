#!/usr/bin/env node
/**
 * Prints the Unreal project, engine folder, engine tools and editor MCP URL as JSON, and `inEditor`:
 * whether this runs inside the Unreal Editor (the Unreal Assistant panel), where the editor must
 * never be closed. Usage: node ue-env.mjs [--project <folder inside the project>]
 */
import path from 'node:path';
import { runCli, optionalArg } from './lib/cli.mjs';
import { describeProject } from './lib/project.mjs';
import { detectEditorHost } from './lib/editor-host.mjs';

runCli((args) => {
  const start = optionalArg(args, 'project', process.cwd());
  const project = describeProject(start);
  if (!project) throw new Error(`No .uproject found in ${path.resolve(start)} or its parents.`);
  const host = detectEditorHost();
  return { ...project, inEditor: host.inEditor, editorHost: host };
});
