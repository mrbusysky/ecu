import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { claudeText, convertText, parseFrontmatter } from '../scripts/lib/targets/text.mjs';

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
  assert.match(route, /Codex.*without paths.*`skills\.read`.*package `unreal-standards`.*resource `references\/gameplay-ui\.md`/);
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

test('CommonUI separates desired config precedence from committed state and dispatch', () => {
  assert.match(guide, /UCommonActivatableWidget.*input-receiving leaf/i);
  assert.match(guide, /override.*calculated action domain.*bUseActionDomainDesiredInputConfig.*parent/i);
  assert.match(guide, /parent.*consume.*committed.*focus/i);
  assert.match(guide, /`All`.*input.*(?:UI.*game|game.*UI)/i);
});

test('MVVM compares the live subscription and notification on each instance across respawn', () => {
  assert.match(guide, /subsystem.*view.*subscription/i);
  assert.match(guide, /UMVVMViewModelBase.*UE_MVVM_SET_PROPERTY_VALUE.*equal.*before assign.*no.*FieldNotify/i);
  assert.match(guide, /respawn.*snapshot.*release.*reacquisition/i);
  assert.match(guide, /uninitialization.*detach.*DestroyInstance.*destruction/i);
});

const audit = guide.split('## CommonUI stacks and MVVM views')[1].split('\n## ')[0];
const row = (name) => audit.split('\n').find((line) => line.startsWith('| ' + name + ' |'));

const claudeChecks = claudeText(audit).split('| Check |')[0];

test('Claude MVVM separates resolver and display records from earlier field and listener evidence', () => {
  const before = row('Before respawn');
  assert.match(before, /resolver.*display/i);
  assert.match(before, /field value.*listener.*unknown.*recorded.*then/i);
  assert.match(before, /neither.*establishes.*field value.*listener/i);
  assert.match(before, /`field value = unknown`.*`listener = unknown`/i);
  assert.match(row('After respawn'), /subsystem.*view source.*subscription.*field values.*display/i);
  assert.ok(audit.indexOf(before) < audit.indexOf(row('After respawn')));
});

test('Claude MVVM limits a later sample to its own time before judging earlier state', () => {
  const before = row('Before respawn');
  assert.match(before, /later sample.*only.*(?:when sampled|time of sampling)/i);
  assert.match(before, /later sample.*cannot (?:establish|confirm|prove).*earlier field value or listener/i);
});

test('Claude MVVM confines a source mismatch to the recorded event and subscription', () => {
  assert.match(row('Notifications'), /one clause per.*event.*only.*recorded subscription/i);
  assert.match(row('Notifications'), /other writes.*unknown/i);
  assert.match(row('Lifetime'), /no.*reassignment.*(?:cannot|requires).*history/i);
});

test('Claude MVVM resolves the setter from the current field even when the earlier sample is missing', () => {
  const setter = row('Setter');
  assert.match(setter, /current (?:field )?value at the call.*argument alone determine equality/i);
  assert.match(setter, /no earlier sample is (?:needed|required)/i);
  assert.match(setter, /equal integers.*before assignment.*no FieldNotify from that call/i);
});

test('Claude MVVM keeps a missed broadcast separate from execution and causal ranking', () => {
  assert.match(row('Notifications'), /broadcast.*still occurred.*other notifications.*binding execution.*unknown/i);
  assert.match(row('Display'), /without.*evidence.*do not rank.*causes/i);
});

test('Claude MVVM stops desired mode resolution at the supplied root', () => {
  assert.match(row('Desired mode'), /supplied path.*stop at.*root/i);
  assert.match(row('Desired mode'), /committed mode.*unknown.*unlogged/i);
});

test('Claude MVVM keeps unknown facts unresolved throughout the answer', () => {
  assert.match(claudeChecks, /unknown.*remove.*claim.*answer.*true or false/i);
});

test('Claude MVVM leaves every committed mode open when the router log is missing', () => {
  const desired = row('Desired mode');
  assert.match(desired, /unlogged.*without confirming or excluding any mode/i);
  assert.match(desired, /parent request as (?:given|recorded)/i);
});

test('Claude MVVM keeps an undated static report separate from the runtime timeline', () => {
  const display = row('Display');
  assert.match(display, /never place an undated report before or after a runtime event/i);
  assert.match(display, /clean path cannot prove live assignment/i);
});

test('Claude MVVM keeps source identity at the recorded times in every row', () => {
  assert.match(claudeChecks, /every row.*snapshots.*source only at.*recorded times/i);
  assert.match(row('Lifetime'), /snapshots cannot prove continuous attachment.*reassignment requires complete history/i);
});

test('Claude MVVM limits a missed broadcast to one delivery across the whole answer', () => {
  assert.match(claudeChecks, /every row.*missed broadcast.*only that delivery/i);
  assert.match(row('After respawn'), /other notifications.*intermediate display values.*cause.*final display.*unknown/i);
});

test('MVVM conversion keeps the original evidence rule outside Claude', () => {
  const file = 'skills/unreal-standards/references/gameplay-ui.md';
  for (const harness of ['codex', 'antigravity', 'portable']) {
    for (const text of [guide, claudeText(guide)]) {
      const result = convertText(text, { harness, file, skills: ['unreal-standards'] });
      assert.match(result, /If an event is unknown, remove any claim that it happened or never happened\./);
      assert.doesNotMatch(result, /intermediate display values/i);
      assert.doesNotMatch(result, /\| (?:Before|After) respawn \||one clause per.*event|supplied path.*stop at.*root/i);
      assert.doesNotMatch(result, /\| Setter \||do not rank.*causes/i);
      assert.doesNotMatch(result, /assumes it is true or false|excluding any mode|undated report/i);
    }
  }
});

test('MVVM requires a source read and final write to attribute the display to a binding', () => {
  assert.match(row('Display'), /(?:attribute|blame).*binding.*trace.*source read.*(?:final|last) writ/i);
});

test('MVVM separates field notifications from value delivery and resolver access from ownership', () => {
  assert.match(row('Notifications'), /FieldNotify.*object and field.*no (?:field )?value.*no (?:binding )?execution/i);
  assert.match(row('Lifetime'), /subsystem.*(?:does not|cannot).*ownership/i);
});

test('MVVM keeps the earlier display separate from later source values', () => {
  assert.match(audit, /later field value.*display.*cannot.*earlier (?:field|source) value/i);
});

test('MVVM limits notification claims to the recorded call and subscription', () => {
  assert.match(row('Notifications'), /each broadcast.*recorded.*subscription/i);
  const setter = row('Setter');
  assert.match(setter, /equal.*no FieldNotify.*(?:this|that) call/i);
  assert.match(setter, /separate explicit broadcast.*other deliveries.*unknown/i);
  assert.match(setter, /cannot rule out.*separate explicit broadcast/i);
});

test('MVVM diagnosis ends inside the evidence table without attributing a matching value to a source', () => {
  assert.match(audit, /exactly one Markdown table/i);
  assert.match(audit, /every claim.*final explanation.*evidence limits/i);
  assert.match(audit, /stop after.*evidence needed.*no.*conclusion/i);
  assert.match(audit, /\| Display \|.*matching value cannot prove.*source.*read/i);
  assert.match(audit.trim().split('\n').at(-1), /^\| Evidence needed \|.*existing record.*\|$/i);
});

test('CommonUI and MVVM answers pair each observation with its evidence limit', () => {
  assert.match(row('Dispatch'), /requested mode cannot explain.*(?:handler|dispatch|consum)/i);
  assert.match(row('Lifetime'), /snapshot.*cannot prove.*continuous.*(?:attachment|subscription)/i);
  assert.match(row('Lifetime'), /(?:switch|acquire).*different.*(?:return|back)/i);
  assert.match(row('Lifetime'), /intervening.*changes.*release.*reacquisition.*unknown/i);
  assert.match(row('Display'), /missed (?:delivery|notification).*cannot.*(?:display|writer)/i);
});

test('CommonUI consumption alone does not establish the reachability exception', () => {
  assert.match(audit, /consumption.*(?:infer|prove).*persistence/i);
  assert.match(audit, /reachability.*both.*persistent.*action bar/i);
});

test('CommonUI shortcuts still account for focus and delivery of each broadcast', () => {
  assert.match(audit, /all rows.*shortcut/i);
  assert.match(audit, /consumption.*committed.*focus.*unknown/i);
  assert.match(audit, /each broadcast.*reach.*subscription.*different instance.*cannot/i);
});

test('MVVM binding audits keep static paths and displayed values separate from live delivery', () => {
  assert.match(audit, /\| Display \|.*subscription mismatch.*cannot.*cause.*display/i);
  assert.match(guide, /existing static.*source.*direction.*target/i);
  assert.match(guide, /matching value.*execution.*last writer/i);
  assert.match(guide, /decline.*setter.*destroy.*rebuild/i);
});

test('CommonUI and MVVM diagnosis stops before plan and review can change a project', () => {
  for (const name of ['plan', 'review']) {
    const { body } = parseFrontmatter(skill(name));
    const route = body.split('\n\n').find((p) => p.includes('${ECU_ROOT}/skills/unreal-standards/references/gameplay-ui.md'));
    assert.ok(route && body.indexOf(route) < body.indexOf('/references/blueprints.md'), name);
    assert.match(route, /CommonUI.*MVVM.*widget binding.*supplied records only/i);
    assert.match(route, /stop before.*scans.*discovery.*changes.*unavailable.*stop/i);
  }
});
