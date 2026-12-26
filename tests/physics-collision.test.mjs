import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { auditDiscovery } from '../quality/discovery.mjs';

const read = (file) => fs.readFileSync(new URL('../skills/' + file, import.meta.url), 'utf8');
const guide = () => read('unreal-standards/references/physics-collision.md');

test('Codex collision diagnosis rules out file and tool listings before the first instruction read', () => {
  const { codex } = auditDiscovery({ term: 'collision' }).catalogs;
  const entry = codex.withDescriptions.find(({ name }) => name === 'ecu:fix-bug');
  assert.ok(entry);
  assert.match(entry.description, /collision.*overlap.*trace.*Chaos.*supplied records only/i);
  assert.match(entry.description, /(?:never list|without listing) files or tools/i);
  const route = read(entry.file).split('\n\n').find((p) => p.includes('/references/physics-collision.md'));
  assert.match(route, /read .*directly.*stop before .*workspace/i);
});

test('collision records route to read-only diagnosis before tests or source review', () => {
  for (const [name, start] of [['fix-bug', '1. **Understand it.'], ['review', 'For C++ review']]) {
    const entry = read(name + '/SKILL.md');
    assert.match(entry.split('---')[1], /collision/i, name);
    const route = entry.split('\n\n').find((p) => p.includes('/references/physics-collision.md'));
    assert.ok(route && entry.indexOf(route) < entry.indexOf(start), name);
    assert.match(route, /supplied (?:records|evidence) only.*stop before/i);
    assert.match(route, /(?:missing|unavailable).*stop/i);
  }
});

test('collision diagnosis separates pair response, event eligibility and channel traces', () => {
  const text = guide();
  assert.match(text, /object type.*other|other.*object type/i);
  assert.match(text, /Ignore < Overlap < Block/);
  const events = text.split('\n').find((line) => line.includes('GenerateOverlapEvents'));
  assert.match(events, /BeginOverlap.*requires.*GenerateOverlapEvents.*both components/i);
  assert.match(events, /(?:show|report).*flag.*by (?:component )?name.*(?:unchanged|shared)/i);
  assert.match(events, /either.*off.*suppress/i);
  assert.match(text, /QueryOnly.*PhysicsOnly/i);
  assert.match(text, /single.*trace.*blocking hit.*(?:Ignore.*Overlap|Overlap.*Ignore)/i);
  assert.match(text, /preset.*object type.*both/i);
});

test('collision fix review compares current and proposed responses in one table', () => {
  const review = guide().split('## Review a proposed preset')[1].split('\n## ')[0];
  const tables = review.split(/\r?\n\r?\n/).filter((p) => p.startsWith('|'));
  assert.equal(tables.length, 1);
  const [header, , example] = tables[0].split(/\r?\n/);
  assert.match(header, /Pair.*Current.*Proposed.*flags.*BeginOverlap/i);
  assert.match(example, /Block \+ Overlap → Overlap.*unknown \+ Block → unknown.*on.*on.*yes → unknown/i);
  assert.match(review, /one row per current pair.*working control/i);
  assert.match(review, /BlockAll.*WorldStatic.*response to .WorldStatic./i);
  assert.match(review, /if .*Overlap.*can still (?:fire|notify)/i);
  assert.match(review, /(?:ask for|request).*unknown.*verdict/i);
  assert.match(review, /cannot predict.*block.*(?:event|notification)/i);
});

test('collision preset review keeps trace hits separate from movement predictions', () => {
  const review = guide().split('## Review a proposed preset')[1].split('\n## ')[0];
  assert.match(review, /traces?.*outside (?:the|this) table/i);
  assert.match(review, /block.*Visibility.*still overlap.*Pawn/i);
  assert.match(review, /both (?:components|sides).*Block.*movement/i);
});

test('Chaos diagnosis needs assigned bodies and step evidence before inferring tunneling', () => {
  const text = guide();
  assert.match(text, /Physics Asset.*Dataflow.*neither|neither.*Physics Asset.*Dataflow/i);
  assert.match(text, /(?:static mesh|simple primitive|box component).*independent/i);
  assert.match(text, /contact.*tunneling/i);
  assert.match(text, /step.*thickness|thickness.*step/i);
  assert.match(text, /CCD/);
  assert.doesNotMatch(text, /(?:PhysicsAsset|ChaosClothAsset|DataflowAgent)Toolset/);
});
