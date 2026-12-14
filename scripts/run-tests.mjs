#!/usr/bin/env node
/**
 * Runs automation tests headless (editor closed) and prints a summary as JSON. Exit code 1 when any
 * test fails, the editor fails or the report is missing, empty or incomplete. Use a fresh report directory.
 * Usage: node run-tests.mjs --filter MyTool [--expected <file.json>] [--project <folder>] [--report <folder>] [--timeout-min 30] [--dry-run]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { runCli, requireArg, optionalArg } from './lib/cli.mjs';
import { describeProject } from './lib/project.mjs';
import { uniqueProject } from './lib/uproject.mjs';
import { validateTestFilter, validateExpected, buildTestSpawn, automationResult, readReportFile } from './lib/editor.mjs';

const DEFAULT_TIMEOUT_MIN = '30';

function projectWithEngine(start) {
  const uproject = uniqueProject(start);
  const project = describeProject(uproject, { uproject, inEditor: true });
  if (!project.tools) throw new Error(project.problem);
  return project;
}

function timeoutMinutes(value) {
  if (!/^[1-9]\d*$/.test(value)) throw new Error(`--timeout-min must be a whole number of minutes above 0, not "${value}".`);
  return Number(value);
}

runCli((args) => {
  const options = ['project', 'filter', 'expected', 'report', 'timeout-min'];
  for (const [key, value] of Object.entries(args)) {
    if (key === 'dry-run' ? value !== true : !options.includes(key) || typeof value !== 'string' || !value)
      throw new Error('Invalid test option --' + key);
  }
  const filter = validateTestFilter(requireArg(args, 'filter', 'node run-tests.mjs --filter MyTool'));
  const timeoutMin = timeoutMinutes(optionalArg(args, 'timeout-min', DEFAULT_TIMEOUT_MIN));
  const expected = args.expected === undefined ? undefined :
    validateExpected(readReportFile(requireArg(args, 'expected', '--expected tests.json')));
  const project = projectWithEngine(args.project);
  const reportDir = path.resolve(optionalArg(args, 'report', path.join(os.tmpdir(), `ecu-tests-${filter}-${Date.now()}`)));
  const plan = buildTestSpawn({
    editorCmd: project.tools.editorCmd,
    uproject: project.uproject,
    filter,
    reportDir,
    platform: process.platform,
  });
  if (args['dry-run']) return { ...plan, reportDir, expected };
  const index = path.join(reportDir, 'index.json');
  if (fs.existsSync(index)) throw new Error(`${index} already exists. Use a fresh --report directory.`);

  const run = spawnSync(plan.command, plan.args, {
    ...plan.options,
    stdio: 'ignore',
    cwd: os.tmpdir(),
    timeout: timeoutMin * 60 * 1000,
    windowsHide: true,
  });
  const summary = { ...automationResult(run, readReportFile(index), expected), reportDir };
  if (summary.problem) {
    process.exitCode = 1;
    summary.problem += ` See Saved/Logs/${project.projectName}.log.`;
  }
  return summary;
});
