import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseFrontmatter } from '../scripts/lib/targets/text.mjs';

const read = (file) => readFileSync(new URL('../skills/' + file, import.meta.url), 'utf8');
const skill = (name) => read(name + '/SKILL.md');
const guide = read('unreal-standards/references/gameplay-ui.md');

test('trace-gameplay-ui takes a question and requires the shared guide even for supplied records', () => {
  const { data, body } = parseFrontmatter(skill('trace-gameplay-ui'));
  assert.match(data.description, /gameplay UI.*UMG.*Slate.*CommonUI.*focus.*input routing.*callbacks.*values/i);
  assert.equal(data['argument-hint'], '<question>');
  assert.notEqual(data['disable-model-invocation'], true);
  assert.ok(body.includes('`$ARGUMENTS`'));
  const route = body.split('\n\n').find((p) => p.includes('${ECU_ROOT}/skills/unreal-standards/references/gameplay-ui.md'));
  assert.match(route, /before answering.*records.*read-only.*unavailable.*supplied evidence only.*stop/i);
  assert.match(body, /editor Details.*tabs.*editor workflows/i);
});

test('gameplay UI excludes in-play package checks and leaves missing dirty state unresolved', () => {
  const live = guide.split('## Use existing UE 5.9 observations')[1];
  const safeguard = live.split('\n').find((line) => line.includes('AssetToolset.IsDirty'));
  assert.match(safeguard, /during play.*play state is uncertain.*skip.*AssetToolset\.IsDirty.*GetCurrentLevel/i);
  assert.match(safeguard, /false.*play.mode errors.*unknown/i);
  assert.match(safeguard, /before.*after.*never.*stop.*play/i);
  const example = skill('unreal-mcp').split('\n\n').find((p) => p.includes('EditorToolset.LevelToolset.GetCurrentLevel'));
  assert.match(example, /outside (?:Play In Editor|PIE)/i);
});

test('gameplay UI symptoms reach read-only diagnosis before graph, fix or editor steps', () => {
  const link = '${ECU_ROOT}/skills/unreal-standards/references/gameplay-ui.md';
  for (const name of ['fix-bug', 'unreal-mcp']) {
    const { data, body } = parseFrontmatter(skill(name));
    assert.match(data.description, /gameplay UI/i);
    if (name === 'fix-bug') assert.match(data.description, /UMG.*CommonUI/i);
    const route = body.split('\n\n').find((p) => p.includes(link));
    assert.ok(route && body.indexOf(route) < body.indexOf('/references/blueprints.md'), name);
    assert.match(route, /read-only/i);
    assert.match(route, /unavailable.*supplied evidence only.*stop/i);
    if (name === 'fix-bug') assert.match(route, /stop before.*tests.*fix/i);
    else assert.match(route, /skip discovery.*first missing fact/i);
  }
});

test('gameplay UI requires matched identities, dispatch evidence and bounded history', () => {
  for (const check of [
    /local player.*Slate user.*never assume/i, /ObjectId.*WidgetId.*different/i,
    /Construct.*Destruct.*same (?:object|instance)/i, /persistent.*action bar.*reachability/i,
    /one broadcast.*two.*handles.*same receiver/i, /SetText.*legacy.*same text block/i,
    /missing interval.*unknown/i, /simulated.*physical/i, /Widget Blueprint.*supplied evidence only/i,
    /never.*(?:start|enable).*recording.*PIE/i, /do not.*GetFocusState.*Blueprint/i,
    /GetCurrentFocus.*snapshot/i, /empty result.*FocusReceived/i, /never.*getters.*bindings/i,
    /all deliveries.*same event/i,
  ]) assert.match(guide, check);
});

test('gameplay UI distinguishes a display mismatch from a missed refresh and reports gaps', () => {
  const delivery = guide.split('## Check delivery')[1].split('\n## ')[0];
  assert.match(delivery, /mismatch alone.*correct/i);
  assert.match(delivery, /stale only.*source.*earlier value.*refresh/i);
  assert.match(delivery, /independent evidence.*cause/i);
  assert.match(delivery, /existing record.*live source.*last writer/i);
  assert.match(delivery, /explicitly.*focus.*unknown.*simulated.*physical.*unverified/i);
});
