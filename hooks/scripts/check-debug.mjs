#!/usr/bin/env node
/**
 * Stop hook, run once per stop (not again while the agent is already continuing) inside an Unreal
 * project, over the lines the agent added since it first edited each file this session (never the
 * user's earlier lines). Usage: check-debug.mjs [--harness codex|antigravity]
 * - debug output (LogTemp, AddOnScreenDebugMessage, DrawDebug*, printf...): the agent must remove it
 *   or mark it `// ecu:allow-debug` (decision: block);
 * - size limits from the coding standard (files over 800 code lines, touched functions over 50):
 *   a warning (additionalContext). New or newly-too-big code is split before finishing; code that
 *   was already too big before the session is only mentioned, and the agent asks before splitting it;
 * - module dependencies, when a Build.cs, .uplugin or .uproject changed: problems the session added
 *   (Runtime → Editor, cycles, missing plugin entries). CRITICAL and HIGH block; others are a warning.
 */
import path from 'node:path';
import { harnessOf, readEvent, replyStop } from './lib/harness.mjs';
import { findDebugLeftovers } from './lib/debug-check.mjs';
import { sessionFiles, dataDirOf } from './lib/session-files.mjs';
import { sizeIssues, LIMITS } from './lib/size-check.mjs';
import { newModuleProblems } from './lib/module-changes.mjs';
import { findUProject } from '../../scripts/lib/uproject.mjs';

const MAX_LISTED = 15;
const CPP_FILE = /\.(h|hpp|cpp|inl)$/i;
const BLOCKING = new Set(['CRITICAL', 'HIGH']);

function listed(items, describe) {
  const lines = items.slice(0, MAX_LISTED).map(describe);
  return items.length > MAX_LISTED ? [...lines, `- ...and ${items.length - MAX_LISTED} more`] : lines;
}

function debugMessage(hits, shown) {
  return [
    'ECU found debug output in C++ lines added during this session:',
    ...listed(hits, (hit) => `- ${shown(hit.file)}:${hit.line} ${hit.pattern}: ${hit.text}`),
    'If you added them, remove them or use the module log category. If the user wrote them, or a line is meant to stay, leave it and add `// ecu:allow-debug` to it, or mention it in your reply.',
  ].join('\n');
}

function describeSize(issue, shown) {
  const where = issue.kind === 'file' ? shown(issue.file) : `${shown(issue.file)}:${issue.line} ${issue.name}`;
  const limit = issue.kind === 'file' ? LIMITS.fileLines : LIMITS.functionLines;
  return `- ${where}: about ${issue.lines} code lines (limit ${limit}).`;
}

function sizeMessage(issues, shown) {
  const fresh = issues.filter((issue) => !issue.preexisting);
  const old = issues.filter((issue) => issue.preexisting);
  const parts = ['ECU size check (coding standard, section 19) on code you changed this session:'];
  if (fresh.length > 0) {
    parts.push(...listed(fresh, (issue) => describeSize(issue, shown)));
    parts.push('Split these before finishing (files by feature, functions into well-named helpers), or say in your reply why the size is justified.');
  }
  if (old.length > 0) {
    parts.push('These were already over the limit before this session, and grew:');
    parts.push(...listed(old, (issue) => describeSize(issue, shown)));
    parts.push('Mention them in your reply, and ask the user before splitting them. Do not start that refactor on your own.');
  }
  return parts.join('\n');
}

function moduleMessage(problems, shown) {
  return [
    'ECU module check (modularity.md) found dependency problems added during this session:',
    ...listed(problems, (p) => `- ${p.severity}: ${p.message}${p.file ? ` (${shown(p.file)}${p.line ? `:${p.line}` : ''})` : ''}`),
    'Fix the CRITICAL and HIGH ones before finishing. If one is intended, say why in your reply.',
  ].join('\n');
}

function collect(files) {
  const added = Object.fromEntries(files.filter((f) => f.added.length > 0).map((f) => [f.file, f.added]));
  const hits = findDebugLeftovers(added);
  const issues = files
    .filter((f) => f.added.length > 0)
    .flatMap((f) => sizeIssues({ file: f.file, text: f.now, before: f.before, addedLines: f.added }));
  return { hits, issues };
}

function main(harness) {
  const event = readEvent(harness);
  if (event.stopHookActive || !event.sessionId) return { blocking: [], advisory: [] };
  const uproject = findUProject(event.projectDir);
  if (!uproject) return { blocking: [], advisory: [] };
  const projectDir = path.dirname(uproject);
  const shown = (file) => path.relative(projectDir, file).split(path.sep).join('/');
  const files = sessionFiles({ dataDir: dataDirOf(), sessionId: event.sessionId });
  return findings(files, projectDir, shown);
}

/** Messages that make the agent continue (blocking) and messages it only sees (advisory). */
function findings(files, projectDir, shown) {
  const { hits, issues } = collect(files.filter((f) => CPP_FILE.test(f.file)));
  const moduleProblems = newModuleProblems(projectDir, files);
  const blocking = [];
  const advisory = [];
  if (hits.length > 0) blocking.push(debugMessage(hits, shown));
  if (moduleProblems.length > 0) {
    const serious = moduleProblems.some((p) => BLOCKING.has(p.severity));
    (serious ? blocking : advisory).push(moduleMessage(moduleProblems, shown));
  }
  if (issues.length > 0) advisory.push(sizeMessage(issues, shown));
  return { blocking, advisory };
}

const harness = harnessOf();
let result = { blocking: [], advisory: [] };
try {
  result = main(harness);
} catch {
  // Never stop the agent from finishing because this check failed.
}
replyStop(harness, result);
