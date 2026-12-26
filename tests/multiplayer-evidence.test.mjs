import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const guide = new URL('../skills/unreal-standards/references/networking.md', import.meta.url);
const evidence = readFileSync(guide, 'utf8').split('## Multiplayer evidence')[1].split('\n### ')[0];

test('process verification separates dedicated and client processes from shared PIE windows', () => {
  assert.match(evidence, /dedicated server.*two remote client.*distinct process IDs/i);
  assert.match(evidence, /RunUnderOneProcess.*windows/i);
  assert.match(evidence, /first error.*logs/i);
  assert.match(evidence, /only processes started for that run/i);
  assert.match(evidence, /never.*shared editor/i);
});

test('join readiness requires the game endpoint even when another IP driver is listening', () => {
  assert.match(evidence, /application readiness.*GameNetDriver.*bound.*port/i);
  assert.match(evidence, /BeaconNetDriver.*insufficient/i);
  assert.match(evidence, /MaxPortCountToTry.*higher ports/i);
  assert.match(evidence, /port difference.*cause.*configured/i);
});

test('packaged server evidence keeps non-loopback testing conditional', () => {
  assert.match(evidence, /Editor runs cannot establish packaged Server support or launch/i);
  assert.match(evidence, /Require a non-loopback test only when the acceptance criteria/i);
});
