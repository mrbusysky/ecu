import assert from 'node:assert/strict';
import fs from 'node:fs';
import { archiveName } from './metadata.mjs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { npmCommand } from '../cli/registry.mjs';
import { digest, readJson, snapshot } from '../cli/files.mjs';
import { PACKAGE } from '../cli/version.mjs';
import { portable } from '../cli/targets.mjs';
import { nativeTargets, nativePaths } from '../cli/native.mjs';
import { releaseReadme } from './pack.mjs';

const v = readJson('package.json').version;
const dir = path.resolve(process.argv[2] ?? 'dist');
const archive = path.join(dir, archiveName(v));
const hash = digest(fs.readFileSync(archive));
assert.equal(fs.readFileSync(path.join(dir, 'SHA256SUMS'), 'utf8'), hash + '  ' + path.basename(archive) + '\n');
if (process.env.ARCHIVE_SHA) assert.equal(hash, process.env.ARCHIVE_SHA);
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ecu lifecycle '));
const env = {
  ...process.env,
  HOME: home,
  USERPROFILE: home,
  CODEX_HOME: path.join(home, '.codex'),
  CLAUDE_CONFIG_DIR: path.join(home, '.claude'),
  npm_config_cache: path.join(home, '.npm'),
};
function run(cmd, args) {
  const result = spawnSync(cmd, args, { env, cwd: home, encoding: 'utf8', windowsHide: true, timeout: 90000 });
  assert.equal(result.status, 0, result.stderr + result.stdout);
  return result.stdout;
}
try {
  fs.writeFileSync(path.join(home, 'package.json'), '{"private":true}');
  const [cmd, ...prefix] = npmCommand();
  run(cmd, [
    ...prefix,
    'install',
    archive,
    '--offline',
    '--ignore-scripts',
    '--no-audit',
    '--no-fund',
    '--prefix',
    home,
  ]);
  const installed = path.join(home, 'node_modules', PACKAGE);
  const bin = path.join(home, 'node_modules/.bin', process.platform === 'win32' ? 'ecu.cmd' : 'ecu');
  assert.ok(fs.existsSync(bin));
  assert.equal(readJson(path.join(installed, 'package.json')).version, v);
  assert.equal(
    fs.readFileSync(path.join(installed, 'README.md'), 'utf8'),
    releaseReadme(fs.readFileSync('README.md', 'utf8'), v),
  );
  // Exercise the actual npm bin mapping as well as the underlying JavaScript file.
  const viaBin = run(cmd, [
    ...prefix,
    'exec',
    '--offline',
    '--yes=false',
    '--',
    'ecu',
    'status',
    '--offline',
    '--json',
  ]);
  assert.equal(JSON.parse(viaBin).installed, null);
  const cli = (...args) =>
    JSON.parse(run(process.execPath, [path.join(installed, 'cli/ecu.mjs'), ...args, '--offline', '--json']));
  assert.ok(cli('setup', '--target', 'all', '--dry-run').dryRun);
  assert.ok(!fs.existsSync(path.join(home, '.ecu')));
  assert.equal(cli('install', '--target', 'all').version, v);
  assert.deepEqual(cli('update').changes, []);
  assert.deepEqual(cli('doctor').problems, []);
  const file = path.join(home, '.ecu/current/LICENSE');
  const personal = path.join(home, '.ecu/current/local.txt');
  fs.writeFileSync(personal, 'keep');
  fs.unlinkSync(file);
  assert.deepEqual(cli('repair').changes, ['current/LICENSE']);
  const localHook = path.join(home, '.ecu/current/hooks/scripts/session-start.mjs');
  fs.writeFileSync(localHook, 'modified');
  assert.equal(cli('status').problems.length, 1);
  assert.ok(cli('repair', '--replace-modified').changes.includes('current/hooks/scripts/session-start.mjs'));
  cli('setup', '--target', 'codex');
  assert.equal(cli('rollback').targets.length, 3);
  cli('uninstall');
  assert.equal(cli('status').installed, null);
  assert.equal(fs.readFileSync(personal, 'utf8'), 'keep');
  assert.ok(!fs.existsSync(file));
  assert.equal(cli('migrate', '--from', installed, '--target', 'all').version, v);
  assert.equal(cli('status').source, 'migration');
  cli('uninstall');
  const project = path.join(home, 'Game project');
  fs.mkdirSync(project);
  const scoped = (...args) => cli(...args, '--project', project);
  const preview = scoped('install', '--target', 'portable', '--dry-run');
  assert.deepEqual(preview.targets, portable);
  assert.deepEqual(preview.clientCommands, []);
  assert.deepEqual(fs.readdirSync(project), []);
  assert.deepEqual(scoped('install', '--target', 'portable').changes, preview.changes);
  const report = scoped('status');
  assert.deepEqual(report.problems, []);
  assert.equal(cli('status').installed, null);
  for (const id of preview.targets) {
    const skill = path.join(report.skillRoots[id], 'ecu-doctor/SKILL.md');
    assert.ok(fs.readFileSync(skill, 'utf8').includes('name: ecu-doctor'));
  }
  // Compare the installed archive with the checkout, including generated helper paths.
  const descriptor = path.join(project, 'Demo.uproject');
  fs.writeFileSync(descriptor, JSON.stringify({ FileVersion: 3, EngineAssociation: '5.9', Modules: [] }));
  const unreal = (command, ...flags) => scoped(command, '--unreal', ...flags);
  const expected = snapshot(process.cwd(), ['unreal']).files;
  const proposed = unreal('install', '--dry-run');
  const keys = Object.keys(expected).sort();
  assert.deepEqual([...proposed.changes].sort(), keys);
  assert.ok(!fs.existsSync(path.join(project, 'Skills', 'ECU')));
  assert.deepEqual(unreal('install').changes, proposed.changes);
  const { unrealSkills } = unreal('doctor');
  assert.equal(unrealSkills.source, 'package');
  assert.equal(unrealSkills.matchedFiles, proposed.changes.length);
  assert.equal(unrealSkills.expectedDoctorKey, '/Skills/Project/ECU/ecu-doctor');
  for (const [key, content] of Object.entries(expected)) {
    assert.ok(fs.readFileSync(path.join(project, key)).equals(Buffer.from(content, 'base64')), key);
  }
  const helper = 'Skills/ECU/ecu-unreal-standards/scripts/ue-env.mjs';
  fs.unlinkSync(path.join(project, helper));
  assert.deepEqual(unreal('repair').changes, [helper]);
  assert.deepEqual(unreal('uninstall').changes.sort(), keys);
  const retained = scoped('status');
  assert.deepEqual(retained.targets, report.targets);
  assert.deepEqual(retained.problems, []);
  unreal('rollback');
  scoped('uninstall');
  assert.equal(scoped('status').installed, null);
  assert.equal(unreal('doctor').unrealSkills.sourceHash, unrealSkills.sourceHash);
  unreal('uninstall');
  const native = scoped('install', '--target', nativeTargets.join(','), '--native');
  assert.deepEqual(native.native, nativeTargets);
  for (const id of nativeTargets) {
    for (const file of nativePaths(id)) assert.ok(fs.existsSync(path.join(project, file)), file);
  }
  assert.deepEqual(scoped('doctor').problems, []);
  scoped('uninstall');
  process.stdout.write('Verified packaged ECU ' + v + ' on ' + process.platform + '\n');
} finally {
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 4 });
}
