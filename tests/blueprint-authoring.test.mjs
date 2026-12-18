import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseFrontmatter } from '../scripts/lib/targets/text.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (name) => fs.readFileSync(root + name, 'utf8');
const skill = (name) => read(`skills/${name}/SKILL.md`);
const rule = (name) => read(`skills/unreal-standards/references/${name}.md`);

test('the Blueprint entry puts read-only diagnosis first and separates explicit Actor edits', () => {
  const { data, body } = parseFrontmatter(skill('blueprint'));
  assert.match(data.description, /existing gameplay Blueprint/i);
  assert.equal(data['argument-hint'], '[object-path] <question>');
  assert.notEqual(data['disable-model-invocation'], true);
  assert.ok(body.includes('`$ARGUMENTS`'));
  const readOnly = body.indexOf('${ECU_ROOT}/skills/unreal-standards/references/blueprints.md');
  const authoring = body.indexOf('${ECU_ROOT}/skills/unreal-standards/references/blueprint-authoring.md');
  assert.ok(readOnly > 0 && authoring > readOnly, 'read-only blueprints.md must precede blueprint-authoring.md');
  assert.match(body, /read-only/i);
  assert.match(body, /(?:unavailable|missing|inaccessible).*supplied evidence only/i);
  assert.match(body, /Widget.*Level.*Animation Blueprint.*supplied evidence only.*stop/i);
  assert.match(body, /never read `blueprint-authoring\.md` or enter authoring.*diagnostic hypothesis/i);
  assert.match(body, /explicitly requested single-scope edit.*existing Actor Blueprint.*blueprint-authoring\.md/i);
  assert.match(body, /creation.*migration.*stop/i);
  assert.match(body, /During diagnosis, stop before any build, compilation, edit or save/i);
});

test('read-only Blueprint diagnosis keeps zero transitive link into authoring', () => {
  const guide = rule('blueprints');
  assert.doesNotMatch(guide, /blueprint-authoring\.md/);
  assert.match(guide, /Never edit or compile to test or confirm a diagnostic hypothesis/i);
});

test('Blueprint authoring enforces UE 5.9 revision, connectivity, bypass and save safeguards', () => {
  const guide = rule('blueprint-authoring');
  for (const check of [
    /existing Actor Blueprint/i,
    /Widget.*Level.*Animation Blueprint/i,
    /C\+\+.*default/i,
    /C\+\+ Blueprint exposure/i,
    /UBlueprintDslToolset::Read/,
    /UBlueprintDslToolset::Edit/,
    /Docs.*Schema/i,
    /OldString.*NewString/i,
    /Revision/,
    /bReplaceAll\s*=\s*false/,
    /NonTransactableToolCall/,
    /EntryFallbacks/,
    /bDslOmitted\s*=\s*true.*normal clean case/i,
    /bDslOmitted\s*=\s*false.*reformatted/i,
    /BlueprintGraphEditor/,
    /CompileBlueprint/,
    /ApplyInstanceChanges/,
    /Save All/i,
    /source node and pin to destination node and pin/i,
    /undo.*redo/i,
    /stale revision/i,
    /never replay/i,
    /single-asset save/i,
  ]) {
    assert.match(guide, check, 'blueprint-authoring.md missing ' + check);
  }
  const stopTable = guide.split('## Stop conditions')[1] ?? '';
  assert.doesNotMatch(stopTable, /bDslOmitted/, 'bDslOmitted=true is normal and must not be a stop failure');
  assert.match(rule('python'), /unreal\.BlueprintGraphEditor.*FGraphDslService.*AIAccessMode/i);
  const cases = JSON.parse(read('tests/fixtures/skill-evaluations.json'));
  assert.match(cases.blueprintEditScope.action, /Save All/i);
  assert.match(cases.blueprintEditFailure.action, /never replay/i);
  assert.doesNotMatch(cases.blueprintEditFailure.fixture, /bDslOmitted/);
  assert.match(cases.blueprintEditConnectivity.verdict, /swapped/i);
});
