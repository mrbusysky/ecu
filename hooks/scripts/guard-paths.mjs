#!/usr/bin/env node
/**
 * PreToolUse hook for file edits: blocks edits to generated Unreal folders and engine installs, and
 * edits that turn compiler warnings or lint checks off. For edits it allows, it remembers each C++
 * and module file as it was, for the checks when the agent finishes. A Codex patch can touch several
 * files; one blocked file blocks the whole patch. Usage: guard-paths.mjs [--harness codex|antigravity]
 */
import { harnessOf, readEvent, replyDeny, replyAllow } from './lib/harness.mjs';
import { checkPath } from './lib/guard.mjs';
import { checkWeakening } from './lib/config-guard.mjs';
import { snapshotBeforeEdit, dataDirOf } from './lib/session-files.mjs';

function firstBlock(event) {
  for (const call of event.calls) {
    const file = call.tool_input.file_path;
    const pathCheck = checkPath(file, { projectDir: event.projectDir, cwd: event.cwd, env: process.env });
    if (pathCheck.blocked) return pathCheck;
    const weakening = checkWeakening({ toolName: call.tool_name, toolInput: call.tool_input, env: process.env });
    if (weakening.blocked) return weakening;
  }
  return null;
}

function snapshot(event) {
  if (!event.sessionId) return;
  for (const call of event.calls) {
    try {
      snapshotBeforeEdit({ dataDir: dataDirOf(), sessionId: event.sessionId, file: call.tool_input.file_path });
    } catch {
      // The finish checks are a convenience; never block an edit because a snapshot failed.
    }
  }
}

const harness = harnessOf();
try {
  const event = readEvent(harness);
  const block = firstBlock(event);
  if (block) {
    replyDeny(harness, block.reason);
  } else {
    snapshot(event);
    replyAllow(harness);
  }
} catch {
  replyAllow(harness);
}
