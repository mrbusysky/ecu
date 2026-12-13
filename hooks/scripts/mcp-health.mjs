#!/usr/bin/env node
/**
 * PreToolUse hook for Unreal MCP tools: if nothing is listening at the editor's MCP address, the
 * editor is closed, so the call is stopped at once instead of failing slowly or being retried.
 * A slow or unclear answer lets the call through, and so does in-editor mode (the editor is running
 * and gives the session its tools itself). Usage: mcp-health.mjs [--harness codex|antigravity]
 */
import path from 'node:path';
import { harnessOf, readEvent, replyDeny, replyAllow } from './lib/harness.mjs';
import { probeServer, shownUrl } from './lib/session.mjs';
import { findUProject, readUnrealMcpConfig } from '../../scripts/lib/uproject.mjs';
import { readSessionHost, dataDirOf } from './lib/session-files.mjs';

const UNREAL_MCP_SERVER = 'unreal-mcp';
const PROBE_TIMEOUT_MS = 1500;

async function check(harness) {
  const event = readEvent(harness);
  if (!String(event.mcpServer ?? '').includes(UNREAL_MCP_SERVER)) return null;
  if (event.sessionId && readSessionHost({ dataDir: dataDirOf(), sessionId: event.sessionId }) === true) return null;
  const uproject = findUProject(event.projectDir);
  if (!uproject) return null;
  const { url } = readUnrealMcpConfig(path.dirname(uproject), { harness });
  if ((await probeServer(url, { timeoutMs: PROBE_TIMEOUT_MS })) !== 'down') return null;
  return `The Unreal Editor isn't running: nothing is listening at ${shownUrl(url)}. Don't retry this call. ` +
    'Tell the user, or open the editor with the open-editor script and wait for the MCP to answer, as the unreal-mcp skill says.';
}

const harness = harnessOf();
check(harness)
  .then((reason) => (reason ? replyDeny(harness, reason) : replyAllow(harness)))
  .catch(() => replyAllow(harness));
