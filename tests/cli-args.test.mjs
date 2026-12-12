import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs, requireArg, optionalArg } from '../scripts/lib/cli.mjs';

test('parses values and flags', () => {
  assert.deepEqual(parseArgs(['--name', 'MyTool', '--dry-run']), { name: 'MyTool', 'dry-run': true });
});

test('rejects stray arguments', () => {
  assert.throws(() => parseArgs(['MyTool']), /Unexpected argument/);
});

test('requireArg explains what is missing', () => {
  assert.throws(() => requireArg({}, 'name', 'x --name A'), /--name/);
  assert.equal(requireArg({ name: 'A' }, 'name', ''), 'A');
});

test('optionalArg falls back for missing values and bare flags', () => {
  assert.equal(optionalArg({ type: 'Runtime' }, 'type', 'Editor'), 'Runtime');
  assert.equal(optionalArg({}, 'type', 'Editor'), 'Editor');
  assert.equal(optionalArg({ type: true }, 'type', 'Editor'), 'Editor');
});
