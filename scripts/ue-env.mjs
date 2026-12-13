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
import { harnesses } from './lib/mcp-config.mjs';

runCli((args) => {
  const start = optionalArg(args, 'project', process.cwd());
  const harness = args.harness;
  if (harness !== undefined && !harnesses.includes(harness)) throw new Error('Use --harness claude, codex or antigravity.');
  const host = detectEditorHost();
  const project = describeProject(start, { harness, inEditor: host.inEditor });
  if (!project) throw new Error(`No .uproject found in ${path.resolve(start)} or its parents.`);
  return { ...project, inEditor: host.inEditor, editorHost: host };
});
