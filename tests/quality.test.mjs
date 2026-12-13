import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { problems, registryErrors, skillErrors, validateRepository } from '../quality/validate.mjs';
import { payload } from '../cli/files.mjs';
import { releaseManifest } from '../release/pack.mjs';
import { markdownInputs } from '../quality/markdown.mjs';
import { checkoutFiles } from '../scripts/lib/targets/checkout.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (name) => readFileSync(new URL('../' + name, import.meta.url), 'utf8');

test('text checks reject hidden controls and personal paths while allowing portable examples', () => {
  for (const input of [
    'a\u200bb',
    'a\u00adb',
    '/home/' + '作者/work',
    'a\ufeffb',
    'a\u202eb',
    'a\x00b',
    '/home/' + 'writer/project',
    '/Users/' + 'author/foo',
    'C:\\Users\\' + 'developer\\app',
  ]) {
    assert.ok(problems(input).length, JSON.stringify(input));
  }
  for (const input of [
    'C:\\Users\\<name>\\work',
    '/home/$USER/ecu',
    '~/.ecu',
    '日本語',
    '\\uFEFF',
    'line\r\nnext',
  ])
    assert.deepEqual(problems(input), []);
});

test('skill descriptions and generated names must match the inventory', () => {
  const skill = '---\nname: plan\ndescription: Plan a task\n---\nInstructions';
  assert.deepEqual(skillErrors('plan', skill, true), []);
  for (const bad of [
    skill.replace('name: plan', 'name: other'),
    skill.replace('Plan a task', ''),
    skill.replace('Instructions', ''),
    skill.replace('name: plan', ''),
  ])
    assert.ok(skillErrors('plan', bad, true).length);
});

test('command inventory rejects duplicate, missing and unexpected commands for each client', () => {
  assert.deepEqual(validateRepository(), []);
  const expected = ['one', 'two'];
  assert.deepEqual(registryErrors(expected, ['two', 'one']), []);
  for (const actual of [['one'], ['one', 'two', 'two'], ['one', 'two', 'three']])
    assert.ok(registryErrors(expected, actual).length);
});

test('quality gates cover discovery markdown', () => {
  const scripts = JSON.parse(read('package.json')).scripts;
  assert.match(scripts['lint:markdown'], /quality\/markdown\.mjs/);
  const inputs = markdownInputs();
  for (const { path } of checkoutFiles()) {
    if (!path.endsWith('.md')) continue;
    const folder = path.split('/')[0];
    assert.ok(inputs.includes(path) || inputs.includes(folder + '/**/*.md'), path);
  }
});

test('PowerShell lint reuses the Linux quality and Windows lifecycle jobs', () => {
  const quality = read('.github/workflows/quality.yml');
  const lifecycle = read('.github/workflows/package.yml').split('  lifecycle:')[1];
  assert.doesNotMatch(quality, /windows-powershell:|windows-latest/);
  assert.match(quality, /pnpm run lint\b/);
  assert.match(JSON.parse(read('package.json')).scripts.lint, /lint:powershell/);
  assert.match(lifecycle, /windows-latest/);
  assert.match(lifecycle, /if: runner.os == 'Windows'\s+shell: powershell/);
  assert.match(lifecycle, /node quality\/setup\.mjs PSScriptAnalyzer/);
  assert.match(lifecycle, /\$env:Path = [^\n]+[\s\S]*quality\/native\.mjs powershell/);
  assert.doesNotMatch(lifecycle, /pnpm install|pnpm run tools:setup/);
});

test('development tools are excluded from the public installer', () => {
  const pkg = releaseManifest(root);
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
  assert.equal(pkg.packageManager, undefined);
  assert.equal(pkg.scripts, undefined);
  assert.equal(pkg.bin.ecu, 'cli/ecu.mjs');
  const files = payload(root, true);
  for (const f of ['install.ps1', 'install.sh']) assert.ok(files.includes(f));
  assert.ok(
    !files.some((f) =>
      /^(quality\/|package-lock|pnpm-|tsconfig|node_modules\/|\.tools\/|\.github\/|tests\/)/.test(f),
    ),
  );
});

test('release and CI reuse the same quality checks and archive validation', () => {
  const workflow = (name) => read('.github/workflows/' + name + '.yml');
  for (const name of ['release', 'ci'])
    assert.match(workflow(name), /uses: \.\/\.github\/workflows\/quality\.yml/);
  const manifest = JSON.parse(read('package.json'));
  const ci = workflow('quality')
    .split(/\r?\n/)
    .map((line) => line.trim());
  const local = manifest.scripts.verify.split(' && ');
  for (const task of ['type-check', 'lint', 'format:check', 'validate:repo', 'coverage']) {
    assert.ok(ci.includes('- run: pnpm run ' + task), task);
    assert.ok(local.includes('pnpm run ' + task), task);
  }
  // Coverage runs the focused tests already. Keep them available through standalone validate.
  assert.ok(!ci.includes('- run: pnpm run validate'));
  assert.ok(!local.includes('pnpm run validate'));
  assert.match(manifest.scripts.validate, /pnpm run validate:repo && node --test/);
  assert.doesNotMatch(manifest.scripts['validate:repo'], /--test/);
  assert.ok(manifest.scripts.coverage.includes('tests/**/*.test.mjs'));
  for (const runner of ['npx --yes --offline', 'pnpm dlx']) assert.ok(workflow('package').includes(runner));
  assert.ok(workflow('release').includes('needs: quality'));
  assert.ok(workflow('submissions').includes('pnpm run lint:title'));
  assert.match(workflow('submissions'), /pull_request/);
  for (const name of ['quality', 'submissions', 'package']) {
    assert.match(workflow(name), /pnpm\/action-setup@[a-f0-9]{40}/);
    assert.doesNotMatch(workflow(name), /--package pnpm@/);
  }
  for (const name of ['quality', 'submissions'])
    assert.match(workflow(name), /pnpm install --frozen-lockfile --ignore-scripts/);
  assert.equal(manifest.private, true);
  assert.match(manifest.packageManager, /^pnpm@\d+\.\d+\.\d+$/);
});
