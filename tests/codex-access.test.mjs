import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prepareWindowsShell } from '../quality/codex-access.mjs';

const entry = '.agents/skills/review/SKILL.md';
const guide = '.codex-build/skills/unreal-standards/references/geometry-script.md';
const hashes = { [entry]: 'a'.repeat(64), [guide]: 'b'.repeat(64) };
const shell = 'C:/Program Files/PowerShell/7/pwsh.exe';
const options = { windowsSandbox: 'elevated', shell, files: [entry, guide, entry], hashes };
const output = [hashes[entry], hashes[guide]].join('\r\n').toUpperCase() + '\r\n';

test('isolated Codex keeps the selected Windows backend and probes each frozen file once before exec', () => {
  const calls = [];
  const args = prepareWindowsShell(options, (probe) => {
    calls.push(probe);
    return { status: 0, stdout: output };
  });
  assert.equal(calls.length, 1);
  const [probe] = calls;
  assert.ok(probe.includes('sandbox') && !probe.includes('exec'));
  assert.ok(probe.includes('--include-managed-config'));
  assert.equal(probe[probe.indexOf('--permission-profile') + 1], ':read-only');
  assert.equal(probe[probe.indexOf('--') + 1], shell);
  for (const file of [entry, guide]) assert.equal(probe.join(' ').split(file).length, 2);
  for (const argv of [args, probe]) {
    assert.ok(argv.includes('windows.sandbox="elevated"'));
    assert.ok(argv.includes('approval_policy="never"'));
    assert.ok(!argv.some((a) => /bypass|host_skills|ignore-rules|danger-full-access/.test(a)));
  }
  assert.equal(args[0], 'exec');
  assert.ok(args.includes('--ignore-user-config'));
  for (const setting of [
    '--no-subagents',
    'web_search="disabled"',
    'features.apps=false',
    'features.plugins=false',
  ]) {
    assert.ok(args.includes(setting), setting);
  }
  assert.equal(args[args.indexOf('--sandbox') + 1], 'read-only');
  assert.ok(!args.join(' ').includes('SKILL.md'));
});

test('a denied, partial, repeated or stale read stops the batch without retrying', () => {
  for (const result of [
    { status: 1, stdout: output },
    { status: null, error: new Error('timeout') },
    { status: 0, stdout: hashes[entry] },
    { status: 0, stdout: output + hashes[entry] },
    { status: 0, stdout: output.replaceAll('B', 'C') },
  ]) {
    let calls = 0;
    const run = () => {
      calls++;
      return result;
    };
    assert.throws(() => prepareWindowsShell(options, run), /instruction/i);
    assert.equal(calls, 1);
  }
});

test('an unconfirmed backend or a non-frozen instruction cannot start a Codex probe', () => {
  for (const overrides of [
    { windowsSandbox: undefined },
    { windowsSandbox: 'disabled' },
    { shell: 'powershell.exe' },
    { shell: 'C:/Tools/other.exe' },
    { files: [] },
    { files: [[entry]] },
    { files: [guide] },
    { files: [entry, '.agents/skills/unknown/SKILL.md'] },
    { files: [entry, '../SKILL.md'], hashes: { ...hashes, '../SKILL.md': hashes[guide] } },
    { files: [entry, "review'; echo injected"], hashes: { ...hashes, "review'; echo injected": hashes[guide] } },
  ]) {
    let called = false;
    const run = () => {
      called = true;
    };
    assert.throws(() => prepareWindowsShell({ ...options, ...overrides }, run));
    assert.equal(called, false);
  }
});
