import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { channel, verify, registry } from '../release/gates.mjs';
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

test('publishing retries validate archive and prevent a channel downgrade', async (t) => {
  const dir = temp(t);
  const bytes = Buffer.from('archive');
  fs.writeFileSync(path.join(dir, archive), bytes);
  const hash = digest(bytes);
  const integrity = 'sha512-' + createHash('sha512').update(bytes).digest('base64');
  assert.equal(await registry(v, false, dir, hash, async () => ({ status: 404 })), 'publish');
  assert.equal(await registry(v, true, dir, hash, async () => ok({ dist: { integrity } })), 'resume');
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

test('a partial GitHub release resumes without re-uploading assets or duplicating a release', async (t) => {
  const dir = temp(t);
  fs.mkdirSync(path.join(dir, 'docs/releases'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'dist'));
  fs.writeFileSync(path.join(dir, 'docs/releases/1.0.0.md'), '# ECU 1.0.0\n\n- Ready.');
  for (const name of [archive, 'SHA256SUMS']) fs.writeFileSync(path.join(dir, 'dist', name), name);
  let release = null,
    uploads = 0,
    published = 0,
    fail = true;
  async function send(url, method, data) {
    if (url.includes('/tags/')) return release?.draft ? null : release;
    if (url.includes('?per_page')) return release ? [release] : [];
    if (method === 'PATCH') {
      published++;
      Object.assign(release, data);
      return release;
    }
    if (url.includes('uploads.github.com')) {
      const name = new URL(url).searchParams.get('name');
      if (fail && name === 'SHA256SUMS') throw new Error('interrupted');
      const item = { name, digest: 'sha256:' + digest(data) };
      release.assets.push(item);
      uploads++;
      return item;
    }
    assert.equal(release, null);
    release = { ...data, id: 6, assets: [] };
    return release;
  }
  await assert.rejects(publish(v, send, dir), /interrupted/);
  assert.equal(release.draft, true);
  assert.equal(release.name, 'v1.0.0');
  assert.equal(release.tag_name, release.name);
  assert.equal(release.body, '- Ready.');
  fail = false;
  await publish(v, send, dir);
  await publish(v, send, dir);
  assert.equal(uploads, 2);
  assert.equal(published, 1);
  release.name = 'ECU 1.0.0';
  release.body = '# ECU 1.0.0\r\n\r\n- Ready.';
  await publish(v, send, dir);
  assert.equal(release.name, 'ECU 1.0.0');
  assert.equal(published, 1);
  release.assets[0].digest = 'bad';
  await assert.rejects(publish(v, send, dir), /differs/);
});

test('a prerelease uses the signed tag as its only title and preserves the reviewed content', async (t) => {
  const dir = temp(t);
  const beta = '0.2.0-beta.4';
  const body = '## Release notes\n\n### Added\n\n- ECU support.\n';
  fs.mkdirSync(path.join(dir, 'docs/releases'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'docs/releases', beta + '.md'), '# ECU ' + beta + '\n\n' + body);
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
