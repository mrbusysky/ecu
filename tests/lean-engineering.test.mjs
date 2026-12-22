import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { antigravityFiles } from '../scripts/lib/targets/antigravity.mjs';
import { codexFiles } from '../scripts/lib/targets/codex.mjs';
import { portableFiles } from '../scripts/lib/targets/portable.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const targets = { codex: codexFiles(root), antigravity: antigravityFiles(root), portable: portableFiles(root) };

// The source file and its copy in each generated bundle, labelled by target.
function everyCopy(source, paths) {
  const copies = Object.entries(paths).map(([target, path]) => [target + ' ' + path, targets[target].find((file) => file.path === path)?.content]);
  return [[source, readFileSync(new URL('../' + source, import.meta.url), 'utf8')], ...copies];
}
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

test('the C++ reviewer explains which adapters must survive a proposed removal across all targets', () => {
  const outputs = everyCopy('agents/ue-cpp-reviewer.md', {
    codex: '.codex-build/agents/ue-cpp-reviewer.md',
    antigravity: 'agents/ue-cpp-reviewer.md',
    portable: 'skills/ecu-unreal-standards/agents/ue-cpp-reviewer.md',
  });
  const toml = '.codex-build/codex-agents/ue_cpp_reviewer.toml';
  outputs.push([toml, targets.codex.find((file) => file.path === toml)?.content]);
  for (const [label, content] of outputs) {
    assert.ok(content, label);
    assert.match(content, /removal of a layer.*adapter.*explain what would break/i, label);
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

test('profile asks before patching code, limits timing reruns and leaves Niagara alone in every target', () => {
  const rule =
    'When asked to make existing game, plugin or other source code leaner or faster, first report ranked findings, each piece that must stay with every responsibility and behavior that would break without it (such as callers, state ownership and failure results), what goes stale if a change misses an event that must trigger an update, and how to measure each change. Then ask for approval before writing a patch, even when the request names the change. Skip this only for a change the user approved after seeing findings or a plan. Do not use this format for questions about Niagara systems, material graphs, PCG graphs or measurement only. C++ behind them, such as a data interface or PCG element, still follows it.';
  const hold =
    'When a candidate fails correctness, has a skipped check or is inconclusive against the goal, reject or hold it and suggest further matched timing runs only if the speed goal still matters.';
  const outputs = everyCopy('skills/profile/SKILL.md', {
    codex: '.codex-build/skills/profile/SKILL.md',
    antigravity: 'skills/ecu-profile/SKILL.md',
    portable: 'skills/ecu-profile/SKILL.md',
  });
  for (const [label, text] of outputs) {
    assert.ok(text, label);
    assert.ok(text.replaceAll('\r\n', '\n').split('\n').includes(rule), label);
    assert.ok(text.includes(hold), label);
    assert.match(text, /Stop after analysis unless a change was approved\./, label);
  }
});

test('refactor-clean says an earlier test pass never clears unsearched consumers in every target', () => {
  const rule =
    'A pre-change test pass predates any removal and never proves that unsearched Blueprint, asset, Game Feature or config consumers are absent.';
  const outputs = everyCopy('skills/refactor-clean/SKILL.md', {
    codex: '.codex-build/skills/refactor-clean/SKILL.md',
    antigravity: 'skills/ecu-refactor-clean/SKILL.md',
    portable: 'skills/ecu-refactor-clean/SKILL.md',
  });
  for (const [label, text] of outputs) {
    assert.ok(text, label);
    assert.ok(text.includes(rule), label);
  }
});

test('the shared standards ask who owns a change and why a thin layer stays in every target', () => {
  const rule =
    'when you propose or review a change, say why that function or layer is the right owner, and why any thin layer you keep is needed;';
  const outputs = everyCopy('skills/unreal-standards/SKILL.md', {
    codex: '.codex-build/skills/unreal-standards/SKILL.md',
    antigravity: 'skills/ecu-unreal-standards/SKILL.md',
    portable: 'skills/ecu-unreal-standards/SKILL.md',
  });
  for (const [label, text] of outputs) assert.ok(text?.includes(rule), label);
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
