import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { auditDiscovery } from '../quality/discovery.mjs';
import { claudeText, convertText } from '../scripts/lib/targets/text.mjs';

const read = (file) => readFileSync(new URL('../skills/' + file, import.meta.url), 'utf8');
const guide = () => read('unreal-standards/references/geometry-script.md');

test('Claude geometry findings distinguish reissue from overlap and separate the bake', () => {
  const findings = claudeText(guide()).split('## Report the evidence')[1];
  assert.ok(findings, 'missing geometry reporting instructions');
  assert.match(findings, /reset.*reuse.*data race.*unverified/i);
  assert.match(findings, /independent.*before return.*worker/i);
  assert.match(findings, /bake.*unknown/i);
  assert.match(findings, /name.*Runtime.*Editor/i);
});

test('Claude distinguishes a private Editor dependency from a measured package outcome', () => {
  const report = claudeText(guide()).split('## Report the evidence')[1];
  assert.match(report, /private.*packaging risk/i);
  assert.match(report, /without.*evidence.*build outcome.*shipped symbols.*play.*unverified/i);
});

test('Claude shortcut reviews require boolean evidence and a collision remedy', () => {
  const report = claudeText(guide()).split('## Report the evidence')[1];
  assert.match(report, /shortcut.*finding.*action/i);
  assert.match(report, /returned pointer.*success.*diagnostics.*boundar.*degenerate/i);
  assert.match(report, /complex.*cook.*simple.*refit.*movement/i);
});

test('Claude geometry reporting stays out of other clients', () => {
  const file = 'skills/unreal-standards/references/geometry-script.md';
  const source = guide();
  const shared = source.split('\n## Report the evidence')[0];
  for (const harness of ['codex', 'antigravity', 'portable']) {
    for (const text of [source, claudeText(source)]) {
      assert.equal(convertText(text, { harness, file, skills: ['unreal-standards'] }), shared, harness);
    }
  }
});

test('Geometry Scripting questions can find offline review without asking for a code review', () => {
  const { catalogs } = auditDiscovery({ term: 'Geometry Scripting' });
  for (const [client, { withDescriptions }] of Object.entries(catalogs)) {
    const review = withDescriptions.find(({ name }) => /^ecu[:-]review$/.test(name));
    assert.ok(review, client);
    assert.match(review.description, /offline.*questions/i, client);
    assert.match(review.description, /mesh reuse.*bak.*ship/i, client);
    assert.match(review.description, /guide.*without project access/i, client);
  }
});

test('Geometry Scripting routes before generic planning, editor batches and collision review', () => {
  assert.match(read('review/SKILL.md').split('---')[1], /Geometry Scripting/i);
  for (const [name, start] of [
    ['plan', 'Choose the workflow'], ['editor-script', 'Start in **preview**'], ['review', 'For component collisions'],
  ]) {
    const entry = read(name + '/SKILL.md');
    const route = entry.split(/\r?\n\r?\n/).find((p) => p.includes('/references/geometry-script.md'));
    assert.ok(route && entry.indexOf(route) < entry.indexOf(start), name);
    assert.match(route, /Geometry Scripting.*UDynamicMesh/i);
    assert.match(route, /without paths.*`skills\.read`.*package `unreal-standards`.*resource `references\/geometry-script\.md`/i);
    assert.match(route, /supplied records only.*stop before.*discovery.*changes/i);
    assert.match(route, /unavailable.*stop/i);
  }
});

test('geometry reviews report ownership evidence, topology and the disposition of each link', () => {
  const text = guide();
  assert.match(text, /reissue.*ownership.*concurrent.*evidence/i);
  assert.match(text, /report.*game.thread cop.*worker.*comput/i);
  assert.match(text, /report.*topology.*boundar.*degenerate/i);
  assert.match(text, /classify each.*module.*move.*Editor/i);
});

test('queued mesh capture and later use stay distinct in Geometry Scripting summaries', () => {
  const ownership = guide().split('## Check a boolean cut')[0];
  assert.match(ownership, /summar.*queued.*captur.*before.*return.*use.*after reissue.*ownership/i);
});

test('pool return resets scratch and worker completion does not authorize publication', () => {
  const text = guide();
  assert.match(text, /UDynamicMeshPool.*RequestMesh.*UDynamicMesh/s);
  assert.match(text, /ReturnMesh.*reset.*reuse/i);
  assert.match(text, /worker.*FDynamicMesh3/i);
  assert.match(text, /game thread.*target.*request.*discard/i);
  assert.match(text, /ApplyMeshBoolean.*target.*empty.*success/i);
});

test('post-boolean checks separate surface attributes, bake, collision and module types', () => {
  const text = guide();
  assert.match(text, /new.*UV.*normal/i);
  assert.match(text, /lightmap.*overlap.*padding/i);
  assert.match(text, /complex.*deferred.*cook/i);
  assert.match(text, /simple.*shape.*opening/i);
  assert.match(text, /GeometryScriptingCore.*Runtime.*GeometryScriptingEditor.*ModelingComponentsEditorOnly.*Editor/i);
});
