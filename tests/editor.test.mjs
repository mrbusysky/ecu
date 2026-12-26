import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validateTestFilter, buildTestArgs, summarizeReport } from '../scripts/lib/editor.mjs';
import { engineTools } from '../scripts/lib/engine.mjs';
import { makeTempDir, makeUnrealProject, removeDir } from './helpers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('accepts test filters made of names, dots and plus signs only', () => {
  assert.equal(validateTestFilter('MyTool'), 'MyTool');
  assert.equal(validateTestFilter('MyTool.Editor.Naming+Other'), 'MyTool.Editor.Naming+Other');
  for (const bad of ['', 'My Tool', 'MyTool"; Quit', 'a&b', undefined]) {
    assert.throws(() => validateTestFilter(bad), /filter/i, String(bad));
  }
});

test('Windows arguments keep -ExecCmds quoted for the editor command line', () => {
  const args = buildTestArgs({
    uproject: 'C:\\My Game\\Game.uproject',
    filter: 'MyTool',
    reportDir: 'C:\\Temp\\r',
    platform: 'win32',
  });
  assert.deepEqual(args.slice(0, 4), [
    '"C:\\My Game\\Game.uproject"',
    '-ExecCmds="Automation RunTests MyTool"',
    '-TestExit="Automation Test Queue Empty"',
    '-ReportExportPath="C:\\Temp\\r"',
  ]);
  assert.ok(args.includes('-NullRHI'));
});

test('Linux and macOS arguments are passed one value per argument', () => {
  const args = buildTestArgs({ uproject: '/g/Game.uproject', filter: 'MyTool', reportDir: '/tmp/r', platform: 'linux' });
  assert.deepEqual(args.slice(0, 4), [
    '/g/Game.uproject',
    '-ExecCmds=Automation RunTests MyTool',
    '-TestExit=Automation Test Queue Empty',
    '-ReportExportPath=/tmp/r',
  ]);
});

test('summarizes an automation report', () => {
  const summary = summarizeReport({
    tests: [
      { fullTestPath: 'MyTool.A', state: 'Success', entries: [] },
      {
        fullTestPath: 'MyTool.B',
        state: 'Fail',
        entries: [{ event: { type: 'Info', message: 'x' } }, { event: { type: 'Error', message: 'Expected 1, was 2' } }],
      },
      { fullTestPath: 'MyTool.C', state: 'NotRun' },
    ],
  });
  assert.equal(summary.passed, 1);
  assert.equal(summary.failed, 1);
  assert.equal(summary.notRun, 1);
  assert.equal(summary.tests[1].firstError, 'Expected 1, was 2');
});

test('treats a missing or odd report as nothing run', () => {
  assert.deepEqual(summarizeReport(null), { passed: 0, failed: 0, notRun: 0, tests: [] });
  assert.deepEqual(summarizeReport({ tests: 'nope' }), { passed: 0, failed: 0, notRun: 0, tests: [] });
});

/** Use the platform's editor layout. Keep the fake process and all reports in a disposable tree. */
function fakeEngine(t) {
  const engine = makeTempDir('ue-engine-');
  t.after(() => fs.rmSync(engine, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 }));
  fs.mkdirSync(path.join(engine, 'Engine', 'Build'), { recursive: true });
  fs.writeFileSync(path.join(engine, 'Engine', 'Build', 'Build.version'), '{"MajorVersion":5,"MinorVersion":9}');
  return engine;
}

// Node executes the test fixture before the descriptor, without a shell or an Unreal install.
function fakeProgram(engine, tool, source) {
  const exe = engineTools(engine, process.platform)[tool];
  fs.mkdirSync(path.dirname(exe), { recursive: true });
  if (process.platform === 'win32') fs.copyFileSync(process.execPath, exe);
  else fs.symlinkSync(process.execPath, exe);
  const fixture = path.join(engine, 'fake-editor.cjs');
  fs.writeFileSync(fixture, [
    "if (process.argv[1]?.endsWith('.uproject')) {",
    "  const fs = require('node:fs');",
    "  const path = require('node:path');",
    "  const dir = process.argv.find((a) => a.startsWith('-ReportExportPath='))?.slice(18);",
    "  if (dir) fs.mkdirSync(dir, { recursive: true });",
    source,
    '  process.exit(0);',
    '}',
  ].join('\n'));
  return { UE_ENGINE_DIR: engine, NODE_OPTIONS: '--require="' + fixture.replaceAll('\\', '/') + '"' };
}

const FAKE_TEST_RUN = `fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify({ tests: [
  { fullTestPath: 'MyTool.A', state: 'Success' },
  { fullTestPath: 'MyTool.B', state: 'Fail', entries: [{ event: { type: 'Error', message: 'boom' } }] },
] }));`;

function runScript(script, args, env) {
  return spawnSync(process.execPath, [path.join(ROOT, script), ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
}

test('run-tests runs the editor headless and reports each test', (t) => {
  const engine = fakeEngine(t);
  const project = makeTempDir('ecu game ');
  t.after(() => removeDir(project));
  makeUnrealProject(project);
  const result = runScript('scripts/run-tests.mjs',
    ['--project', project, '--filter', 'MyTool', '--report', path.join(engine, 'test report')],
    fakeProgram(engine, 'editorCmd', FAKE_TEST_RUN));
  assert.equal(result.status, 1, 'a failing test makes the script fail');
  const report = JSON.parse(result.stdout);
  assert.equal(report.passed, 1);
  assert.equal(report.failed, 1);
  assert.equal(report.tests[1].firstError, 'boom');
});

test('run-tests --dry-run prints the command without running it', (t) => {
  const engine = fakeEngine(t);
  const project = makeTempDir();
  t.after(() => removeDir(project));
  makeUnrealProject(project);
  const result = runScript('scripts/run-tests.mjs', ['--project', project, '--filter', 'MyTool', '--dry-run'], {
    UE_ENGINE_DIR: engine,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(JSON.parse(result.stdout).args.join(' '), /Automation RunTests MyTool/);
});

test('run-tests explains a missing engine and a bad filter', (t) => {
  const project = makeTempDir();
  t.after(() => removeDir(project));
  makeUnrealProject(project);
  const noEngine = runScript('scripts/run-tests.mjs', ['--project', project, '--filter', 'MyTool'], {
    UE_ENGINE_DIR: path.join(project, 'none'),
  });
  assert.notEqual(noEngine.status, 0);
  assert.match(noEngine.stderr, /Build\.version/);
  const badFilter = runScript('scripts/run-tests.mjs', ['--project', project, '--filter', 'a;b'], {});
  assert.notEqual(badFilter.status, 0);
  assert.match(badFilter.stderr, /filter/i);
});

test('open-editor starts the editor in the background and returns at once', async (t) => {
  const engine = fakeEngine(t);
  const marker = path.join(engine, 'opened.txt');
  const project = makeTempDir('ecu game ');
  t.after(() => removeDir(project));
  const expected = makeUnrealProject(project);
  // On Windows the marker can be visible before the editor writes the project path.
  fs.writeFileSync(marker, '');
  const env = fakeProgram(engine, 'editor', "fs.writeFileSync(path.join(__dirname, 'opened.txt'), process.argv[1]);");
  const result = runScript('scripts/open-editor.mjs', ['--project', project], env);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).started, true);
  const readMarker = () => fs.readFileSync(marker, 'utf8').trim();
  let opened = readMarker();
  for (let i = 0; i < 150 && opened !== expected; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 20));
    opened = readMarker();
  }
  assert.equal(opened, expected);
});

test('open-editor refuses when the editor program is missing', (t) => {
  const engine = makeTempDir('ue-engine-');
  t.after(() => removeDir(engine));
  fs.mkdirSync(path.join(engine, 'Engine', 'Build'), { recursive: true });
  fs.writeFileSync(path.join(engine, 'Engine', 'Build', 'Build.version'), '{"MajorVersion":5,"MinorVersion":9}');
  const project = makeTempDir();
  t.after(() => removeDir(project));
  makeUnrealProject(project);
  const result = runScript('scripts/open-editor.mjs', ['--project', project], { UE_ENGINE_DIR: engine });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /not found/);
});

test('Windows spawn plan quotes the editor path itself (argv0) in verbatim mode', async () => {
  const { buildTestSpawn } = await import('../scripts/lib/editor.mjs');
  const plan = buildTestSpawn({
    editorCmd: 'C:\\Program Files\\Epic Games\\UE_5.9\\Engine\\Binaries\\Win64\\UnrealEditor-Cmd.exe',
    uproject: 'C:\\Game\\Game.uproject',
    filter: 'MyTool',
    reportDir: 'C:\\Temp\\r',
    platform: 'win32',
  });
  assert.equal(plan.options.windowsVerbatimArguments, true);
  assert.equal(plan.options.argv0, '"C:\\Program Files\\Epic Games\\UE_5.9\\Engine\\Binaries\\Win64\\UnrealEditor-Cmd.exe"');
  assert.equal(plan.command, 'C:\\Program Files\\Epic Games\\UE_5.9\\Engine\\Binaries\\Win64\\UnrealEditor-Cmd.exe');
});

test('Linux spawn plan needs no argv0 or verbatim mode', async () => {
  const { buildTestSpawn } = await import('../scripts/lib/editor.mjs');
  const plan = buildTestSpawn({ editorCmd: '/ue/UnrealEditor-Cmd', uproject: '/g/G.uproject', filter: 'X1', reportDir: '/r', platform: 'linux' });
  assert.equal(plan.options.windowsVerbatimArguments, false);
  assert.equal('argv0' in plan.options, false);
});

test('run-tests rejects a timeout that is not a positive whole number', (t) => {
  const engine = fakeEngine(t);
  const project = makeTempDir();
  t.after(() => removeDir(project));
  makeUnrealProject(project);
  for (const bad of ['abc', '0', '-5', '1.5']) {
    const result = runScript('scripts/run-tests.mjs', ['--project', project, '--filter', 'MyTool', '--timeout-min', bad], {
      UE_ENGINE_DIR: engine,
    });
    assert.notEqual(result.status, 0, bad);
    assert.match(result.stderr, /timeout-min/, bad);
  }
});

test('open-editor reports a launch that fails instead of claiming it started', (t) => {
  const engine = fakeEngine(t);
  // Existing directory instead of a program fails to spawn on every platform.
  fs.mkdirSync(engineTools(engine, process.platform).editor, { recursive: true });
  const project = makeTempDir();
  t.after(() => removeDir(project));
  makeUnrealProject(project);
  const result = runScript('scripts/open-editor.mjs', ['--project', project], { UE_ENGINE_DIR: engine });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /could not start/i);
});

test('stale results never make a new run pass and dry runs leave them alone', (t) => {
  const engine = fakeEngine(t);
  makeUnrealProject(engine);
  const report = path.join(engine, 'index.json');
  const previous = JSON.stringify({ tests: [{ state: 'Success' }] });
  fs.writeFileSync(report, previous);
  const args = ['--project', engine, '--filter', 'Demo', '--report', engine];
  const env = { UE_ENGINE_DIR: engine };
  assert.equal(runScript('scripts/run-tests.mjs', [...args, '--dry-run'], env).status, 0);
  const result = runScript('scripts/run-tests.mjs', args, env);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /index.json.*fresh/i);
  assert.equal(fs.readFileSync(report, 'utf8'), previous);
});

test('automation requires a successful process and a complete non-empty result', async () => {
  const { automationResult } = await import('../scripts/lib/editor.mjs');
  const passed = { tests: [{ state: 'Success' }] };
  const ok = { status: 0 };
  assert.equal(automationResult(ok, passed).problem, undefined);
  assert.ok(automationResult(ok, { ...passed, failed: 1 }).problem);
  assert.ok(automationResult(ok, { ...passed, inProcess: 1 }).problem);
  assert.ok(automationResult(ok, { ...passed, notRun: 1 }).problem);
  assert.ok(automationResult(ok, { ...passed, succeeded: 2 }).problem);
  assert.equal(automationResult(ok, { ...passed, succeeded: 0, succeededWithWarnings: 1 }).problem, undefined);
  for (const input of [null, {}, { tests: [] }, { tests: [null] },
    { tests: [{ state: 'Fail' }] }, { tests: [{ state: 'Success' }, { state: 'NotRun' }] }]) {
    assert.ok(automationResult(ok, input).problem);
  }
  assert.match(automationResult({ status: 1 }, passed).problem, /exit/i);
  assert.match(automationResult({ status: null, signal: 'SIGKILL' }, passed).problem, /SIGKILL/);
  const timed = automationResult({ status: null, error: { code: 'ETIMEDOUT' } }, passed);
  assert.equal(timed.timedOut, true);
  assert.match(timed.problem, /timed out/i);
  assert.match(automationResult({ status: null, error: { code: 'ENOENT' } }, null).problem, /ENOENT/);
});

test('an explicit manifest rejects incomplete, duplicate, unnamed and unrelated successes', async () => {
  const { automationResult } = await import('../scripts/lib/editor.mjs');
  const check = (names) => automationResult({ status: 0 }, {
    tests: names.map(fullTestPath => ({ state: 'Success', fullTestPath, testDisplayName: 'Demo.A' })),
    succeeded: names.length,
  }, ['Demo.A', 'Demo.B']);
  assert.equal(check(['Demo.B', 'Demo.A']).problem, undefined);
  assert.deepEqual(check(['Demo.A']).coverage.missing, ['Demo.B']);
  assert.deepEqual(check(['Demo.A', 'Demo.A']).coverage.duplicates, ['Demo.A']);
  assert.deepEqual(check(['Demo.A', 'Other']).coverage.unexpected, ['Other']);
  for (const names of [['Demo.A'], ['Demo.A', 'Demo.A'], ['Other'], [undefined, 'Demo.B'], ['Demo.A', 'Demo.B', 'Demo.C']]) {
    assert.ok(check(names).problem);
  }
  const suite = Array.from({ length: 19 }, (_, i) => 'Demo.Test' + i);
  const tests = suite.slice(0, 4).map(fullTestPath => ({ state: 'Success', fullTestPath }));
  const subset = automationResult({ status: 0 }, { succeeded: 4, tests }, suite);
  assert.ok(subset.problem);
  assert.equal(subset.coverage.missing.length, 15);
  assert.ok(automationResult({ status: 7 }, { tests }, suite.slice(0, 4)).problem);
  assert.ok(automationResult({ status: 0 }, { tests, succeeded: 3.5, succeededWithWarnings: 0.5 }, suite.slice(0, 4)).problem);
});

test('success with an error event or a nonzero error count is contradictory evidence', async () => {
  const { automationResult } = await import('../scripts/lib/editor.mjs');
  const row = { fullTestPath: 'Demo.One', state: 'Success' };
  for (const evidence of [{ entries: [{ event: { type: 'Error', message: 'unexpected' } }] }, { errors: 1 }]) {
    const report = { tests: [{ ...row, ...evidence }], succeeded: 1 };
    assert.match(automationResult({ status: 0 }, report, ['Demo.One']).problem ?? '', /error/i);
  }
  const event = { type: 'Warning', message: 'Directory watcher failed. Error: The system cannot find the file specified.' };
  const warnings = { tests: [{ ...row, warnings: 1, errors: 0, entries: [{ event }] }], succeeded: 0, succeededWithWarnings: 1 };
  assert.equal(automationResult({ status: 0 }, warnings, ['Demo.One']).problem, undefined);
  event.type = 'Error';
  assert.match(automationResult({ status: 0 }, warnings, ['Demo.One']).problem ?? '', /error/i);
});

test('test previews reject misspelled manifest options and ambiguous project folders', (t) => {
  const engine = fakeEngine(t);
  const project = makeUnrealProject(engine);
  const env = { UE_ENGINE_DIR: engine };
  const preview = (where, ...args) => runScript('scripts/run-tests.mjs',
    ['--project', where, '--filter', 'Demo', '--dry-run', ...args], env);
  assert.match(preview(project, '--expect', 'list.json').stderr, /--expect/);
  makeUnrealProject(engine, { name: 'Second' });
  assert.match(preview(engine).stderr, /multiple|ambiguous/i);
  assert.equal(preview(project).status, 0);
});

test('run-tests validates --expected before launch and checks full test paths against it', (t) => {
  const engine = fakeEngine(t);
  makeUnrealProject(engine);
  const manifest = path.join(engine, 'expected tests.json');
  const env = fakeProgram(engine, 'editorCmd', FAKE_TEST_RUN.replace("state: 'Fail'", "state: 'Success'").replace("type: 'Error'", "type: 'Info'"));
  const run = (dir) => runScript('scripts/run-tests.mjs', [
    '--project', engine, '--filter', 'MyTool', '--report', path.join(engine, dir), '--expected', manifest,
  ], env);
  for (const data of ['bad', 'null', '{}', '[]', '[42]', '["  "]', '["A","A"]']) {
    fs.writeFileSync(manifest, data);
    assert.match(run('invalid').stderr, /expected/i);
    assert.equal(fs.existsSync(path.join(engine, 'invalid')), false);
  }
  fs.writeFileSync(manifest, JSON.stringify(['MyTool.A', 'MyTool.B', 'MyTool.C']));
  const partial = run('partial');
  assert.equal(partial.status, 1);
  assert.deepEqual(JSON.parse(partial.stdout).coverage.missing, ['MyTool.C']);
  fs.writeFileSync(manifest, JSON.stringify(['MyTool.B', 'MyTool.A']));
  const result = run('full');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).passed, 2);
});
