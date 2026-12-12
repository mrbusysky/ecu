import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeTempDir, makeUnrealProject, removeDir } from './helpers.mjs';

const hook = fileURLToPath(new URL('../hooks/scripts/session-start.mjs', import.meta.url));

function start(harness, project, session, panel) {
  const event = harness === 'antigravity'
    ? { conversationId: session, workspacePaths: [project], cwd: project }
    : { session_id: session, cwd: project, source: 'resume' };
  const result = spawnSync(process.execPath, [hook, '--harness', harness], {
    encoding: 'utf8', input: JSON.stringify(event),
    env: {
      ...process.env, CLAUDE_PROJECT_DIR: project, CLAUDE_PLUGIN_DATA: path.join(project, 'data'),
      HOME: project, USERPROFILE: project, ECU_IN_EDITOR: panel ? '1' : '0',
    },
  });
  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(result.stdout);
  return harness === 'antigravity' ? output.injectSteps[0].systemMessage : output.hookSpecificOutput.additionalContext;
}

for (const harness of ['claude', 'codex', 'antigravity']) {
  test(`${harness} resumes its own pending build first, then a cross-client handoff`, (t) => {
    const root = makeTempDir('ecu restart ');
    t.after(() => removeDir(root));
    makeUnrealProject(root);
    const handoff = (dir) => {
      const plans = path.join(root, dir, 'plans');
      fs.mkdirSync(plans, { recursive: true });
      const note = path.join(plans, 'ecu-handoff.md');
      fs.writeFileSync(note, 'preserve my steps');
      return note;
    };
    const [own, other] = (harness === 'claude' ? ['.claude', '.agents'] : ['.agents', '.claude']).map(handoff);
    const first = start(harness, root, 'first', true);
    assert.ok(first.includes('ECU handoff waiting: ' + own), first);
    assert.ok(first.includes(other), 'also disclose the second pending build');
    assert.match(first, /in-editor/);
    assert.equal(fs.readFileSync(own, 'utf8'), 'preserve my steps');
    fs.renameSync(own, own + '.done');
    const next = start(harness, root, 'next', false);
    assert.ok(next.includes('ECU handoff waiting: ' + other), next);
    assert.doesNotMatch(next, /in-editor/);
    fs.renameSync(other, other + '.done');
    assert.doesNotMatch(start(harness, root, 'last', true), /handoff waiting/);
  });
}
