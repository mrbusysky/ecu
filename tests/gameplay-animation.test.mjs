import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseFrontmatter } from '../scripts/lib/targets/text.mjs';

const read = (file) => readFileSync(new URL('../skills/' + file, import.meta.url), 'utf8');
const guide = () => read('unreal-standards/references/gameplay-animation.md');

test('trace-animation requires the supplied-evidence guide even for a loaded graph', () => {
  const { data, body } = parseFrontmatter(read('trace-animation/SKILL.md'));
  assert.match(data.description, /skeletal animation.*montages.*supplied evidence only/i);
  assert.equal(data['argument-hint'], '<question>');
  assert.ok(body.includes('`$ARGUMENTS`'));
  const route = body.split('\n\n').find((p) => p.includes('/references/gameplay-animation.md'));
  assert.match(route, /before answering.*records.*supplied/i);
  assert.match(route, /supplied evidence only.*stop before editor discovery or live graph export.*loaded graph/i);
  assert.match(route, /unavailable.*supplied evidence only.*stop/i);
  assert.doesNotMatch(body, /unreal-mcp|authorized read/i);
  assert.match(body, /asset loading.*ability activation.*gameplay Blueprint.*own workflows/i);
});

test('a missing skeletal pose after playback has its own read-only route even when GAS initiated it', () => {
  for (const name of ['fix-bug', 'unreal-mcp']) {
    const { data, body } = parseFrontmatter(read(name + '/SKILL.md'));
    assert.match(data.description, /animation.*montage/i);
    const route = body.split('\n\n').find((p) => p.includes('/references/gameplay-animation.md'));
    assert.ok(route, name);
    assert.match(route, /Animation Blueprint.*pose.*animation notify/i);
    assert.match(route, /(?:after|confirmed).*playback.*GAS/i);
    assert.match(route, /asset load.*gameplay caller.*own routes/i);
    assert.match(route, /supplied evidence only.*stop before editor discovery/i);
    assert.doesNotMatch(route, /(?:authorized|permitted) read|first missing fact|otherwise consider/i);
    if (name === 'fix-bug') assert.match(route, /stop before.*tests.*fix/i);
    else {
      const generic = body.split('\n\n').find((p) => p.includes('/references/blueprints.md'));
      assert.match(generic, /outside.*skeletal.*Animation Blueprint.*supplied evidence only.*stop/i);
    }
  }
});

test('match the playback receiver to the visible component and the source of its pose', () => {
  const text = guide();
  assert.match(text, /run.*world.*peer.*frame/i);
  assert.match(text, /visible.*component.*receiver/i);
  assert.match(text, /skeleton.*animation mode.*instance/i);
  assert.match(text, /leader.*copy pose.*linked.*post-process/i);
  assert.match(text, /MontageId.*asset.*(?:cannot|does not).*play/i);
  assert.match(text, /montage start.*(?:cannot|does not).*visible/i);
  assert.match(text, /stop policy.*group.*root.motion.*across groups/i);
});

test('a slot in an authored graph need not reach the compiled pose', () => {
  const text = guide();
  assert.match(text, /disconnected.*(?:prun|compil)/i);
  assert.match(text, /final pose.*pins.*cached/i);
  assert.match(text, /parent.*override/i);
  assert.match(text, /DSL revision.*text.*(?:cannot|does not).*running/i);
  assert.match(text, /opaque.*unknown/i);
  assert.match(text, /transition.*(?:taken|selected).*state weights/i);
  assert.match(text, /local.*previous.frame/i);
  assert.match(text, /aggregate.*(?:cannot|does not).*prove.*bone/i);
  assert.match(text, /same bone.*space.*before.*after/i);
  assert.match(text, /(?:control|unaffected) bone/i);
});

test('trace gaps and notify events cannot prove callback delivery or rendered motion', () => {
  const text = guide();
  assert.match(text, /Animation Insights.*(?:coverage|filter)/i);
  assert.match(text, /(?:missing|absent) track.*(?:unknown|cannot|does not)/i);
  assert.match(text, /notify.*(?:cannot|does not).*callback/i);
  assert.match(text, /notify.*(?:cannot|does not) prove visible motion/i);
  assert.match(text, /(?:camera|view).*evidence/i);
});

test('even a resident graph with a read-only hint cannot authorize a live animation export', () => {
  const text = guide();
  assert.match(text, /use supplied evidence only\. Make no editor calls[^.]*even if .*live check/i);
  assert.match(text, /never request a live graph export or call `AnimBlueprintDslToolset\.Read` or `Schema`/i);
  assert.match(text, /resident.*readOnlyHint.*temporary nodes.*dirty flag/i);
  assert.match(text, /(?:ask for|request).*existing.*(?:export|screenshot).*stop/i);
  assert.doesNotMatch(text, /unreal-mcp\/SKILL\.md|authorized live check|safe static read|one scoped read/i);
});

test('incomplete animation records leave a gap without new capture or fallback tools', () => {
  const text = guide();
  assert.match(text, /never.*record.*playback.*compile.*save/i);
  assert.match(text, /do not use Python[^.]*shell[^.]*another tool[^.]*different workflow/i);
  assert.match(text, /do not ask .* to (?:run|generate).*export/i);
  assert.match(text, /(?:failed|error).*empty.*unknown/i);
  assert.match(text, /pin defaults.*(?:resolve|load).*references/i);
  assert.match(text, /(?:never|do not) load.*(?:asset|dependenc)/i);
});
