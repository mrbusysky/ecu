import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeTempDir, makeUnrealProject, removeDir } from './helpers.mjs';

const script = fileURLToPath(new URL('../scripts/check-evidence.mjs', import.meta.url));
const lift = '/Game/Pier/BP_Lift.BP_Lift';
const bell = '/Game/Pier/BP_Bell.BP_Bell';
const approved = [lift, bell].join(',');

test('headless Blueprint scope review stays read-only and separates filtering from proof', () => {
  const guide = fs.readFileSync(new URL('../skills/unreal-standards/references/blueprints.md', import.meta.url), 'utf8');
  const section = guide.split('## Review a headless compile')[1]?.split('\n## ')[0];
  assert.ok(section, 'Missing headless compile review');
  assert.match(section, /read-only/i);
  assert.match(section, /CompileAllBlueprints.*-AllowListFile=.*project.relative/i);
  assert.match(section, /unreadable.*unrestricted/i);
  assert.match(section, /blank.*nothing/i);
  assert.match(section, /check-evidence\.mjs.*--project.*--allowlist.*--assets/);
  assert.match(section, /Loading and Compiling.*before.*load/i);
  assert.match(section, /complete.*log.*exit/i);
  assert.match(section, /timing.*unknown/i);
});

test('the validation guide routes compile questions before Data Validation instructions', () => {
  const guide = fs.readFileSync(new URL('../skills/unreal-standards/references/build-and-test.md', import.meta.url), 'utf8');
  const start = guide.split('## Content validation')[1].split('Use existing C++ validation rules')[0];
  assert.match(start, /CompileAllBlueprints.*Review a headless compile.*references\/blueprints\.md/);
  assert.match(start, /Data Validation.*stop/i);
});

test('review of an existing compile filter stops before commandlet scaffolding or discovery', () => {
  const entry = fs.readFileSync(new URL('../skills/add-commandlet/SKILL.md', import.meta.url), 'utf8');
  const beforeDiscovery = entry.slice(0, entry.indexOf('1. Find the plugin'));
  assert.match(beforeDiscovery, /CompileAllBlueprints.*Review a headless compile.*references\/blueprints\.md/);
  assert.match(beforeDiscovery, /read-only.*stop/i);
  assert.match(beforeDiscovery, /unavailable.*unverified/i);
});

function fixture(t) {
  const dir = makeTempDir('ecu pier ');
  t.after(() => removeDir(dir));
  const project = makeUnrealProject(dir);
  const relative = 'Saved/Pier.txt';
  const file = path.join(dir, relative);
  fs.mkdirSync(path.dirname(file));
  const check = (assets = approved, list = relative, ...extra) => spawnSync(process.execPath,
    [script, '--project', project, '--allowlist', list, '--assets', assets, ...extra], { encoding: 'utf8' });
  return { dir, project, file, check };
}

test('preflight checks an existing project-relative list against independent Blueprint identities', (t) => {
  const { project, file, check } = fixture(t);
  const text = bell + '\r\n' + lift + '\r\n';
  fs.writeFileSync(file, text);
  const result = check();
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), {
    project, allowListArgument: '-AllowListFile=Saved/Pier.txt', assets: [bell, lift], compiled: false,
  });
  assert.equal(fs.readFileSync(file, 'utf8'), text);
  assert.deepEqual(fs.readdirSync(path.dirname(file)), ['Pier.txt']);
});

test('missing, empty, malformed, partial or widened lists never produce a switch', (t) => {
  const { file, check } = fixture(t);
  assert.equal(check().status, 1);
  for (const text of ['', ' \n', lift, lift + '\n\n' + bell, lift + '\n' + lift,
    lift + '\n' + bell + '\n/Game/Pier/BP_Crane.BP_Crane', '\uFEFF' + lift + '\n' + bell, lift + '\0\n' + bell]) {
    fs.writeFileSync(file, text);
    const result = check();
    assert.equal(result.status, 1, text);
    assert.equal(result.stdout, '');
  }
});

test('even matching inputs must be small sets of exact assets with an unambiguous file and scope', (t) => {
  const { dir, file, check } = fixture(t);
  const many = Array.from({ length: 33 }, (_, i) => '/Game/B' + i + '.B' + i);
  for (const names of [['/Game'], ['/Game/Pier/*.*'], ['/Game/Pier/BP_Lift'], [lift + '_C'],
    [lift, lift], [lift, lift.toLowerCase()], many]) {
    fs.writeFileSync(file, names.join('\n'));
    assert.equal(check(names.join(',')).status, 1, names.join(','));
  }
  fs.writeFileSync(file, lift);
  assert.equal(check(lift).status, 0);
  for (const list of [file, 'Saved/../Saved/Pier.txt', 'Saved', 'Saved/Pier.txt -Other']) {
    assert.equal(check(lift, list).status, 1, list);
  }
  assert.equal(check('', 'Saved/Pier.txt').status, 1);
  assert.equal(check(lift, 'Saved/Pier.txt', '--assets', lift).status, 1);
  fs.symlinkSync(path.dirname(file), path.join(dir, 'Alias'), 'junction');
  assert.equal(check(lift, 'Alias/Pier.txt').status, 1);
});
