#!/usr/bin/env node
/**
 * SessionStart hook: inside an Unreal project, tells the agent the project, engine and MCP state,
 * whether it runs inside the Unreal Editor (in-editor mode: never close the editor), and whether a
 * full-build handoff from an earlier session is waiting. In Codex and Antigravity it also gives
 * ECU's own folder, which ECU's skills call `<ecu>`. Usage: session-start.mjs [--harness codex|antigravity]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { harnessOf, readEvent, replySessionContext, replyNothing } from './lib/harness.mjs';
import { buildSessionContext, isServerUp } from './lib/session.mjs';
import { describeProject } from '../../scripts/lib/project.mjs';
import { detectEditorHost } from '../../scripts/lib/editor-host.mjs';
import { pruneOldSessions, dataDirOf, writeSessionHost } from './lib/session-files.mjs';

const ECU_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const HANDOFF_FILES = [path.join('.claude', 'plans', 'ecu-handoff.md'), path.join('.agents', 'plans', 'ecu-handoff.md')];

function findHandoff(projectDir) {
  const found = HANDOFF_FILES.map((rel) => path.join(projectDir, rel)).find((file) => fs.existsSync(file));
  return found ?? null;
}

function rememberHost(sessionId, inEditor) {
  if (!sessionId) return;
  try {
    writeSessionHost({ dataDir: dataDirOf(), sessionId, inEditor });
  } catch {
    // Only a convenience for the MCP check; never block the session over it.
  }
}

async function contextFor(harness) {
  pruneOldSessions(dataDirOf());
  const event = readEvent(harness);
  const lines = harness === 'claude' ? [] : [`ECU plugin folder: ${ECU_ROOT}. In ECU skills, \`<ecu>\` means this folder.`];
  const project = describeProject(event.projectDir);
  if (!project) return lines.join('\n');
  const { inEditor } = detectEditorHost();
  rememberHost(event.sessionId, inEditor);
  lines.push(buildSessionContext({
    uproject: project.uproject,
    association: project.engineAssociation,
    engineDir: project.engineDir,
    mcpUrl: project.mcpUrl,
    mcpUp: inEditor ? true : await isServerUp(project.mcpUrl),
    mcpProblem: project.mcpProblem,
    mcpSource: project.mcpSource,
    harness,
    inEditor,
    handoff: findHandoff(project.projectDir),
  }));
  return lines.join('\n');
}

const harness = harnessOf();
contextFor(harness)
  .then((text) => (text ? replySessionContext(harness, text) : replyNothing(harness)))
  .catch(() => replyNothing(harness));
