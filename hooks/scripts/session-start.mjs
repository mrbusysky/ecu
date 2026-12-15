#!/usr/bin/env node
/**
 * SessionStart hook: inside an Unreal project, tells the agent the project, engine and MCP state,
 * whether it runs inside the Unreal Editor (in-editor mode: never close the editor), and whether a
 * full-build handoff is waiting. Derive the plugin path from this hook so it follows moves.
 */
import fs from 'node:fs';
import os from 'node:os';
import { sessionNotice } from './lib/update-check.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { harnessOf, readEvent, replySessionContext, replyNothing } from './lib/harness.mjs';
import { buildSessionContext, probeServer } from './lib/session.mjs';
import { describeProject } from '../../scripts/lib/project.mjs';
import { findUProject } from '../../scripts/lib/uproject.mjs';
import { detectEditorHost } from '../../scripts/lib/editor-host.mjs';
import { pruneOldSessions, dataDirOf, writeSessionHost } from './lib/session-files.mjs';

const ECU_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const HANDOFF_FILES = [path.join('.claude', 'plans', 'ecu-handoff.md'), path.join('.agents', 'plans', 'ecu-handoff.md')];

function pendingHandoffs(projectDir, harness) {
  const paths = harness === 'claude' ? HANDOFF_FILES : [...HANDOFF_FILES].reverse();
  return paths.map((rel) => path.join(projectDir, rel)).filter((file) => {
    try {
      return fs.statSync(file).isFile();
    } catch {
      return false;
    }
  });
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
  const uproject = findUProject(event.projectDir);
  if (!uproject && harness === 'claude') return '';
  const lines = harness === 'claude'
    ? [`ECU plugin folder: ${ECU_ROOT}. Substitute this path for \`\${ECU_ROOT}\` in checkout instructions before using paths or commands. Pass the folder to ECU agents.`]
    : [`ECU plugin folder: ${ECU_ROOT}. In ECU skills, \`<ecu>\` means this folder.`];
  if (!uproject) return lines.join('\n');
  const { inEditor } = detectEditorHost();
  const project = describeProject(event.projectDir, { uproject, harness, inEditor });
  const [handoff, other] = pendingHandoffs(project.projectDir, harness);
  rememberHost(event.sessionId, inEditor);
  lines.push(buildSessionContext({
    uproject: project.uproject,
    association: project.engineAssociation,
    engineDir: project.engineDir,
    mcpUrl: project.mcpUrl,
    mcpStatus: inEditor ? 'unknown' : await probeServer(project.mcpUrl),
    mcpProblem: project.mcpProblem,
    mcpSource: project.mcpSource,
    harness,
    inEditor,
    handoff,
  }));
  try {
    const descriptor = harness === 'antigravity' ? 'plugin.json' : '.claude-plugin/plugin.json';
    const { version } = JSON.parse(fs.readFileSync(path.join(ECU_ROOT, descriptor), 'utf8'));
    const update = sessionNotice(os.homedir(), version);
    if (update) lines.push(update);
  } catch { /* A missing descriptor must not suppress a build handoff. */ }
  if (other) lines.push(`Another pending handoff exists at ${other}. Check which task is current before proceeding. Keep unrelated notes intact.`);
  return lines.join('\n');
}

const harness = harnessOf();
contextFor(harness)
  .then((text) => (text ? replySessionContext(harness, text) : replyNothing(harness)))
  .catch(() => replyNothing(harness));
