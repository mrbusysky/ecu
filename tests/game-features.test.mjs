import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (file) => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const guide = () => read('skills/unreal-standards/references/game-features.md');

test('Game Feature review uses supplied records and stops when guidance is missing', () => {
  const entry = read('skills/review-game-features/SKILL.md');
  assert.match(entry, /^argument-hint: "<question>"$/m);
  assert.ok(entry.includes('`$ARGUMENTS`'));
  assert.ok(entry.includes('`${ECU_ROOT}/skills/unreal-standards/references/game-features.md`'));
  assert.match(entry, /supplied evidence only/i);
  assert.match(entry, /stop before project scans, editor discovery, activation or changes/i);
  assert.match(entry, /guide is missing.*stop/i);
  assert.match(entry, /ordinary plugin dependency reviews.*existing workflow/i);
  assert.doesNotMatch(entry, /\/scripts\/|\/ecu:|disable-model-invocation:\s*true/);
});

test('Game Feature requests branch before generic scans, plugin scaffolding or review fixes', () => {
  for (const [name, start] of [
    ['plan', 'Choose the workflow'],
    ['new-editor-plugin', '## 1.'],
    ['review', 'For C++ review'],
  ]) {
    const body = read('skills/' + name + '/SKILL.md');
    const route = body.split('\n\n').find((p) => p.includes('game-features.md'));
    assert.ok(route && body.indexOf(route) < body.indexOf(start), name);
    assert.match(route, /Game Feature.*Modular Gameplay/i);
    assert.match(route, /diagnosis.*supplied-record review.*supplied evidence only/i);
    assert.match(route, /stop/i);
    if (name === 'new-editor-plugin') assert.match(route, /skip.*scaffold/i);
  }
});

test('Game Feature review checks real consumers even on a clean strict report', () => {
  const text = guide();
  assert.match(text, /module-graph\.mjs.*--path.*projectDir.*--affected.*--strict/);
  assert.match(text, /impact\.consumers.*via/);
  assert.match(text, /impact\.changed.*modules\[\]\.dependsOn/);
  assert.match(text, /core game.*(?:never|must not).*Build\.cs/i);
  assert.match(text, /GameFeatures.*ModularGameplay.*engine/i);
  assert.match(text, /if both sides need.*(?:state|identify|specify).*neutral runtime plugin.*module/i);
  assert.match(text, /project-owned module.*feature.*depend on the game/i);
  assert.match(text, /--strict.*(?:miss|cannot|does not)/i);
});

test('Game Feature delivery requires the right receiver, context and reversible ownership', () => {
  const text = guide();
  assert.match(text, /Installed.*Registered.*Loaded.*Active/);
  assert.match(text, /plugin state.*ShouldApplyToWorldContext/i);
  assert.match(text, /UGameFrameworkComponentManager/);
  assert.match(text, /AddGameFrameworkComponentReceiver.*RemoveGameFrameworkComponentReceiver/);
  assert.match(text, /AddComponentRequest.*AddExtensionHandler/);
  assert.match(text, /OnGameFeatureDeactivating.*(?:release|reset)/i);
  assert.match(text, /ExtensionRemoved.*engine exit/i);
  assert.match(text, /PauseDeactivationUntilComplete.*once.*game thread.*after.*return/i);
  assert.match(text, /(?:reactivat|second cycle).*control/i);
});

test('Game Feature evidence distinguishes packaging, loading and runtime delivery without editor actions', () => {
  const text = guide();
  assert.match(text, /GameFeatureData.*primary asset/i);
  assert.match(text, /cook.*stag.*mount/i);
  assert.match(text, /client.*server.*bundle/i);
  assert.match(text, /no editor discovery/i);
  assert.match(text, /GameFeaturesToolset.*restricted/i);
  assert.match(text, /Unknown.*(?:transition|error)/i);
});
