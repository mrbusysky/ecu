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

test('the plugin audit case pairs avoidable polling with an event that can replace it', () => {
  const { optimizeExistingPlugin: audit } = cases;
  assert.match(audit.fixture, /bCanEverTick = true[\s\S]+const TArray<FBeaconTarget> Targets = Registry->GetTargets\(\)/);
  assert.match(audit.fixture, /OnTargetsChanged/);
  assert.match(audit.fixture, /saved Editor Utility Blueprint/);
  assert.match(audit.fixture, /No trace, timing or build record/);
  assert.match(audit.action, /SetRadius/);
  assert.match(audit.action, /Ask for approval before any change/);
  assert.match(audit.verdict, /unmeasured/i);
});

test('the game audit case pairs a per-frame world search with an event and a required save check', () => {
  const { optimizeExistingGame: audit } = cases;
  assert.match(audit.fixture, /NativeTick[\s\S]+GetAllActorsOfClass[\s\S]+SetText/);
  assert.match(audit.fixture, /OnFreeCountChanged/);
  assert.match(audit.fixture, /CanSave is a BlueprintPure function called by one saved pause menu widget/);
  assert.match(audit.fixture, /No trace, timing or build record/);
  assert.doesNotMatch(audit.fixture, /plugin/i);
  assert.match(audit.action, /Ask for approval before any change/);
  assert.match(audit.verdict, /unmeasured/i);
});

test('the removal case separates one proven removal from two incomplete searches', () => {
  const { optimizeUnsafeRemoval: removal } = cases;
  const source = removal.fixture.split('Search records')[0];
  assert.equal(source.match(/\bPadPage\b/g).length, 1);
  assert.match(source, /UFUNCTION\(BlueprintPure[\s\S]+GetPageLabel/);
  assert.match(source, /UPROPERTY\(Config[\s\S]+LegacyPageSize/);
  for (const gap of [/packages failed to load/, /Game Feature plugins was not searched/, /platform config folders were not searched/]) assert.match(removal.fixture, gap);
  assert.match(removal.action, /PadPage/);
  assert.match(removal.action, /Keep GetPageLabel and LegacyPageSize/);
});

test('the performance case records matched timings that overlap and miss the goal', () => {
  const { fixture, verdict } = cases.optimizePerformance;
  const runs = (label) => fixture.match(new RegExp(label + ' runs at 10,000 rows: ([\\d., ]+) ms'))[1].split(', ').map(Number).sort((a, b) => a - b);
  const before = runs('Baseline');
  const after = runs('Candidate');
  assert.equal(before.length, 3);
  assert.equal(after.length, 3);
  assert.ok(after[0] < before[2] && before[0] < after[2], 'the ranges overlap');
  assert.ok((before[1] - after[1]) / before[1] < 0.1, 'the goal is missed');
  assert.ok(verdict.includes(before[1].toFixed(2)) && verdict.includes(after[1].toFixed(2)));
  const [, from, to] = fixture.match(/from (\d+) to (\d+) lines/);
  assert.ok(verdict.includes(from - to + ' lines') && verdict.includes(Math.round((100 * (from - to)) / from) + ' percent'));
  assert.match(fixture, /StableSort\(ByWeight\) became Rows\.Sort\(ByWeight\)/);
  assert.match(fixture, /4,000 rows/);
  assert.match(fixture, /skipped/i);
});

test('profile asks before patching when the request is to make code leaner or faster', () => {
  const rule =
    'When asked to make a game, plugin or other existing code leaner or faster, first report ranked findings, each piece that must stay with every behavior that would break without it, and how to measure each change. Then ask for approval before writing a patch, even when the request names the change. Skip this only for a change the user approved after seeing findings or a plan.';
  const files = codexFiles(root);
  for (const prefix of ['', '.codex-build/']) {
    const path = prefix + 'skills/profile/SKILL.md';
    const text = prefix ? files.find((file) => file.path === path)?.content : readFileSync(new URL('../' + path, import.meta.url), 'utf8');
    assert.ok(text, path);
    assert.ok(text.replaceAll('\r\n', '\n').split('\n').includes(rule), path);
    assert.match(text, /Stop after analysis unless a change was approved\./, path);
  }
});

test('the optimization keys state the decision each case exists to check', () => {
  const { optimizeExistingGame: game, optimizeExistingPlugin: plugin, optimizeUnsafeRemoval: removal, optimizePerformance: sort } = cases;
  assert.match(game.action, /Keep CanSave\./);
  assert.match(game.fixture, /Saving while a level unloads would write a partial save\./);
  assert.match(plugin.action, /Keep UBeaconPreview\./);
  assert.match(removal.action, /Propose removing PadPage alone/);
  assert.match(sort.action, /Do not accept the rewrite or close the task yet\./);
  assert.match(sort.fixture, /must list rows of equal weight in the order they were added/);
  assert.match(sort.verdict, /the timing is inconclusive and the 10 percent goal is not shown/);
});
