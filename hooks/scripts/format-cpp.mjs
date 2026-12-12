#!/usr/bin/env node
/**
 * PostToolUse hook: runs clang-format on each edited C++ file when the project has a .clang-format.
 * Never fails. Usage: format-cpp.mjs [--harness codex|antigravity]
 */
import path from 'node:path';
import { harnessOf, readEvent, replyNothing } from './lib/harness.mjs';
import { shouldFormat, findClangFormatConfig, formatFile } from './lib/format.mjs';

const harness = harnessOf();
try {
  const event = readEvent(harness);
  for (const call of event.calls) {
    const file = call.tool_input.file_path;
    if (call.tool_name === 'Delete' || !shouldFormat(file)) continue;
    const absolute = path.resolve(event.projectDir, file);
    if (findClangFormatConfig(path.dirname(absolute), event.projectDir)) formatFile(absolute);
  }
} catch {
  // Formatting is a convenience; never fail the edit.
}
replyNothing(harness);
