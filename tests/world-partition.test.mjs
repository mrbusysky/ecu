import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (file) => fs.readFileSync(new URL('../skills/' + file, import.meta.url), 'utf8');
const guide = () => read('unreal-standards/references/world-partition.md');

test('World Partition diagnosis uses supplied records before generic asset or bug investigation', () => {
  for (const name of ['diagnose-missing-assets', 'review-level-switches', 'fix-bug']) {
    const entry = read(name + '/SKILL.md');
    const route = entry.split('\n\n').find((p) => p.includes('/references/world-partition.md'));
    assert.ok(route, name);
    assert.match(route, /World Partition.*OFPA/i);
    assert.match(route, /supplied (?:records|evidence) only/i);
    assert.match(route, /unavailable.*stop/i);
    if (name === 'review-level-switches') {
      assert.ok(entry.indexOf('**Level transitions**') < entry.indexOf(route));
    } else {
      assert.ok(entry.indexOf(route) < entry.indexOf('**Trace a missing asset**'));
      assert.match(route, /stop before.*(?:discovery|inspection).*fix/i);
    }
  }
});

test('World Partition keeps cell, layer and editor evidence independent', () => {
  const text = guide();
  assert.match(text, /IsSpatiallyLoaded.*streaming source/i);
  assert.match(text, /HLOD.*proxy.*original/i);
  assert.match(text, /Runtime Data Layer.*effective/i);
  assert.match(text, /Loaded.*Activated.*visibility/i);
  assert.match(text, /Editor Data Layer.*PIE/i);
  assert.match(text, /loaded.actor list.*deletion/i);
  assert.match(text, /(?:PIE.*editor|editor.*PIE).*(?:link|separate)/i);
});

test('World Partition compares the working control and never infers residency from a proxy', () => {
  const text = guide();
  assert.match(text, /compare.*(?:working|visible).*actor.*(?:missing|absent).*actor/i);
  assert.match(text, /proxy.*(?:cannot|never).*loaded or unloaded/i);
});

test('World Partition separates unsaved work, submitted files and cooked cells', () => {
  const text = guide();
  assert.match(text, /clean.*\.umap.*revision/i);
  assert.match(text, /__ExternalActors__.*__ExternalObjects__/);
  assert.match(text, /dirty.*unsaved/i);
  assert.match(text, /saved.*(?:omitted|submission|submitted)/i);
  assert.match(text, /(?:recommendation|conclusion).*each package.*separately/i);
  assert.match(text, /(?:omission|unsubmitted).*does not.*dirty/i);
  assert.match(text, /keep .*open/i);
  assert.match(text, /source revision.*cook.*stag/i);
  assert.match(text, /(?:cooked|cook).*cell.*external.*(?:file|name)/i);
});
