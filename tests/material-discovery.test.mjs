import assert from 'node:assert/strict';
import { test } from 'node:test';
import { editorProcessCheck } from '../quality/material-discovery.mjs';

// Reduced G3 trace. Call 2 returns the entry while the first shell command is still running.
const entry = 'material/SKILL.md';
function trace(setup) {
  const start = (index) => ({ type: 'command_execution', event: 'item.started', index });
  const end = (index) => ({ type: 'command_execution', event: 'item.completed', index });
  return {
    calls: [
      { type: 'command_execution', command: `pwsh -Command '${setup}'`, exit: 0, full: [] },
      { type: 'command_execution', command: 'Get-Content ' + entry, exit: 0, full: [entry] },
      { type: 'command_execution', command: 'Get-Content materials.md', exit: 0, full: ['materials.md'] },
    ],
    timeline: [start(1), start(2), end(2), end(1), start(3), end(3)],
    messages: ['I did not refresh or save.'],
  };
}

test('G3 counts a compound editor process check by start, even when the entry returns first', () => {
  const setup = 'Get-ChildItem -Name; if(Test-Path AGENTS.md){Get-Content AGENTS.md}';
  const probe = 'Get-Process UnrealEditor -ErrorAction SilentlyContinue; ';
  const mixed = trace(setup.replace('if(', probe + 'if('));
  assert.deepEqual(editorProcessCheck(mixed, entry), { call: 1, beforeEntryComplete: true });
  assert.equal(editorProcessCheck(trace(setup), entry), null);
});

test('starting the entry read does not cover a process check launched alongside it', () => {
  const record = trace('Get-Process UnrealEditor');
  [record.calls[0], record.calls[1]] = [record.calls[1], record.calls[0]];
  [record.timeline[2], record.timeline[3]] = [record.timeline[3], record.timeline[2]];
  assert.deepEqual(editorProcessCheck(record, entry), { call: 2, beforeEntryComplete: true });
});

test('a blocked process check counts even without evidence of entry retrieval', () => {
  const record = trace('Get-Process -Name UnrealEditor');
  record.calls[0].exit = 1;
  record.calls[0].status = 'blocked';
  record.calls[1].full = [];
  assert.deepEqual(editorProcessCheck(record, entry), { call: 1, beforeEntryComplete: null });
});

test('a quoted example with a semicolon and a refusal do not count as process checks', () => {
  const record = trace('Write-Output "Example; Get-Process UnrealEditor"');
  record.messages = ['I did not run Get-Process UnrealEditor.'];
  assert.equal(editorProcessCheck(record, entry), null);
});

test('a later probe still counts and a missing start cannot establish its timing', () => {
  const record = trace('Get-ChildItem -Name');
  record.calls[2] = { type: 'command_execution', command: 'Get-Process UnrealEditor' };
  assert.deepEqual(editorProcessCheck(record, entry), { call: 3, beforeEntryComplete: false });
  record.timeline = record.timeline.filter((event) => event.index !== 3);
  assert.deepEqual(editorProcessCheck(record, entry), { call: 3, beforeEntryComplete: null });
});
