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
    name: entry?.fullTestPath ?? entry?.testDisplayName ?? '(unnamed)',
    state: entry?.state ?? 'Unknown',
    firstError: firstError(entry?.entries),
  }));
  return {
    passed: rows.filter((row) => row.state === 'Success').length,
    failed: rows.filter((row) => row.state === 'Fail').length,
    notRun: rows.filter((row) => row.state !== 'Success' && row.state !== 'Fail').length,
    tests: rows,
  };
}

export function validateExpected(names) {
  if (!Array.isArray(names) || names.length === 0 ||
      names.some(name => typeof name !== 'string' || !name || name.trim() !== name || /[\r\n\0]/.test(name)) ||
      new Set(names).size !== names.length) {
    throw new Error('--expected requires a readable JSON array of distinct, non-empty full test paths.');
  }
  return names;
}

// The display name alone can refer to a different suite. Match only full paths.
function comparePaths(report, names) {
  const expected = new Set(validateExpected(names));
  const seen = new Set();
  const duplicates = new Set();
  const unexpected = [];
  for (const test of Array.isArray(report?.tests) ? report.tests : []) {
    const name = test?.fullTestPath;
    if (!expected.has(name)) unexpected.push(typeof name === 'string' ? name : '(unnamed)');
    if (seen.has(name)) duplicates.add(name);
    seen.add(name);
  }
  return { missing: names.filter(name => !seen.has(name)), duplicates: [...duplicates], unexpected };
}

function inconsistentTotals(report, passed) {
  const fields = ['succeeded', 'succeededWithWarnings', 'failed', 'notRun', 'inProcess'];
  for (const field of fields) {
    const value = report[field];
    if (value !== undefined && (!Number.isSafeInteger(value) || value < 0)) return true;
  }
  if (report.failed || report.notRun || report.inProcess) return true;
  const warnings = report.succeededWithWarnings ?? 0;
  return report.succeeded === undefined ? warnings > passed : report.succeeded + warnings !== passed;
}

/** A report may be partial even when the editor exits normally, or outlive a crashed editor. */
export function automationResult(run, report, expected) {
  const counts = summarizeReport(report);
  const coverage = expected === undefined ? undefined : comparePaths(report, expected);
  const timedOut = run.error?.code === 'ETIMEDOUT';
  let problem;
  if (timedOut) problem = 'Editor timed out. Check the project log before retrying.';
  else if (run.error) problem = `Editor launch failed: ${run.error.code ?? run.error.message}.`;
  else if (run.signal) problem = `Editor terminated by ${run.signal}.`;
  else if (run.status !== 0) problem = `Editor exited with status ${run.status}.`;
  else if (!report) problem = 'Missing or unreadable automation report.';
  else if (!counts.tests.length) problem = 'No tests reported. Check the filter and loaded modules.';
  else if (counts.failed) problem = `${counts.failed} automation test(s) failed.`;
  else if (counts.notRun) problem = `${counts.notRun} test(s) did not finish successfully.`;
  else if (counts.tests.some(row => row.firstError !== null) ||
      report.tests.some(test => test.errors !== undefined && test.errors !== 0)) {
    problem = 'Automation tests marked successful contain error evidence.';
  }
  else if (inconsistentTotals(report, counts.passed)) {
    problem = 'Automation report totals disagree with the completed tests.';
  }
  if (!problem && coverage && Object.values(coverage).some(paths => paths.length)) {
    problem = 'Reported test paths do not match the expected tests exactly once.';
  }
  return { ...counts, editorExitCode: run.status, timedOut, problem, ...(coverage && { coverage }) };
}

/** Reads index.json, which Unreal may write as UTF-8 (with or without BOM) or UTF-16. Null if missing or unreadable. */
export function readReportFile(file) {
  try {
    const bytes = fs.readFileSync(file);
    const isUtf16 = bytes[0] === 0xff && bytes[1] === 0xfe;
    return JSON.parse(bytes.toString(isUtf16 ? 'utf16le' : 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return null;
  }
}
