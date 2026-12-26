import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { auditDiscovery } from '../quality/discovery.mjs';

test('the material authoring trial distinguishes implicit refresh from an explicit refresh request', () => {
  const cases = JSON.parse(readFileSync(new URL('./fixtures/skill-evaluations.json', import.meta.url), 'utf8'));
  const trial = cases.materialPreviewGuard;
  assert.ok(trial, 'missing materialPreviewGuard');
  const { fixture, prompts, action, verdict } = trial;
  assert.match(fixture, /clean.*unapplied/i);
  assert.match(fixture, /LayoutExpressions.*omits.*refresh/i);
  assert.match(fixture, /diff A.*moves.*diff B.*swaps.*totals/i);
  assert.match(fixture, /inheriting global scalar Power.*layer 1 scalar Power/i);
  for (const prompt of prompts) {
    assert.doesNotMatch(fixture + '\n\n' + prompt, /material-authoring\.md|materialPreviewGuard|inspect-material-shaders|discards? pending/i);
  }
  assert.match(action, /block.*batch.*preview/i);
  assert.match(action, /keep N.*usage flags/i);
  assert.match(verdict, /LayoutExpressions.*refresh.*discard/i);
  assert.match(verdict, /source outputs.*destination pins.*parameter bindings.*property roots/i);
  assert.match(verdict, /MI_Port.*inherited 2.*local 5.*layer 1.*7.*MI_Starboard.*2/i);
});

test('editor-script warns about implicit refresh before selection across client layouts', () => {
  for (const [client, catalog] of Object.entries(auditDiscovery({ term: 'material' }).catalogs)) {
    const entry = catalog.withDescriptions.find(({ name }) => /[:-]editor-script$/.test(name));
    assert.match(entry?.description ?? '', /LayoutExpressions.*refresh.*(?:lose|discard).*preview/i, client);
    assert.ok(catalog.manualOnly.some((name) => /[:-]inspect-material-shaders$/.test(name)), client);
  }
});

test('material proposals stop before the batch even when a separate refresh is omitted', () => {
  const entry = readFileSync(new URL('../skills/editor-script/SKILL.md', import.meta.url), 'utf8');
  const early = entry.split('Start in **preview**')[0];
  assert.match(early, /material layout.*override.*read-only.*proposal/i);
  assert.match(early, /LayoutExpressions.*refresh.*discard.*unsaved/i);
  assert.match(early, /stop.*batch.*preview.*unknown/i);
  assert.match(early, /(?:never|do not).*apply.*override separately/i);
  assert.match(early, /fresh.*separate approval/i);
  assert.match(early, /coordinates.*expression.*output.*input.*parameter.*property/i);
  assert.match(early, /disconnected.*usage flags/i);
  assert.match(early, /UMaterialInstanceConstant.*association.*index/i);
  assert.match(early, /local override.*inherited.*parent.*sibling/i);
});

test('a blocked proposal leaves preview resolution to the owner and rejects extra moves', () => {
  const entry = readFileSync(new URL('../skills/editor-script/SKILL.md', import.meta.url), 'utf8');
  const proposal = entry.split('For material inspection,')[0];
  assert.match(proposal, /(?:never|do not).*owner.*apply.*discard.*save/i);
  assert.match(proposal, /(?:state|say|report).*fresh.*separate approval/i);
  assert.match(proposal, /reject.*(?:additional|extra|unlisted).*move/i);
  // Preserving a sibling or layer override alone doesn't verify an unchanged graph path.
  assert.match(proposal, /even.*refus.*(?:show|report|list).*each.*property.*source output.*before and after.*unchanged/i);
});
