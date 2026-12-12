/** Builds editor command lines and reads automation test reports. */
import fs from 'node:fs';

const TEST_FILTER = /^[A-Za-z0-9_.+]+$/;
const STANDARD_TEST_FLAGS = ['-unattended', '-nopause', '-NullRHI', '-nosplash', '-log'];

/** Test filters go into the editor's command line, so only names, dots and '+' are allowed. */
export function validateTestFilter(filter) {
  if (typeof filter !== 'string' || !TEST_FILTER.test(filter)) {
    throw new Error(`Invalid test filter "${filter}". Use test-name parts, dots and '+' only, e.g. MyTool or MyTool.Editor+Other.`);
  }
  return filter;
}

/**
 * Arguments for a headless test run. On Windows they are joined verbatim into the command line, so
 * values carry their own quotes; elsewhere each value is its own argument.
 */
export function buildTestArgs({ uproject, filter, reportDir, platform }) {
  validateTestFilter(filter);
  const quote = (value) => (platform === 'win32' ? `"${value}"` : value);
  return [
    quote(uproject),
    `-ExecCmds=${quote(`Automation RunTests ${filter}`)}`,
    `-TestExit=${quote('Automation Test Queue Empty')}`,
    `-ReportExportPath=${quote(reportDir)}`,
    ...STANDARD_TEST_FLAGS,
  ];
}

/**
 * How to spawn a headless test run. On Windows the command line is passed verbatim (so -ExecCmds
 * keeps its quotes), which means Node no longer quotes the program path: argv0 carries the quotes,
 * or Unreal would read "Files\Epic Games\..." as its first argument.
 */
export function buildTestSpawn({ editorCmd, uproject, filter, reportDir, platform }) {
  const isWindows = platform === 'win32';
  const options = { windowsVerbatimArguments: isWindows };
  if (isWindows) options.argv0 = `"${editorCmd}"`;
  return { command: editorCmd, args: buildTestArgs({ uproject, filter, reportDir, platform }), options };
}

function firstError(entries) {
  if (!Array.isArray(entries)) return null;
  const error = entries.find((entry) => entry?.event?.type === 'Error');
  return error ? String(error.event.message ?? '') : null;
}

/** Counts and per-test results from an automation report's index.json content. */
export function summarizeReport(report) {
  const tests = Array.isArray(report?.tests) ? report.tests : [];
  const rows = tests.map((entry) => ({
    name: entry.fullTestPath ?? entry.testDisplayName ?? '(unnamed)',
    state: entry.state ?? 'Unknown',
    firstError: firstError(entry.entries),
  }));
  return {
    passed: rows.filter((row) => row.state === 'Success').length,
    failed: rows.filter((row) => row.state === 'Fail').length,
    notRun: rows.filter((row) => row.state !== 'Success' && row.state !== 'Fail').length,
    tests: rows,
  };
}

/** Reads index.json, which Unreal may write as UTF-8 (with or without BOM) or UTF-16. Null if missing or unreadable. */
export function readReportFile(file) {
  if (!fs.existsSync(file)) return null;
  const bytes = fs.readFileSync(file);
  const isUtf16 = bytes[0] === 0xff && bytes[1] === 0xfe;
  const text = (isUtf16 ? bytes.toString('utf16le') : bytes.toString('utf8')).replace(/^﻿/, '');
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
