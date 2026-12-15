import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, prepare } from '../release/metadata.mjs';
import { pack, releaseManifest } from '../release/pack.mjs';
import { overridesFor } from '../scripts/lib/targets/overrides.mjs';
import { validateGate, registryState } from '../release/gates.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
function releaseFixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ecu release '));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 4 }));
  for (const name of [
    'scripts',
    'skills',
    'agents',
    'templates',
    'hooks',
    'cli',
    '.claude-plugin',
    '.antigravity-plugin',
    'hooks.json',
    'assets',
    '.codex-plugin',
    '.agents',
    'LICENSE',
    'README.md',
    'package.json',
    'pnpm-lock.yaml',
    'CHANGELOG.md',
  ]) {
    fs.cpSync(path.join(root, name), path.join(dir, name), { recursive: true });
  }
  return dir;
}

test('the trusted writer handles newer skill prose while packaging still requires matching conversions', (t) => {
  const dir = releaseFixture(t);
  const skill = 'skills/doctor/SKILL.md';
  const file = path.join(dir, skill);
  const [sentence] = overridesFor(skill, 'antigravity').find(([from]) => from.includes('GenerateClientConfig'));
  const changed = fs.readFileSync(file, 'utf8').replace(sentence, 'Revised setup instructions');
  fs.writeFileSync(file, changed);
  const next = '9999.1.0-beta.2';
  assert.equal(prepare(dir, next, false, '- Updated Doctor.').to, next);
  assert.equal(check(dir), next);
  assert.equal(fs.readFileSync(file, 'utf8'), changed);
  assert.throws(() => pack(dir), /Override for skills\/doctor\/SKILL\.md no longer matches/);
});

test('version consistency and preparation preserve the private working package', (t) => {
  const dir = releaseFixture(t);
  const lockPath = path.join(dir, 'pnpm-lock.yaml');
  const lock = fs.readFileSync(lockPath, 'utf8');
  const current = check(dir);
  const guide = path.join(dir, 'README.md');
  const examples = fs.readFileSync(guide, 'utf8');
  fs.writeFileSync(guide, examples.replace('ecu-' + current + '.tgz', 'ecu-0.0.1.tgz'));
  assert.throws(() => check(dir), /archive version drift/);
  fs.writeFileSync(guide, examples);
  const hooks = path.join(dir, '.antigravity-plugin/hooks.json');
  const original = fs.readFileSync(hooks, 'utf8');
  fs.writeFileSync(hooks, '{}');
  assert.throws(() => check(dir), /Generated file drift .*hooks.json/);
  fs.writeFileSync(hooks, original);
  const agy = path.join(dir, '.antigravity-plugin/plugin.json');
  const manifest = fs.readFileSync(agy, 'utf8');
  fs.writeFileSync(agy, manifest.replace(current, '0.0.0'));
  assert.throws(() => check(dir), /Inconsistent ECU manifest .antigravity-plugin/);
  fs.writeFileSync(agy, manifest);
  const log = path.join(dir, 'CHANGELOG.md');
  fs.writeFileSync(
    log,
    fs.readFileSync(log, 'utf8').replace('## [Unreleased]', '## [Unreleased]\n\n- Test change.'),
  );
  const v = '9999.1.0-beta.2';
  assert.throws(() => prepare(dir, current, true), /newer/);
  prepare(dir, v, true);
  assert.equal(check(dir), current);
  fs.writeFileSync(path.join(dir, 'docs'), 'obstruction');
  assert.throws(() => prepare(dir, v, false));
  assert.equal(check(dir), current);
  assert.equal(fs.readFileSync(lockPath, 'utf8'), lock);
  fs.unlinkSync(path.join(dir, 'docs'));
  prepare(dir, v, false);
  assert.equal(check(dir), v);
  assert.ok(fs.readFileSync(guide, 'utf8').includes('ecu-' + v + '.tgz'));
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, '.antigravity-plugin/plugin.json'))).version, v);
  assert.equal(fs.readFileSync(hooks, 'utf8'), original);
  assert.ok(JSON.parse(fs.readFileSync(path.join(dir, 'package.json'))).private);
  assert.equal(releaseManifest(dir).name, '@mrbusysky/ecu');
  assert.ok(fs.existsSync(path.join(dir, 'docs/releases', v + '.md')));
  assert.equal(fs.readFileSync(lockPath, 'utf8'), lock);
  const competing = path.join(dir, 'package-lock.json');
  fs.writeFileSync(competing, '{}');
  assert.throws(() => check(dir), /lockfile/);
  fs.unlinkSync(competing);
  fs.writeFileSync(lockPath, '');
  assert.throws(() => check(dir), /lockfile/);
  fs.writeFileSync(lockPath, lock);
  const readme = path.join(dir, 'README.md');
  fs.writeFileSync(readme, 'version drift');
  assert.throws(() => check(dir), /badge/);
});
test('release gate requires verified tag, main tip and successful CI for that commit', () => {
  const sha = 'a'.repeat(40);
  const sample = {
    tag: 'v1.0.0',
    version: '1.0.0',
    main: sha,
    sha,
    verified: true,
    tagSha: sha,
    ci: {
      head_sha: sha,
      conclusion: 'success',
      head_branch: 'main',
      event: 'push',
      path: '.github/workflows/ci.yml',
    },
  };
  assert.ok(validateGate(sample));
  for (const fail of [
    { verified: false },
    { tagSha: 'b' },
    { main: 'b' },
    { tag: 'v1.1.0' },
    { ci: null },
    { ci: { ...sample.ci, event: 'pull_request' } },
    { ci: { ...sample.ci, conclusion: 'failure' } },
  ]) {
    assert.throws(() => validateGate({ ...sample, ...fail }));
  }
});
test('publish retries accept only identical tarballs and explicit registry misses', () => {
  assert.equal(registryState(404, null, 'digest'), 'publish');
  assert.equal(registryState(200, { dist: { integrity: 'digest' } }, 'digest'), 'resume');
  for (const status of [200, 401, 429, 500]) assert.throws(() => registryState(status, {}, 'digest'));
});
