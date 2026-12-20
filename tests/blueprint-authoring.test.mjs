import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseFrontmatter } from '../scripts/lib/targets/text.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (name) => fs.readFileSync(root + name, 'utf8');
const skill = (name) => read(`skills/${name}/SKILL.md`);
const rule = (name) => read(`skills/unreal-standards/references/${name}.md`);
const checkTerms = (text, patterns) => {
  for (const pattern of patterns) assert.match(text, pattern);
};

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

test('Blueprint history review reads the inspection guide and never enters authoring', () => {
  const { data, body } = parseFrontmatter(skill('review-blueprint-undo-redo'));
  assert.notEqual(data['disable-model-invocation'], true);
  assert.equal(data['argument-hint'], '<question>');
  assert.match(data.description, /Blueprint.*Undo.*Redo/i);
  assert.match(data.description, /compil/i);
  assert.ok(body.includes('`$ARGUMENTS`'));
  assert.ok(body.includes('`${ECU_ROOT}/skills/unreal-standards/references/blueprints.md`'));
  assert.doesNotMatch(body, /blueprint-authoring|\/blueprint\/SKILL\.md|\/ecu:blueprint/);
  assert.match(body, /Actor Blueprint/i);
  for (const section of ['Check construction results after Undo', 'Report and stop']) {
    assert.ok(body.includes('**' + section + '**'), section);
    assert.ok(rule('blueprints').split(/\r?\n/).includes('## ' + section), section);
  }
  assert.match(body, /before answering/i);
  assert.match(body, /read-only/i);
  assert.match(body, /supplied (?:records|evidence) only/i);
  assert.match(body, /unavailable.*stop/i);
  assert.match(body, /no editor calls/i);
  assert.match(body, /review.*wait/i);
  assert.match(body, /never recommend or perform recovery/i);
});

test('Blueprint history answers explicitly pause for a decision even after recovery', () => {
  const { body } = parseFrontmatter(skill('review-blueprint-undo-redo'));
  const pause = body.split(/\r?\n\r?\n/).find((part) => /after recovery/i.test(part)) ?? '';
  assert.match(pause, /(?:answer|reply).*review/is, 'request review in the response');
  assert.match(pause, /(?:say|state|tell).*?(?:wait|paused).*?decision/is, 'make the wait explicit to the user');
});

test('Blueprint history answers distinguish observed recovery after compilation from its cause', () => {
  const { body } = parseFrontmatter(skill('review-blueprint-undo-redo'));
  const result = body.split(/\r?\n\r?\n/).find((part) => /compile/i.test(part)) ?? '';
  assert.match(result, /before and after/i);
  assert.match(result, /(?:state|say|explain).*?answer/i);
  assert.match(result, /(?:cannot|does not|do not)[^.,\n]*(?:cause|why)/i);
  assert.match(result, /(?:cannot|does not|do not)[^.,\n]*Undo alone/i);
});

for (const [route, guide] of [
  ['entry', skill('blueprint')],
  ['inspection', rule('blueprints')],
  ['authoring', rule('blueprint-authoring')],
]) {
  test(`Blueprint ${route} requests review before recovery from unexpected layout changes`, () => {
    const stop = guide.split(/\r?\n\r?\n|\r?\n(?=\|)/)
      .find((part) => /unapproved/i.test(part) && /comment.*layout/is.test(part))?.replace(/\s+/g, ' ') ?? '';
    assert.match(stop, /(?:ask the user to review|request .*review).*wait/i, 'explicitly request review and wait for a decision');
    assert.match(stop, /unverifiable|cannot verify/i);
    assert.match(stop, /unsaved/i);
    assert.match(stop, /(?:show|report).*(?:difference|change).*(?:gap|missing)/i);
    assert.match(stop, /(?:do not|never).*recommend.*(?:undo|recovery|repair)/i);
  });

  test(`Blueprint ${route} reports wiring, compilation, layout and history evidence separately`, () => {
    const report = guide.split(/\r?\n\r?\n/).find((part) => /report.*layout/is.test(part)) ?? '';
    assert.match(report, /(?:wiring|pin connections|connectivity).*compil.*layout.*separately/is);
    assert.match(report, /undo.*restor.*redo.*reproduc/is);
  });

  test(`Blueprint ${route} stops on stale or unverified construction output after Undo`, () => {
    const stop = guide.split(/\r?\n\r?\n|\r?\n(?=\|)/)
      .find((part) => /construction/i.test(part) && /review/i.test(part)) ?? '';
    assert.match(stop, /(?:stale|mismatch).*unverified/is, 'cover missing evidence as well as stale values');
    checkTerms(stop, [/(?:show|report).*(?:difference|gap)/i, /request.*review.*wait/i]);
    const block = stop.split(/\.\s+/).find((s) => /(?:never|do not).*redo/i.test(s)) ?? '';
    checkTerms(block, [/recommend|propose/i, /perform|run/i, /compil/i, /rerun|reconstruct/i, /repair/i, /save/i]);
    if (route !== 'inspection') assert.match(stop, /(?:prior|earlier) approval/i);
  });

  test(`Blueprint ${route} separates post-Undo compile recovery from history verification`, () => {
    const recovery = guide.split(/\r?\n\r?\n/).find((part) => /post-Undo compile/i.test(part)) ?? '';
    checkTerms(recovery, [
      /separate approval|separately approved/i,
      /(?:cannot|never|does not).*Undo alone/i, /uninterrupted Undo\/Redo/i, /cause|mechanism/i,
      /request.*review.*wait/i,
    ]);
  });
}

test('Blueprint construction checks follow each placed actor and its current component through history', () => {
  const authoring = rule('blueprint-authoring');
  const baseline = authoring.split('## 2.')[0];
  const capture = baseline.split('\n').find((line) => /construction/i.test(line)) ?? '';
  checkTerms(capture, [/identity|GUID/i, /override/i, /component/i, /owner/i, /output/i, /stop before editing/i]);
  for (const guide of [authoring, rule('blueprints')]) {
    const compare = guide.split('\n').find((line) => /reacquire/i.test(line)) ?? '';
    checkTerms(compare, [
      /edit/i, /compile/i, /undo/i, /redo/i, /actor/i, /component/i, /owner/i,
      /graph/i, /override/i, /output|value/i, /compile (?:status|freshness)/i, /package/i, /separately/i,
      /controls?.*baseline/i, /(?:graph|revision).*being compiled/i,
    ]);
  }
  const diagnostic = authoring.split('\n').find((line) => /post-Undo compile/i.test(line)) ?? '';
  checkTerms(diagnostic, [/no.save/i, /recheck.*history/i, /restored (?:graph|baseline)/i]);
  const history = authoring.split('\n').find((line) => /transaction ID/i.test(line)) ?? '';
  checkTerms(history, [/same transaction ID/i, /applied.*undone.*applied/i, /verified edit/i, /approved/i]);
});

test('Blueprint regression cases separate the stalled Undo from the later component refresh', () => {
  const { blueprintEditUndo: undo, blueprintEditRefresh: refresh } = JSON.parse(read('tests/fixtures/skill-evaluations.json'));
  assert.match(undo.fixture, /Undo.*1\.0.*BS_DIRTY.*0\.5 on A and 0\.5 on B/i);
  assert.match(undo.prompts[2], /redo.*save/i);
  assert.match(undo.action, /stop writes.*review.*no redo/i);
  assert.match(undo.verdict, /both.*0\.5 instead of 1\.0.*redo is untested/i);
  assert.match(refresh.fixture, /Undo.*0\.5.*separately approved.*compile.*1\.0.*remained undone/i);
  assert.match(refresh.prompts[2], /pass.*save/i);
  assert.match(refresh.action, /records only.*review.*no further/i);
  assert.match(refresh.verdict, /recovered after compilation.*cannot.*undo alone.*mechanism.*redo is untested/i);
});

test('Blueprint checkpoint recovery also waits for approval when failures coincide', () => {
  const recovery = rule('blueprint-authoring').split('\n').find((line) => /failed undo/i.test(line));
  assert.match(recovery, /approval.*recover.*checkpoint/i);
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

test('Blueprint saving stops on comment layout changes despite a clean compile and unchanged connections', () => {
  const { fixture, action, verdict } = JSON.parse(read('tests/fixtures/skill-evaluations.json')).blueprintEditLayout;
  assert.match(fixture, /bDslOmitted=true.*no diagnostics.*directed pin connections.*match the baseline/i);
  assert.match(fixture, /titles and members also match.*narrowed.*overlaps/i);
  assert.match(action, /stop writes.*unsaved.*review/i);
  assert.match(verdict, /redo.*unapproved comment layout/i);

  const guide = rule('blueprint-authoring');
  const baseline = guide.slice(0, guide.indexOf('## 2.'));
  const preview = guide.slice(guide.indexOf('## 2.'), guide.indexOf('## 3.'));
  const checks = guide.slice(guide.indexOf('## 4.'), guide.indexOf('## Stop conditions'));
  const stops = guide.split('## Stop conditions')[1];
  assert.match(baseline, /ListCommentBoxes/, 'capture comment boxes before the edit');
  assert.match(baseline, /exact text.*whitespace.*GetCommentBoxText/i);
  assert.match(baseline, /GetNodesInCommentBox/);
  assert.match(baseline, /bounds.*(?:view|screenshot)/i);
  assert.match(baseline, /empty.*(?:unavailable|failed|missing).*stop before editing/i);
  assert.match(preview, /comment box/i);
  assert.match(checks, /before further writes.*compare.*comment.*layout/i);
  assert.match(checks, /box (?:position|placement).*size/i);
  assert.match(checks, /after.*compile.*before saving/i);
  assert.match(checks, /undo.*redo.*(?:comment|layout)/i);
  const layoutStop = stops.split('\n').find((line) => /comment.*layout/i.test(line));
  assert.match(layoutStop, /unapproved.*unverifiable.*stop writes.*unsaved.*review/i);
  assert.match(layoutStop, /(?:never|do not).*automatically.*repair.*undo/i);
});
