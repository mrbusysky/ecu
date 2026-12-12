import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { execute } from '../cli/ecu.mjs';
import { version, newer, compare } from '../cli/version.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
function lab(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ecu user '));
  t.after(() => fs.rmSync(home, { recursive: true, force: true, maxRetries: 4 }));
  const run = (...args) => execute(args, { home, source: root });
  return { home, run, current: path.join(home, '.ecu/current'), dir: path.join(home, '.ecu') };
}

test('version order is numeric, prereleases sort before stable and invalid versions fail', () => {
  assert.ok(newer('0.10.1', '0.9.9'));
  assert.ok(newer('1.0.0-rc.10', '1.0.0-rc.2'));
  assert.ok(newer('1.0.0', '1.0.0-rc.9'));
  assert.ok(newer('1.0.0-rc.1', '1.0.0-beta.4'));
  assert.equal(compare('1.0.0', '1.0.0'), 0);
  assert.ok(newer('1.0.0-beta-test.10', '1.0.0-beta-test.2'));
  assert.throws(() => version(null), /Invalid ECU version/);
  assert.throws(() => version('1.0.0-' + 'a'.repeat(122)), /Invalid ECU version/);
  for (const v of ['01.2.3', '0.0.1-', '1.2', '1.0.0-beta.01', '../a']) assert.throws(() => version(v));
});

test('preview, lifecycle and removal preserve unrelated and locally edited files', async (t) => {
  const { run, current, dir, home } = lab(t);
  const opt = ['--target', 'codex,claude,antigravity'];
  assert.ok((await run('setup', ...opt, '--dry-run')).changes.length);
  assert.deepEqual(fs.readdirSync(home), []);
  await run('install', ...opt);
  assert.equal((await run('doctor', '--offline')).problems.length, 0);
  assert.equal((await run('install', ...opt)).changes.length, 0);
  const file = path.join(current, 'skills/test/SKILL.md');
  const other = path.join(current, 'my file.txt');
  fs.writeFileSync(other, 'mine');
  fs.unlinkSync(file);
  assert.equal((await run('doctor', '--offline')).problems.length, 1);
  await run('repair');
  assert.ok(fs.existsSync(file));
  fs.writeFileSync(file, 'personal');
  await assert.rejects(run('update', '--offline'), /modified/);
  await assert.rejects(run('repair'), /modified/);
  await run('repair', '--replace-modified');
  assert.ok(fs.readdirSync(path.join(dir, 'backups')).length);
  fs.writeFileSync(file, 'preserve');
  const removed = await run('uninstall');
  assert.equal(removed.preserved.length, 1);
  assert.equal(fs.readFileSync(file, 'utf8'), 'preserve');
  assert.equal(fs.readFileSync(other, 'utf8'), 'mine');
  assert.equal((await run('status')).installed, null);
  assert.equal(fs.existsSync(path.join(home, '.gemini/config/plugins/ecu/plugin.json')), false);
});

test('invalid flags, targets and unowned destinations fail before mutation', async (t) => {
  const { run, home, current } = lab(t);
  for (const argv of [
    ['install', '--target', 'typo'],
    ['install', '--typo'],
    ['install', '--target'],
    ['update'],
    ['repair'],
    ['rollback'],
    ['unknown'],
    ['uninstall', '--target', 'codex'],
  ]) {
    await assert.rejects(run(...argv));
  }
  assert.deepEqual(fs.readdirSync(home), []);
  fs.mkdirSync(current, { recursive: true });
  fs.writeFileSync(path.join(current, 'LICENSE'), 'mine');
  await assert.rejects(run('install', '--target', 'codex'), /unmanaged/);
  assert.equal(fs.readFileSync(path.join(current, 'LICENSE'), 'utf8'), 'mine');
});

test('config, offline checks and skip preferences do not require a running client', async (t) => {
  const { run, home } = lab(t);
  await run('config', '--channel', 'beta', '--checks', 'on', '--skip', '0.4.0', '--remind-days', '2', '--dry-run');
  assert.deepEqual(fs.readdirSync(home), []);
  await run('config', '--channel', 'beta', '--checks', 'on', '--skip', '0.4.0');
  assert.equal((await run('config')).channel, 'beta');
  await assert.rejects(run('config', '--checks', 'sometimes'));
  assert.equal((await run('check', '--offline')).latest, null);
  assert.deepEqual((await run('versions', '--offline')).versions, []);
});

test('standalone CLI prints machine-readable failures and help', (t) => {
  const { home } = lab(t);
  for (const [cmd, code] of [
    ['help', 0],
    ['install', 1],
    ['status', 0],
  ]) {
    const r = spawnSync(process.execPath, [path.join(root, 'cli/ecu.mjs'), cmd, '--json'], {
      env: { ...process.env, HOME: home, USERPROFILE: home },
      encoding: 'utf8',
    });
    assert.equal(r.status, code, r.stderr);
    assert.ok(JSON.parse(r.stdout));
  }
});
