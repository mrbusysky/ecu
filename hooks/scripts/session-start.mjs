#!/usr/bin/env node
/**
 * SessionStart hook: inside an Unreal project, tells the agent the project, engine and MCP state.
 * In Codex and Antigravity it also gives ECU's own folder, which ECU's skills call `<ecu>`.
 * Usage: session-start.mjs [--harness codex|antigravity]
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { harnessOf, readEvent, replySessionContext, replyNothing } from './lib/harness.mjs';
import { buildSessionContext, isServerUp } from './lib/session.mjs';
import { describeProject } from '../../scripts/lib/project.mjs';
import { pruneOldSessions, dataDirOf } from './lib/session-files.mjs';

const ECU_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

async function contextFor(harness) {
  pruneOldSessions(dataDirOf());
  const lines = harness === 'claude' ? [] : [`ECU plugin folder: ${ECU_ROOT}. In ECU skills, \`<ecu>\` means this folder.`];
  const project = describeProject(readEvent(harness).projectDir);
  if (project) {
    lines.push(buildSessionContext({
      uproject: project.uproject,
      association: project.engineAssociation,
      engineDir: project.engineDir,
      mcpUrl: project.mcpUrl,
      mcpUp: await isServerUp(project.mcpUrl),
      mcpProblem: project.mcpProblem,
      mcpSource: project.mcpSource,
      harness,
    }));
  }
  return lines.join('\n');
}

const harness = harnessOf();
contextFor(harness)
  .then((text) => (text ? replySessionContext(harness, text) : replyNothing(harness)))
  .catch(() => replyNothing(harness));
