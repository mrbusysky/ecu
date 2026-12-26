import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseFrontmatter } from '../scripts/lib/targets/text.mjs';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('Unreal audio choices keep native occlusion and conditionally compare indirect propagation', () => {
  const { data, body } = parseFrontmatter(read('skills/plan/SKILL.md'));
  assert.match(data.description, /occlusion.*audib.*predict.*measur/i);
  const sections = body.split('Choose the workflow')[0].split('\n\n');
  const audio = sections.findIndex((section) => section.startsWith('For Unreal audio advice,'));
  assert.ok(audio >= 0, 'Missing Unreal audio advice guard');
  assert.match(sections[audio], /supplied records only.*stop before.*playback.*capture.*downloads.*setup/i);
  const advice = sections[audio + 1];
  assert.match(advice, /native occlusion.*equal range/i);
  assert.match(advice, /native-only/i);
  assert.match(advice, /transmission.*indirect.*evaluat.*Vercidium Audio/i);
  assert.match(advice, /C\+\+.*licens/i);
  const { fixture, prompts } = JSON.parse(read('tests/fixtures/skill-evaluations.json')).audioObstruction;
  for (const prompt of prompts) assert.doesNotMatch(fixture + prompt, /Vercidium|\$plan/i);
});
