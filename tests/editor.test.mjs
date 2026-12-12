import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validateTestFilter, buildTestArgs, summarizeReport } from '../scripts/lib/editor.mjs';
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

/** A fake engine whose "editor" is a shell script, so the scripts run end to end on Linux. */
function fakeEngine(t, editorScript) {
  const engine = makeTempDir('ue-engine-');
  t.after(() => removeDir(engine));
  fs.mkdirSync(path.join(engine, 'Engine', 'Build'), { recursive: true });
  fs.writeFileSync(path.join(engine, 'Engine', 'Build', 'Build.version'), '{}');
  const binDir = path.join(engine, 'Engine', 'Binaries', 'Linux');
  fs.mkdirSync(binDir, { recursive: true });
  for (const name of ['UnrealEditor-Cmd', 'UnrealEditor']) {
    fs.writeFileSync(path.join(binDir, name), editorScript);
    fs.chmodSync(path.join(binDir, name), 0o755);
  }
  return engine;
}

const FAKE_TEST_RUN = `#!/bin/sh
for arg in "$@"; do
  case "$arg" in -ReportExportPath=*) dir="\${arg#-ReportExportPath=}";; esac
done
mkdir -p "$dir"
printf '{"tests":[{"fullTestPath":"MyTool.A","state":"Success"},{"fullTestPath":"MyTool.B","state":"Fail","entries":[{"event":{"type":"Error","message":"boom"}}]}]}' > "$dir/index.json"
`;

function runScript(script, args, env) {
  return spawnSync(process.execPath, [path.join(ROOT, script), ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
}

test('run-tests runs the editor headless and reports each test', (t) => {
  if (process.platform === 'win32') {
    t.skip('the fake editor is a shell script');
    return;
  }
  const engine = fakeEngine(t, FAKE_TEST_RUN);
  const project = makeTempDir();
  t.after(() => removeDir(project));
  makeUnrealProject(project);
  const result = runScript('scripts/run-tests.mjs', ['--project', project, '--filter', 'MyTool'], { UE_ENGINE_DIR: engine });
  assert.equal(result.status, 1, 'a failing test makes the script fail');
  const report = JSON.parse(result.stdout);
  assert.equal(report.passed, 1);
  assert.equal(report.failed, 1);
  assert.equal(report.tests[1].firstError, 'boom');
});

test('run-tests --dry-run prints the command without running it', (t) => {
  const engine = fakeEngine(t, '#!/bin/sh\nexit 3\n');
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
  if (process.platform === 'win32') {
    t.skip('the fake editor is a shell script');
    return;
  }
  const marker = path.join(makeTempDir(), 'opened.txt');
  t.after(() => removeDir(path.dirname(marker)));
  const engine = fakeEngine(t, `#!/bin/sh\necho "$1" > "${marker}"\n`);
  const project = makeTempDir();
  t.after(() => removeDir(project));
  makeUnrealProject(project);
  const result = runScript('scripts/open-editor.mjs', ['--project', project], { UE_ENGINE_DIR: engine });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).started, true);
  for (let i = 0; i < 50 && !fs.existsSync(marker); i += 1) await new Promise((r) => setTimeout(r, 20));
  assert.equal(fs.readFileSync(marker, 'utf8').trim(), path.join(project, 'Demo.uproject'));
});

test('open-editor refuses when the editor program is missing', (t) => {
  const engine = makeTempDir('ue-engine-');
  t.after(() => removeDir(engine));
  fs.mkdirSync(path.join(engine, 'Engine', 'Build'), { recursive: true });
  fs.writeFileSync(path.join(engine, 'Engine', 'Build', 'Build.version'), '{}');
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
  const engine = fakeEngine(t, '#!/bin/sh\nexit 0\n');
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
  if (process.platform === 'win32') {
    t.skip('uses Unix file permissions');
    return;
  }
  const engine = fakeEngine(t, '#!/bin/sh\nexit 0\n');
  fs.chmodSync(path.join(engine, 'Engine', 'Binaries', 'Linux', 'UnrealEditor'), 0o644);
  const project = makeTempDir();
  t.after(() => removeDir(project));
  makeUnrealProject(project);
  const result = runScript('scripts/open-editor.mjs', ['--project', project], { UE_ENGINE_DIR: engine });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /could not start/i);
});
