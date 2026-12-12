import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseAllDocuments } from 'yaml';
import { checkLockfile } from './lockfile.ts';

const manifest = readFileSync(new URL('../package.json', import.meta.url), 'utf8');
const lock = readFileSync(new URL('../pnpm-lock.yaml', import.meta.url), 'utf8');

test('the package manager and project importers match their exact pins', () => {
  checkLockfile(manifest, lock);
  const [manager, project] = parseAllDocuments(lock);
  assert.ok(manager && project);
  project.setIn(['importers', '.', 'devDependencies', 'typescript', 'version'], '0.0.1');
  const modified = manager.toString() + project.toString();
  assert.throws(() => checkLockfile(manifest, modified), /typescript/);
  assert.throws(() => checkLockfile(manifest.replace(/pnpm@[\d.]+/, 'pnpm@0.0.1'), lock), /package manager/);
  assert.throws(
    () => checkLockfile(manifest.replace(/"typescript": "[^"]+"/, '"typescript": "0.0.1"'), lock),
    /typescript/,
  );
  project.setIn(['importers', '.', 'devDependencies', 'extra'], {});
  assert.throws(() => checkLockfile(manifest, manager.toString() + project.toString()), /dependency list/);
});

test('invalid manifest data is rejected before comparing pins', () => {
  for (const bad of ['null', '{}', '{"devDependencies": []}'])
    assert.throws(() => checkLockfile(bad, lock), /manifest/);
});

test('missing or malformed lockfile documents fail closed', () => {
  for (const broken of ['', lock.split('\n---\n')[0] ?? '', lock + '\n---\n{}', lock + '\nbad: [']) {
    assert.throws(() => checkLockfile(manifest, broken), /lockfile/);
  }
});
