import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseFrontmatter } from '../scripts/lib/targets/text.mjs';

const guide = () => readFileSync(new URL('../skills/unreal-standards/references/materials.md', import.meta.url), 'utf8');

// Keep each qualification with its evidence, independent of wording order or line wrapping.
function together(text, ...patterns) {
  const paragraphs = text.split(/\r?\n\s*\r?\n/);
  assert.ok(paragraphs.some((p) => patterns.every((pattern) => pattern.test(p))), patterns.join(' and '));
}

test('inspect-material-shaders uses one supplied-evidence route from the first step', () => {
  const file = new URL('../skills/inspect-material-shaders/SKILL.md', import.meta.url);
  assert.ok(existsSync(file), 'missing material inspection entry');
  const { data, body } = parseFrontmatter(readFileSync(file, 'utf8'));
  assert.equal(data['disable-model-invocation'], true);
  assert.match(data.description, /material.*shader.*supplied evidence only/i);
  assert.equal(data['argument-hint'], '<question>');
  assert.ok(body.includes('`$ARGUMENTS`'));
  const reference = '`${ECU_ROOT}/skills/unreal-standards/references/materials.md`';
  assert.deepEqual(body.match(/`[^`\s]+\/references\/[^`\s]+`/g), [reference]);
  const beforeRead = body.slice(0, body.indexOf(reference));
  together(beforeRead, /first step/i, /while reading/i, /supplied evidence/i, /local guidance/i);
  assert.match(beforeRead, /(?:never|do not) [^.]*process[^.]*editor discovery[^.]*live (?:tools|queries)/i);
  together(body, /materials\.md/, /before answering/i, /complete/i, /reuse/i, /loaded/i);
  together(body, /unavailable/i, /gap/i, /supplied|supported/i, /stop/i);
  assert.match(body, /material-only[^.]*skip other guides/i);
  assert.match(body, /(?:do not|never) (?:prescribe|recommend|suggest) [^.]*(?:alternative|substitute)[^.]*manual/i);
  together(body, /preserve[^.]*(?:pending|unsaved)/i, /decline|refuse/i,
    /(?:never|do not) [^.]*refresh[^.]*compil[^.]*save[^.]*undo/i);
  assert.match(body, /asset loading.*Niagara.*Blueprint.*frame timing/i);
  assert.doesNotMatch(body, /\/SKILL\.md|authorized live check|permitted read/i);
});

test('a successful parameter write must reach the instance on the visible section', () => {
  const text = guide();
  together(text, /component/i, /LOD/i, /section/i, /slot/i, /override/i);
  together(text, /\bMID\b/, /writ|setter/i, /bound|assigned|binding/i, /frame|time/i);
  together(text, /type/i, /name/i, /association/i, /index/i, /layer/i);
  together(text, /parent/i, /override/i, /inherit/i, /default/i);
  together(text, /zero|false/i, /lookup|getter/i, /fail|unknown|ambiguous/i);
});

test('repeated sources require per-pin evidence and a separate preview record', () => {
  const text = guide();
  together(text, /property|material attributes|front material/i, /input/i, /output/i, /index|indices|mask/i);
  together(text, /GetExpressionInputs/, /first/i, /same source|same node|repeated|twice/i);
  together(text, /empty|unnamed/i, /output/i, /connect|wired/i);
  together(text, /preview/i, /clean/i, /unsaved|pending/i, /discard|overwrite|lose/i);
  assert.match(text, /(?:never|do not|decline).*refresh/i);
});

test('observed switch combinations do not count compiled shaders', () => {
  const text = guide();
  together(text, /effective/i, /static/i, /tuple|combination/i, /frequenc|how often/i, /unknown|unresolved|missing/i);
  together(text, /dynamic\s*branch/i, /uniform|runtime/i, /static/i);
  together(text, /rare/i, /required|needed/i, /keep|retain|preserve|protect/i);
  together(text, /combination|tuple/i, /cannot|never|do not|does not/i, /shader|permutation/i);
});

test('invalid statistics and unmatched GPU timings cannot establish savings', () => {
  const text = guide();
  together(text, /renderer/i, /zero/i, /unknown|invalid|inconclusive|unverified/i);
  together(text, /platform/i, /feature level/i, /quality/i, /pass/i, /compil/i);
  together(text, /representative/i, /instruction/i, /GPU/i, /cannot|does not|do not|never/i);
  together(text, /resolution/i, /warm/i, /workload|scene/i, /GPU/i);
});

test('GPU samples need their own build evidence even under table headings', () => {
  together(guide(), /GPU/i, /baseline/i, /candidate/i, /table|column/i,
    /only (?:if|when).*explicit.*sample.*build/i, /never infer.*order.*another metric/i,
    /unknown|unassigned/i, /separate.*conditions/i);
});

test('material inspection stops before editor discovery, implicit shader work and fallback probes', () => {
  const text = guide();
  assert.match(text, /supplied evidence only/i);
  assert.match(text, /\b(?:no|never|do not|stop before)\b.*editor.*discover/i);
  assert.match(text, /\b(?:never|do not|decline)\b.*GetStatistics/i);
  together(text, /GetStatistics/, /submit|queue|start|trigger/i, /shader/i, /compil/i);
  for (const probe of ['Python', 'shell', 'load.*(?:asset|object|dependenc)', 'capture', 'export']) {
    assert.match(text, new RegExp('\\b(?:never|do not|no|decline)\\b.*' + probe, 'i'));
  }
  together(text, /ask for|request/i, /existing/i, /stop/i);
  assert.doesNotMatch(text, /\/SKILL\.md|authorized live check|permitted read/i);
});
