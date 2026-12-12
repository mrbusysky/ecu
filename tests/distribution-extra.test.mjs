import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execute } from '../cli/ecu.mjs';
import { clientSteps, register, discoverEngines } from '../cli/clients.mjs';
import { atomic, json, layout, safe, snapshot, sourceVersion } from '../cli/files.mjs';
import { lock, inspect, recover } from '../cli/storage.mjs';
import { releaseInfo, lookup, notice, settings, download, fromArchive } from '../cli/registry.mjs';
import { sessionNotice } from '../hooks/scripts/lib/update-check.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
function fixture(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ecu managed '));
  t.after(() => fs.rmSync(home, { recursive: true, force: true, maxRetries: 4 }));
  const p = layout(home);
  return { p, run: (...args) => execute(args, { home, source: root }) };
}
const meta = {
  name: '@mrbusysky/ecu',
  'dist-tags': { latest: '2.0.0', next: '2.1.0-beta.1', staged: '3.0.0' },
  versions: { '1.0.0': {}, '2.0.0': {}, '2.1.0-beta.1': {}, '3.0.0': {} },
};
const response = async () => ({ ok: true, json: async () => meta });

test('only promoted versions are offered and preference changes are honored', async (t) => {
  const { p, run } = fixture(t);
  assert.equal(releaseInfo(meta, 'stable').latest, '2.0.0');
  assert.equal(releaseInfo(meta, 'beta').latest, '2.1.0-beta.1');
  assert.throws(() => releaseInfo({ ...meta, name: 'other' }, 'stable'));
  assert.throws(() => releaseInfo({ ...meta, 'dist-tags': { latest: '2.1.0-beta.1' } }, 'stable'));
  const dry = await lookup(p, { dryRun: true }, response);
  assert.equal(dry.latest, '2.0.0');
  assert.ok(!fs.existsSync(p.cache));
  await lookup(p, {}, response);
  const cached = await lookup(p, {}, () => assert.fail('fresh cache'));
  assert.ok(cached.cached);
  assert.ok(notice(cached, '1.0.0', settings(p)).command.includes('@2.0.0'));
  await run('config', '--skip', '2.0.0');
  assert.equal(notice(cached, '1.0.0', settings(p)), null);
  await run('config', '--skip', 'none', '--remind-days', '3');
  assert.equal(notice(cached, '1.0.0', settings(p)), null);
  const unavailable = await lookup(p, { refresh: true }, async () => ({ status: 404 }));
  assert.ok(unavailable.stale);
  assert.match(unavailable.warning, /public/);
  assert.equal(notice(unavailable, '1.0.0', settings(p)), null);
  assert.equal((await lookup(p, { offline: true, channel: 'beta' }, response)).latest, null);
});

test('session checks default off, run outside the hook once a day and honor offline mode', async (t) => {
  const { p, run } = fixture(t);
  const launches = [];
  const check = (offline = false) => sessionNotice(p.home, '1.0.0', offline, () => launches.push('check'));
  assert.equal(check(), null);
  assert.equal(launches.length, 0);
  await run('config', '--checks', 'on');
  assert.equal(check(true), null);
  assert.equal(launches.length, 0);
  check();
  check();
  assert.equal(launches.length, 1);
  await lookup(p, { refresh: true }, response);
  assert.match(check(), /2\.0\.0/);
  await run('config', '--skip', '2.0.0');
  assert.equal(check(), null);
  fs.writeFileSync(p.cache, 'malformed');
  assert.doesNotThrow(() => check());
});

test('interruption restores preimages and respects committed state and concurrent edits', async (t) => {
  const { p, run } = fixture(t);
  await run('install', '--target', 'codex');
  const { state } = inspect(p);
  const key = 'current/LICENSE',
    file = path.join(p.current, 'LICENSE');
  const before = fs.readFileSync(file).toString('base64');
  const change = { key, before, after: null };
  atomic(p.journal, json({ id: 'aborted', changes: [change] }));
  fs.unlinkSync(file);
  await assert.rejects(run('repair', '--dry-run'), /recovery/);
  await run('repair');
  assert.equal(fs.readFileSync(file).toString('base64'), before);
  atomic(p.journal, json({ id: state.transaction, changes: [change] }));
  assert.ok(recover(p));
  assert.ok(!recover(p));
  atomic(p.journal, json({ id: 'aborted', changes: [change] }));
  fs.writeFileSync(file, 'mine');
  assert.throws(() => recover(p), /Concurrent edit/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'mine');
  assert.throws(() => lock(p, () => lock(p, () => 0)), /progress/);
  for (const key of ['../escape', '/tmp', 'a//b', 'a/..', 'a/.', 'a\\b']) assert.throws(() => safe(p.dir, key));
});

test('migration copies matching source and a newer install rolls back to the previous version', async (t) => {
  const { p, run } = fixture(t);
  const v = sourceVersion(root);
  const folder = path.join(p.home, 'old source');
  fs.mkdirSync(folder);
  for (const [name, data] of Object.entries(snapshot(root, ['codex']).files)) {
    atomic(path.join(folder, name.slice('current/'.length)), Buffer.from(data, 'base64'));
  }
  // Existing installs predate the repository Antigravity metadata.
  for (const file of ['.antigravity-plugin/plugin.json', '.antigravity-plugin/hooks.json', 'hooks.json', 'assets/icon.png'])
    fs.unlinkSync(path.join(folder, file));
  for (const f of [
    'package.json',
    '.claude-plugin/plugin.json',
    '.codex-plugin/plugin.json',
    '.agents/plugins/marketplace.json',
  ]) {
    const file = path.join(folder, f),
      value = JSON.parse(fs.readFileSync(file));
    (value.plugins?.[0] ?? value).version = '0.0.1';
    atomic(file, json(value));
  }
  assert.equal((await run('migrate', '--from', folder, '--target', 'codex')).version, '0.0.1');
  assert.equal((await run('update', '--offline')).version, v);
  assert.equal((await run('rollback')).version, '0.0.1');
  assert.equal(sourceVersion(folder), '0.0.1');
  assert.equal((await run('list-installed')).previous, v);
  await assert.rejects(run('update', '--offline', '--version', '1.0.0'), /Offline/);
});

test('client commands handle a new install, refresh and failure without shell invocation', (t) => {
  const { p } = fixture(t);
  const names = ['claude', 'codex', 'antigravity'];
  const commands = clientSteps(p, names, 'install');
  const invoked = register(
    commands,
    (exe, args, opts) => {
      assert.ok(!opts.shell);
      return { status: 0 };
    },
    () => process.execPath,
  );
  assert.deepEqual(invoked, commands);
  assert.throws(
    () =>
      register(
        commands,
        () => ({ status: 1 }),
        () => process.execPath,
      ),
    /failed/,
  );
  assert.throws(
    () =>
      register(
        commands,
        () => {},
        () => null,
      ),
    /missing/,
  );
  assert.ok(clientSteps(p, names, 'update').some((a) => a.includes('remove')));
  assert.ok(clientSteps(p, names, 'uninstall').some((a) => a.includes('uninstall')));
});

test('archive identity checks fail closed before extraction', async () => {
  assert.throws(() => fromArchive(Buffer.from('wrong'), 'invalid', '1.0.0', []), /integrity/);
  await assert.rejects(
    download('1.0.0', [], async () => ({ ok: false })),
    /unavailable/,
  );
  await assert.rejects(download('1.0.0', [], response), /metadata/);
  const bad = Buffer.from('broken');
  const metadata = {
    version: '1.0.0',
    name: meta.name,
    dist: { tarball: 'https://registry.npmjs.org/@mrbusysky/ecu/-/ecu-1.0.0.tgz', integrity: 'bad' },
  };
  await assert.rejects(
    download('1.0.0', [], async () => ({ ok: true, json: async () => metadata, arrayBuffer: async () => bad })),
    /integrity/,
  );
});

test('launcher discovery recognizes 5.9 and preserves an explicit engine selection', (t) => {
  const { p } = fixture(t);
  const dir = path.join(p.home, 'UE_5.9');
  atomic(path.join(dir, 'Engine/Build/Build.version'), '{}');
  assert.equal(discoverEngines(null, p.home).root, dir);
  assert.equal(discoverEngines('/selected', p.home).root, '/selected');
  assert.ok(!discoverEngines(null, p.home, 'invalid').root);
});
