import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { channel, currentRun, verify, registry } from '../release/gates.mjs';
import { consistent, publish } from '../release/github.mjs';
import { pack } from '../release/pack.mjs';
import { digest, readJson } from '../cli/files.mjs';
import { fromArchive } from '../cli/registry.mjs';
import { PACKAGE, REPO } from '../cli/version.mjs';
import { submission } from '../release/submission.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ecu pipeline '));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }));
  return dir;
}
const sha = 'a'.repeat(40);
const v = '1.0.0',
  tag = 'v' + v;
const archive = 'ecu-' + v + '.tgz';
const metadata = {
  name: PACKAGE,
  'dist-tags': { latest: v },
  versions: { [v]: { dist: { integrity: 'digest' } } },
};
const repo = { tag_name: tag, assets: [{ name: archive }, { name: 'SHA256SUMS' }] };
const ok = (value) => ({ ok: true, status: 200, json: async () => value });

test('release gate checks the exact signed tag, notes and main CI via read-only fixtures', async (t) => {
  const dir = temp(t);
  fs.mkdirSync(path.join(dir, 'docs/releases'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'docs/releases/' + v + '.md'), '# ECU 1.0.0\n\n- Reviewed change\n');
  const env = { GITHUB_REF: 'refs/heads/main', GITHUB_SHA: sha, GITHUB_REPOSITORY: REPO, RELEASE_TAG: tag };
  const api = async (route) => {
    if (route === 'git/ref/tags/' + tag) return { object: { type: 'tag', sha } };
    if (route === 'git/tags/' + sha)
      return { tag, verification: { verified: true }, object: { type: 'commit', sha } };
    if (route === 'branches/main') return { commit: { sha } };
    if (route.includes('head_sha=' + sha))
      return {
        workflow_runs: [
          {
            event: 'push',
            head_branch: 'main',
            head_sha: sha,
            conclusion: 'success',
            path: '.github/workflows/ci.yml',
          },
        ],
      };
    assert.fail(route);
  };
  await verify(v, api, env, dir);
  await assert.rejects(verify(v, api, { ...env, GITHUB_REF: 'refs/heads/dev' }, dir), /main/);
  await assert.rejects(
    verify(v, async () => ({ object: { type: 'commit' } }), env, dir),
    /signed/,
  );
});

test('the current run is the newest main push and must have passed', async () => {
  const ci = { event: 'push', head_branch: 'main', head_sha: sha, path: '.github/workflows/ci.yml' };
  const passed = { ...ci, id: 1, run_number: 1, conclusion: 'success' };
  const newest = { ...passed, id: 2, run_number: 2 };
  const latest = (...workflow_runs) => currentRun(sha, async () => ({ workflow_runs }));
  assert.equal((await latest(passed, newest)).id, 2);
  for (const change of [
    { conclusion: 'failure' },
    { conclusion: null },
    { head_branch: 'dev' },
    { event: 'pull_request' },
    { head_sha: 'b'.repeat(40) },
    { path: 'other.yml' },
  ])
    await assert.rejects(latest(passed, { ...newest, ...change }), /CI to pass/);
  await assert.rejects(latest(), /CI to pass/);
});

function registryFixture(t) {
  const dir = temp(t);
  const bytes = Buffer.from('archive');
  fs.writeFileSync(path.join(dir, archive), bytes);
  const hash = digest(bytes);
  const integrity = 'sha512-' + createHash('sha512').update(bytes).digest('base64');
  return { dir, hash, integrity };
}

test('publishing retries validate archive and prevent a channel downgrade', async (t) => {
  const { dir, hash } = registryFixture(t);
  assert.equal(await registry(v, false, dir, hash, async () => ({ status: 404 })), 'publish');
  await assert.rejects(
    registry(v, false, dir, 'wrong', async () => ok({})),
    /digest/,
  );
  await channel(v, 'latest', true, async () => ok(metadata));
  await assert.rejects(
    channel('0.1.0', 'latest', false, async () => ok(metadata)),
    /newer/,
  );
  await assert.rejects(
    channel('1.0.0-beta.1', 'latest', true, async () => ok(metadata)),
    /channel/,
  );
  assert.equal(consistent(null, null), 'No public stable release yet');
  assert.equal(consistent(repo, metadata), v);
  assert.throws(() => consistent({ ...repo, assets: [] }, metadata));
  assert.throws(() => consistent(repo, { ...metadata, name: 'other' }));
});

async function waitForRegistry(t, latestAfterWait) {
  const { dir, hash, integrity } = registryFixture(t);
  const base = 'https://registry.npmjs.org/' + PACKAGE;
  let latest = '0.9.0';
  const fetcher = async (url, options) => {
    assert.equal(options?.method ?? 'GET', 'GET');
    if (decodeURIComponent(url) === base) return ok({ 'dist-tags': { latest } });
    assert.equal(decodeURIComponent(url), base + '/' + v);
    // Another publisher can move latest while the staged version becomes visible.
    latest = latestAfterWait;
    return ok({ dist: { integrity } });
  };
  await channel(v, 'latest', false, fetcher);
  return registry(v, true, dir, hash, fetcher);
}

test('a newer npm channel during the integrity wait blocks promotion', async (t) => {
  await assert.rejects(waitForRegistry(t, '1.1.0'), /newer/);
});

test('a matching npm archive resumes only when its channel still needs promotion', async (t) => {
  assert.equal(await waitForRegistry(t, '0.9.0'), 'resume');
  assert.equal(await waitForRegistry(t, v), 'current');
});

// Run each polling pause at once and count it.
function skipPauses(t) {
  const pauses = t.mock.method(globalThis, 'setTimeout', (resolve) => setImmediate(resolve));
  return () => pauses.mock.callCount();
}

test('an unavailable channel after the integrity wait is read again and never promotable', async (t) => {
  const { dir, hash, integrity } = registryFixture(t);
  const pauses = skipPauses(t);
  const offline = () => {
    throw new Error('network');
  };
  for (const response of [
    () => ({ ok: false, status: 404 }),
    () => ({ ok: false, status: 503 }),
    () => ok({}),
    offline,
  ]) {
    const fetcher = async (url) => (url.endsWith('/' + v) ? ok({ dist: { integrity } }) : response());
    await assert.rejects(registry(v, true, dir, hash, fetcher), /Timed out waiting for npm/);
    let reads = 0;
    const recovering = (latest) => async (url) => {
      if (url.endsWith('/' + v)) return ok({ dist: { integrity } });
      return ++reads % 2 ? response() : ok({ 'dist-tags': { latest } });
    };
    assert.equal(await registry(v, true, dir, hash, recovering('0.9.0')), 'resume');
    await assert.rejects(registry(v, true, dir, hash, recovering('1.1.0')), /newer/);
  }
  assert.ok(pauses() >= 4 * 40, 'Keep polling longer than the npm cache lifetime');
});

test('a failed version read is retried only while waiting and different bytes always stop', async (t) => {
  const { dir, hash, integrity } = registryFixture(t);
  skipPauses(t);
  const offline = () => {
    throw new Error('network');
  };
  for (const response of [() => ({ ok: false, status: 503 }), () => ({ ok: false, status: 429 }), offline]) {
    let reads = 0;
    const fetcher = (found) => async (url) => {
      if (!url.endsWith('/' + v)) return ok({ 'dist-tags': { latest: '0.9.0' } });
      return ++reads === 1 ? response() : ok({ dist: { integrity: found } });
    };
    assert.equal(await registry(v, true, dir, hash, fetcher(integrity)), 'resume');
    reads = 0;
    await assert.rejects(registry(v, true, dir, hash, fetcher('sha512-other')), /package integrity/);
    assert.equal(reads, 2);
    reads = 0;
    await assert.rejects(registry(v, false, dir, hash, fetcher(integrity)), /registry state|network/);
  }
});

test('the final channel check outlasts the npm cache and survives a failed read', async (t) => {
  const pauses = skipPauses(t);
  let reads = 0;
  const cached = async () => {
    reads++;
    if (reads === 5) return { ok: false, status: 503 };
    return ok({ 'dist-tags': { latest: reads > 32 ? v : '0.9.0' } });
  };
  await channel(v, 'latest', true, cached);
  assert.equal(pauses(), 32);
  await assert.rejects(
    channel(v, 'latest', false, async () => ({ ok: false, status: 503 })),
    /channel lookup/,
  );
});

function releaseFiles(t) {
  const dir = temp(t);
  fs.mkdirSync(path.join(dir, 'docs/releases'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'dist'));
  fs.writeFileSync(path.join(dir, 'docs/releases/1.0.0.md'), '# ECU 1.0.0\n\n- Ready.');
  fs.writeFileSync(path.join(dir, 'dist', archive), archive);
  fs.writeFileSync(path.join(dir, 'dist', 'SHA256SUMS'), digest(Buffer.from(archive)) + '  ' + archive + '\n');
  return dir;
}

test('a conflicting checksum blocks the missing GitHub archive upload before any write', async (t) => {
  const dir = releaseFiles(t);
  const draft = {
    id: 6,
    tag_name: tag,
    name: tag,
    body: '- Ready.',
    prerelease: false,
    draft: true,
    assets: [{ name: 'SHA256SUMS', digest: 'sha256:' + '0'.repeat(64) }],
  };
  const writes = [];
  async function send(url, method = 'GET', data) {
    if (method === 'GET' && url.endsWith('/tags/' + tag)) return null;
    if (method === 'GET' && url.includes('?per_page=')) return [draft];
    if (method === 'POST' && url.includes('uploads.github.com')) {
      const name = new URL(url).searchParams.get('name');
      writes.push(name);
      return { name, digest: 'sha256:' + digest(data) };
    }
    assert.fail(method + ' ' + url);
  }
  await assert.rejects(publish(v, send, dir), /differs SHA256SUMS/);
  assert.deepEqual(writes, []);
});

test('invalid local checksums or an unexpected draft asset stop before any write', async (t) => {
  const dir = releaseFiles(t);
  const sums = path.join(dir, 'dist/SHA256SUMS');
  const valid = fs.readFileSync(sums);
  const draft = { id: 6, tag_name: tag, body: '- Ready.', prerelease: false, draft: true, assets: [] };
  let releases = [];
  const send = async (url, method = 'GET') => {
    assert.equal(method, 'GET', 'Unexpected write ' + url);
    return url.endsWith('/tags/' + tag) ? null : releases;
  };
  for (const content of ['', '0'.repeat(64) + '  ' + archive + '\n', valid + 'extra\n']) {
    fs.writeFileSync(sums, content);
    await assert.rejects(publish(v, send, dir), /checksum manifest/);
  }
  fs.writeFileSync(sums, valid);
  const asset = { name: archive, digest: 'sha256:' + digest(Buffer.from(archive)) };
  for (const assets of [[{ name: 'extra.zip', digest: 'sha256:' + '0'.repeat(64) }], [asset, asset]]) {
    releases = [{ ...draft, assets }];
    await assert.rejects(publish(v, send, dir), /Unexpected release assets/);
  }
});

test('a partial GitHub release resumes without re-uploading assets or duplicating a release', async (t) => {
  const dir = releaseFiles(t);
  let release = null,
    fail = true;
  const writes = [];
  async function send(url, method = 'GET', data) {
    if (method === 'GET' && url.includes('/tags/')) return release?.draft ? null : release;
    if (method === 'GET' && url.includes('?per_page')) return release ? [release] : [];
    if (method === 'PATCH') {
      writes.push('finalize');
      Object.assign(release, data);
      return release;
    }
    assert.equal(method, 'POST');
    if (url.includes('uploads.github.com')) {
      const name = new URL(url).searchParams.get('name');
      writes.push(name);
      if (fail && name === 'SHA256SUMS') throw new Error('interrupted');
      const item = { name, digest: 'sha256:' + digest(data) };
      release.assets.push(item);
      return item;
    }
    assert.equal(release, null);
    writes.push('create');
    release = { ...data, id: 6, assets: [] };
    return release;
  }
  await assert.rejects(publish(v, send, dir), /interrupted/);
  assert.deepEqual(writes.splice(0), ['create', archive, 'SHA256SUMS']);
  assert.equal(release.draft, true);
  assert.equal(release.name, 'v1.0.0');
  assert.equal(release.tag_name, release.name);
  assert.equal(release.body, '- Ready.');
  fail = false;
  await publish(v, send, dir);
  assert.deepEqual(writes.splice(0), ['SHA256SUMS', 'finalize']);
  await publish(v, send, dir);
  assert.deepEqual(writes, []);
  release.name = 'ECU 1.0.0';
  release.body = '# ECU 1.0.0\r\n\r\n- Ready.';
  await publish(v, send, dir);
  assert.equal(release.name, 'ECU 1.0.0');
  assert.deepEqual(writes, []);
  release.assets[0].digest = 'bad';
  await assert.rejects(publish(v, send, dir), /differs/);
});

test('a prerelease uses the signed tag as its only title and preserves the reviewed content', async (t) => {
  const dir = temp(t);
  const beta = '0.2.0-beta.4';
  const body = '## Release notes\n\n### Added\n\n- ECU support.\n';
  fs.mkdirSync(path.join(dir, 'docs/releases'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'docs/releases', beta + '.md'), '# ECU ' + beta + '\n\n' + body);
  const name = 'ecu-' + beta + '.tgz';
  fs.mkdirSync(path.join(dir, 'dist'));
  fs.writeFileSync(path.join(dir, 'dist', name), name);
  fs.writeFileSync(path.join(dir, 'dist/SHA256SUMS'), digest(Buffer.from(name)) + '  ' + name + '\n');
  let draft;
  const send = async (url, method, data) => {
    if (url.includes('/tags/')) return draft;
    if (url.includes('?per_page')) return [];
    assert.equal(method, 'POST');
    draft = data;
    throw new Error('stop before upload');
  };
  await assert.rejects(publish(beta, send, dir), /stop before upload/);
  assert.deepEqual(draft, { tag_name: 'v' + beta, name: 'v' + beta, body, draft: true, prerelease: true });
  draft.body = '- Different notes.';
  await assert.rejects(publish(beta, send, dir), /differs from reviewed notes/);
});

test('actual npm pack is repeatable and its verified archive installs all clients offline', (t) => {
  const dir = temp(t);
  const first = pack(root, dir);
  const second = pack(root, dir);
  assert.equal(first.hash, second.hash);
  assert.equal(first.file, 'ecu-' + first.version + '.tgz');
  assert.deepEqual(fs.readdirSync(dir).sort(), ['SHA256SUMS', first.file]);
  assert.equal(fs.readFileSync(path.join(dir, 'SHA256SUMS'), 'utf8'), first.hash + '  ' + first.file + '\n');
  const bytes = fs.readFileSync(path.join(dir, first.file));
  const integrity = 'sha512-' + createHash('sha512').update(bytes).digest('base64');
  const data = fromArchive(bytes, integrity, first.version, ['codex', 'claude', 'antigravity']);
  const pkg = JSON.parse(Buffer.from(data.files['current/package.json'], 'base64'));
  assert.equal(pkg.name, PACKAGE);
  assert.ok(data.files['current/cli/ecu.mjs']);
  assert.ok(data.files['current/.codex-plugin/plugin.json']);
  assert.ok(data.files['current/.antigravity-plugin/plugin.json']);
  assert.equal(data.files['current/assets/icon.png'], data.files['agy/assets/icon.png']);
  assert.equal(data.files['current/hooks.json'], data.files['agy/hooks.json']);
  assert.equal(data.files['current/.antigravity-plugin/hooks.json'], data.files['agy/hooks.json']);
  assert.ok(data.files['agy/plugin.json']);
  assert.ok(!Object.keys(data.files).some((k) => /ECU-(scope|handoff)|\/tests\/|\/\.github\//.test(k)));
  assert.equal(readJson(path.join(root, 'package.json')).private, true);
});

test('the PR template prompts for both sections and accepts a completed submission', () => {
  const template = fs.readFileSync(path.join(root, '.github/PULL_REQUEST_TEMPLATE.md'), 'utf8');
  const missing = (body) => submission({ pull_request: { body } });
  assert.deepEqual(missing(template), ['What this changes', 'Tested with']);
  const filled = template
    .replace('## What this changes', '## What this changes\nClarifies the install steps.')
    .replace('## Tested with', '## Tested with\nChecked the links on Windows.');
  assert.deepEqual(missing(filled), []);
});

test('submission checks require a useful description and evidence without acting on messages', () => {
  assert.deepEqual(
    submission({
      pull_request: { body: '## What this changes\nChecks the tested archive\n## Tested with\nWindows' },
    }),
    [],
  );
  assert.ok(
    submission({ pull_request: { body: '## What this changes\n<!-- placeholder -->\n## Tested with\n  ' } })
      .length,
  );
  assert.deepEqual(
    submission({
      issue: { body: '### What happened\nInstall failed\n### Versions\nNode 24\n### Operating system\nWindows' },
    }),
    [],
  );
  assert.ok(submission({ issue: { body: '### What happened\n_No response_' } }).length);
  assert.deepEqual(submission({ issue: { body: '### The problem\nThe updater is missing' } }), []);
});
