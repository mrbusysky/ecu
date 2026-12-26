import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { claudeText, convertText } from '../scripts/lib/targets/text.mjs';

const read = (file) => readFileSync(new URL('../skills/' + file, import.meta.url), 'utf8');
const guide = () => read('unreal-standards/references/animation-rigging.md');

test('Claude rigging reports mesh paths, per-limb evidence and build inclusion explicitly', () => {
  const report = claudeText(guide()).split('## Report the evidence')[1];
  assert.ok(report, 'missing Claude reporting instructions');
  assert.match(report, /each limb.*source mesh.*target mesh/i);
  assert.match(report, /parent.*solve.*per-limb.*unknown/i);
  assert.match(report, /preview.*build inclusion.*runtime.*unknown/i);
});

test('Claude rigging reporting leaves the shared diagnostic guide intact in other clients', () => {
  const file = 'skills/unreal-standards/references/animation-rigging.md';
  const source = guide();
  const shared = source.split('\n## Report the evidence')[0];
  for (const harness of ['codex', 'antigravity', 'portable']) {
    for (const text of [source, claudeText(source)]) {
      assert.equal(convertText(text, { harness, file, skills: ['unreal-standards'] }), shared, harness);
    }
  }
});

test('the animation description exposes the UE 5.9 boundary before any guide read', () => {
  const description = read('trace-animation/SKILL.md').split('\n').find((line) => line.startsWith('description:'));
  assert.match(description, /Control Rig.*IK Retargeter.*Experimental UAF.*no discovery/i);
});

test('rigging diagnosis stays with the two animation routes and stops before live work', () => {
  for (const name of ['trace-animation', 'fix-bug']) {
    const entry = read(name + '/SKILL.md');
    const route = entry.split(/\r?\n\r?\n/).find((p) => p.includes('/references/animation-rigging.md'));
    assert.ok(route, name);
    assert.match(route, /Control Rig.*IK Retargeter.*UAF/i);
    assert.match(route, /package `unreal-standards`.*`references\/animation-rigging\.md`/);
    assert.match(route, /supplied.*only.*stop before.*discovery.*edits/i);
    assert.match(route, /unavailable.*stop/i);
  }
});

test('IK Rig diagnosis stays offline after the failed UE 5.9 read-preservation check', () => {
  assert.match(guide(), /supplied records only.*decline live checks.*loaded rig/i);
  const history = readFileSync(new URL('../COMPATIBILITY.md', import.meta.url), 'utf8');
  const check = history.split(/\r?\n\*\*/).find((entry) => entry.includes('GetRetargetChainStartBone'));
  assert.ok(check, 'missing IK Rig read-preservation evidence');
  assert.match(check, /UE 5\.9\.0.*61469031/);
  assert.match(check, /returned.*ProbeStart.*attached.*transient.*controller/i);
  assert.match(check, /disk.*dirty state.*undo history.*unchanged/i);
  assert.match(check, /preservation.*failed.*supplied records only/i);
});

test('rigging distinguishes resolved skeleton paths, goal existence and per-op mappings', () => {
  const text = guide();
  assert.match(text, /source.*target.*mesh.*skeleton/i);
  assert.match(text, /start.*ancestor.*end/i);
  assert.match(text, /FK Chains.*Run IK Rig.*mapping/i);
  assert.match(text, /IK Chains.*parent.*goal/i);
  assert.match(text, /unmapped.*goal.*(?:exist|present|remain)/i);
  assert.match(text, /initialized.*one.*chain/i);
});

test('rigging separates goal preparation, child overrides, solve and root generation', () => {
  const text = guide();
  assert.match(text, /MaxLOD.*quality tier/i);
  assert.match(text, /RunBeforeChildren.*goal.*child.*solve.*RunAfterParent/i);
  assert.match(text, /GenerateFromTargetPelvis.*current.*pelvis/i);
  assert.match(text, /extraction.*movement.*(?:actor|capsule)/i);
});

test('rigging distinguishes a fresh goal from motion over time and a solve from its result', () => {
  const text = guide();
  assert.match(text, /each evaluation.*reset.*current target pose/i);
  assert.match(text, /unmapped.*(?:stale|stationary).*frames/i);
  assert.match(text, /parent.*solve.*(?:cannot|does not).*limb/i);
  assert.match(text, /(?:per-limb|per-bone).*before.*after/i);
});

test('rigging reports node output separately and stops at existing evidence', () => {
  const text = guide();
  assert.match(text, /node output.*(?:later|downstream) layer.*separately/i);
  assert.match(text, /(?:do not|never) recommend.*(?:remap|edit)/i);
  assert.match(text, /(?:state|report|name).*Experimental.*(?:runtime|execut)/i);
});

test('rigging follows the evaluated correction and keeps preview evidence and writes out', () => {
  const text = guide();
  assert.match(text, /input.*event.*Forward Solve.*output.*layer/i);
  assert.match(text, /one frame.*(?:slide|sliding)/i);
  assert.match(text, /UAFControlRig.*UAFStateTree.*Experimental/i);
  assert.match(text, /preview.*(?:cannot|does not).*runtime/i);
  assert.match(text, /(?:never|do not).*sequence.*skin weights/i);
  assert.match(text, /existing.*(?:pose|motion)/i);
});
