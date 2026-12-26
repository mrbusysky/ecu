import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeTempDir, removeDir } from './helpers.mjs';
import { packageResult, smokeResult } from '../scripts/lib/game-package.mjs';
import { parseFrontmatter } from '../scripts/lib/targets/text.mjs';

const read = (file) => fs.readFileSync(new URL('../skills/' + file, import.meta.url), 'utf8');
const packaging = read('unreal-standards/references/build-and-test.md').split('## Game packaging')[1].split('\n## ')[0];

test('Win64 Shipping is explicit and keeps the Development example and Game receipt checks', () => {
  const { data, body } = parseFrontmatter(read('package-game/SKILL.md'));
  assert.equal(data['disable-model-invocation'], true);
  assert.match(data['argument-hint'], /Win64.*Development.*Shipping.*--smoke/);
  assert.match(body, /Shipping.*explicit/i);
  assert.match(packaging, /-platform=Win64 -clientconfig=Development/);
  assert.match(packaging, /-clientconfig=Shipping/);
  assert.match(packaging, /Game.*receipt.*Launch.*stag.*inner/i);
  assert.match(packaging, /BootstrapPackagedGame-Win64-Shipping\.exe.*Development/);
});

test('a quiet Shipping exit cannot verify the map or justify replacing the archived game', () => {
  assert.equal(smokeResult('', 0, '/Game/Maps/Port').verdict, 'incomplete');
  assert.match(packaging, /Shipping.*logging.*compiled out/i);
  assert.match(packaging, /same (?:process|archived executable).*unverified/i);
  assert.match(packaging, /do not.*rebuild.*logging/i);
});

const markers = ['BUILD', 'COOK', 'STAGE', 'PACKAGE', 'ARCHIVE']
  .flatMap((name) => ['STARTED', 'COMPLETED'].map((state) => '********** ' + name + ' COMMAND ' + state + ' **********'));
const success = [...markers, 'BUILD SUCCESSFUL'].join('\n');

test('a failed cook never implies downstream success', () => {
  const bad = packageResult(markers.slice(0, 3).join('\n'), 1);
  assert.equal(bad.verdict, 'failed');
  assert.equal(bad.stages.cook, 'started');
  assert.equal(bad.stages.archive, 'unverified');
  assert.equal(packageResult(success, 0).verdict, 'passed');
  const prebuilt = packageResult(markers.slice(2).concat('BUILD SUCCESSFUL').join('\n'), 0);
  assert.equal(prebuilt.stages.build, 'unverified');
  assert.equal(prebuilt.verdict, 'passed');
  assert.equal(packageResult(success.replace(markers[3], ''), 0).verdict, 'incomplete');
  assert.equal(packageResult(success, 124).verdict, 'failed');
  assert.equal(packageResult('BUILD SUCCESSFUL\n' + markers.join('\n'), 0).verdict, 'incomplete');
  assert.equal(packageResult(success + '\nBUILD SUCCESSFUL', 0).verdict, 'incomplete');
});

test('a generic failure cannot identify a failed stage and an interrupted archive stays incomplete', () => {
  const generic = packageResult('BUILD FAILED', 1);
  assert.equal(generic.verdict, 'failed');
  assert.ok(Object.values(generic.stages).every((stage) => stage === 'unverified'));
  const interrupted = packageResult(markers.slice(0, -1).join('\n'), 0);
  assert.equal(interrupted.verdict, 'incomplete');
  assert.equal(interrupted.stages.archive, 'started');
  assert.equal(interrupted.stages.package, 'completed');
});

test('only a completed load of the exact map with a clean exit proves startup', () => {
  const map = '/Game/Maps/Lobby';
  const log = '[2026.12.13][  0]LogLoad: Took 0.345678 seconds to LoadMap(' + map + ')';
  assert.equal(smokeResult(log, 0, map).verdict, 'passed');
  assert.equal(smokeResult(log, 0, map + '2').verdict, 'failed');
  assert.equal(smokeResult('LogLoad: LoadMap(' + map + ')', 0, map).verdict, 'incomplete');
  assert.equal(smokeResult(log, 124, map).verdict, 'failed');
  assert.equal(smokeResult(log + '\n' + log.replace('Lobby', 'Other'), 0, map).verdict, 'failed');
});

test('evidence CLI rejects stale artifacts, stale logs and ambiguous inputs without launching anything', (t) => {
  const dir = makeTempDir('ecu evidence ');
  t.after(() => removeDir(dir));
  const log = path.join(dir, 'package.log');
  const artifact = path.join(dir, 'Game.exe');
  const script = fileURLToPath(new URL('../scripts/check-evidence.mjs', import.meta.url));
  const check = (...args) => spawnSync(process.execPath, [script, '--log', log, '--exit', '0', ...args], { encoding: 'utf8' });
  fs.writeFileSync(artifact, 'fixture');
  fs.writeFileSync(log, success);
  const start = String(Date.now() - 5000);
  const valid = check('--started', start, '--artifact', artifact);
  assert.equal(valid.status, 0, valid.stderr);
  assert.equal(JSON.parse(valid.stdout).verdict, 'passed');
  assert.equal(check('--started', start, '--artifact', artifact, '--exit', '0').status, 1);
  assert.equal(check('--started', start, '--assets', '/Game/Items').status, 1);
  fs.writeFileSync(log, 'LogLoad: Took 0.123 seconds to LoadMap(/Game/Maps/Lobby)');
  assert.equal(check('--started', start, '--map', '/Game/Maps/Lobby').status, 0);
  fs.writeFileSync(log, success);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['Game.exe', 'package.log']);
  assert.equal(check('--started', start, '--artifact', artifact, '--map', '/Game/Map').status, 1);
  assert.equal(check('--started', start, '--artifact', dir).status, 1);
  assert.equal(check('--started', String(Date.now() + 5000), '--artifact', artifact).status, 1);
  fs.utimesSync(log, new Date(1000), new Date(1000));
  assert.equal(check('--started', start, '--artifact', artifact).status, 1);
  assert.equal(check('--started', start, '--assets', '/Game/Control.Control').status, 1);
});
