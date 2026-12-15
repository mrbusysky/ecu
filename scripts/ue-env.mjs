#!/usr/bin/env node
/**
 * Prints the Unreal project, engine folder, engine tools and editor MCP URL as JSON, and `inEditor`:
 * whether this runs inside the Unreal Editor (the Unreal Assistant panel), where the editor must
 * never be closed. Usage: node ue-env.mjs [--project <folder inside the project>]
 * [--harness claude|codex|antigravity|portable]. Portable skips managed MCP configurations.
 */
import path from 'node:path';
import { runCli, optionalArg } from './lib/cli.mjs';
import { describeProject } from './lib/project.mjs';
import { detectEditorHost } from './lib/editor-host.mjs';
import { harnesses } from './lib/mcp-config.mjs';

runCli((args) => {
  const start = optionalArg(args, 'project', process.cwd());
  const harness = args.harness;
  if (harness !== undefined && harness !== 'portable' && !harnesses.includes(harness)) {
    throw new Error('Use --harness claude, codex, antigravity or portable.');
  }
  const host = detectEditorHost();
  const project = describeProject(start, { harness, inEditor: host.inEditor });
  if (!project) throw new Error(`No .uproject found in ${path.resolve(start)} or its parents.`);
  return { ...project, inEditor: host.inEditor, editorHost: host };
});
