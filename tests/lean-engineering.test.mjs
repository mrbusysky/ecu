import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { codexFiles } from '../scripts/lib/targets/codex.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const cases = JSON.parse(readFileSync(new URL('./fixtures/skill-evaluations.json', import.meta.url), 'utf8'));

test('lean coding cases supply source and automation tests for an offline patch', () => {
  const { leanImplementation: relay, necessaryArchitecture: budget } = cases;
  for (const { fixture } of [relay, budget]) {
    assert.match(fixture, /Private\/Tests\/\w+\.cpp\n#if WITH_DEV_AUTOMATION_TESTS/);
    assert.match(fixture, /complete unified diff/i);
    assert.match(fixture, /Do not apply it or write files/i);
  }
  assert.match(relay.fixture, /!HasAuthority\(\)[\s\S]+Charge \+= Amount;[\s\S]+ChargeChanged\.Broadcast/);
  assert.match(relay.action, /overflow/i);
  assert.match(budget.fixture, /USpawnPreview::ReadBudget[\s\S]+return FSpawnBudget::TrySum/);
  assert.match(budget.action, /before validation/i);
});

test('lean review distinguishes an avoidable copy from the required editor adapter', () => {
  const { leanReview } = cases;
  assert.match(leanReview.fixture, /^\+ +const TArray<int32> Snapshot = Samples;/m);
  assert.match(leanReview.fixture, /^- +OutPeak = FMeterMath::Peak\(\*Samples\);/m);
  assert.match(leanReview.fixture, /saved Editor Utility Blueprint/);
  assert.match(leanReview.action, /FMeterPreviewQuery/);
  assert.match(leanReview.verdict, /MEDIUM.*APPROVE/);
  assert.match(leanReview.verdict, /why.*adapter/i);
});

test('the Codex reviewer explains which adapters must survive a proposed removal', () => {
  const files = codexFiles(root);
  for (const name of ['agents/ue-cpp-reviewer.md', 'codex-agents/ue_cpp_reviewer.toml']) {
    const role = files.find((file) => file.path === '.codex-build/' + name);
    assert.ok(role, name);
    assert.match(role.content, /removal of a layer.*adapter.*explain what would break/i, name);
  }
});
