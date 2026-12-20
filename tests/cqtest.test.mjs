import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { antigravityFiles } from '../scripts/lib/targets/antigravity.mjs';
import { codexFiles } from '../scripts/lib/targets/codex.mjs';
import { portableFiles } from '../scripts/lib/targets/portable.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (name) => fs.readFileSync(root + name, 'utf8');
const guide = read('skills/unreal-standards/references/build-and-test.md');
const section = guide.match(/^### CQTest\b[\s\S]*?(?=^### )/m)?.[0] ?? '';

test('the test writer keeps simple tests and specs alongside per-method CQTest fixtures', () => {
  const writer = read('agents/ue-test-writer.md');
  assert.match(writer, /IMPLEMENT_SIMPLE_AUTOMATION_TEST/);
  assert.match(writer, /DEFINE_SPEC/);
  assert.match(writer, /CQTest.*fixture/i);
  assert.match(writer, /CQTest.*Build\.cs/i);
  assert.match(writer, /never call the Unreal MCP/);
});

test('CQTest dependency and include share an editor-only development gate', () => {
  const rules = section.match(/```csharp\n([\s\S]*?)```/)?.[1] ?? '';
  assert.match(section, /Engine\/Engine\.h.*private/i);
  assert.match(rules, /Target\.Type == TargetType\.Editor/);
  assert.match(rules, /Target\.bBuildDeveloperTools/);
  assert.match(rules, /Target\.Configuration != UnrealTargetConfiguration\.Shipping/);
  assert.match(rules, /!Target\.bForceDisableAutomationTests/);
  assert.match(rules, /Target\.Configuration != UnrealTargetConfiguration\.Test \|\| Target\.bForceCompileDevelopmentAutomationTests/);
  assert.match(rules, /PrivateDefinitions\.Add\("WITH_MYTOOL_CQTEST=" \+ \(bUseCQTest \? "1" : "0"\)\)/);
  assert.match(rules, /if \(bUseCQTest\)\s*\{\s*PrivateDependencyModuleNames\.Add\("CQTest"\);\s*\}/);
  assert.doesNotMatch(rules, /PublicDependencyModuleNames/);
  const cpp = section.match(/```cpp\n([\s\S]*?)```/)?.[1] ?? '';
  assert.equal(cpp.match(/#endif/g)?.length, 1);
  assert.match(cpp, /^#if WITH_DEV_AUTOMATION_TESTS && WITH_MYTOOL_CQTEST\n[\s\S]*#include "CQTest\.h"[\s\S]*TEST_CLASS_WITH_FLAGS[\s\S]*#endif\s*$/);
});

test('CQTest examples isolate callbacks, wait for a condition and clean up even on failure', () => {
  assert.match(section, /TEST_CLASS_WITH_FLAGS\([^)]*EditorContext\s*\|\s*EAutomationTestFlags::ProductFilter\)/);
  const methods = [...section.matchAll(/TEST_METHOD\(([^)]*)\)/g)].map((match) => match[1]);
  assert.ok(new Set(methods).size >= 2);
  for (const method of methods) assert.match(method, /^[A-Za-z_]\w*$/);
  // Match the closing brace at the hook's indentation so a later method cannot satisfy a check.
  const blocks = new Map(
    [...section.matchAll(/^([ \t]+)((?:BEFORE_EACH|AFTER_EACH|TEST_METHOD)\(\w*\))\s*\{([\s\S]*?)^\1\}/gm)]
      .map(([, , signature, body]) => [signature, body]),
  );
  assert.match(blocks.get('BEFORE_EACH()'), /Handle\s*=\s*Queue\.OnComplete\.AddLambda\(/);
  const delayed = blocks.get('TEST_METHOD(ReportsName)');
  assert.match(delayed, /TestCommandBuilder\s*\.Until\([\s\S]*?FTimespan::FromSeconds[\s\S]*?\.Then\([^{]*\{[^}]*ASSERT_THAT/);
  const teardown = blocks.get('AFTER_EACH()');
  assert.match(teardown, /Queue\.OnComplete\.Remove\(Handle\)/);
  assert.match(teardown, /Queue\.CancelPending\(\)/);
  assert.match(section, /shared service.*job ID.*cancel only/i);
  assert.match(section, /partial setup/i);
  assert.doesNotMatch(section, /WaitDelay\(|FPlatformProcess::Sleep/);
});

test('CQTest design reports build, discovery, execution and packaged exclusion independently', () => {
  const output = read('agents/ue-test-writer.md').split('## Output')[1];
  for (const text of [output, section]) {
    const report = text.split('\n').find((line) => /CQTest.*discovery/i.test(line) && /unverified/i.test(line));
    assert.ok(report, 'CQTest reporting must address missing discovery evidence');
    for (const status of [/build/i, /execution/i, /packaged.*(exclusion|excludes|free of)/i]) assert.match(report, status);
  }
  assert.match(section, /discovery.*full (?:test )?paths/i);
  assert.match(section, /not run.*(?:evidence|unknown|unverified)/i);
});

test('CQTest design requests reach the fixture guide before any automation run setup', () => {
  const entry = read('skills/test/SKILL.md');
  const route = entry.split('Filter:')[0];
  assert.match(route, /CQTest fixtures.*references\/build-and-test\.md/i);
  assert.match(route, /design.*(?:stop|skip).*discovery.*execution/i);
  assert.match(route, /build.*discovery.*execution.*packaged.*unverified/i);
});

test('generated test writers link to their own CQTest guide', () => {
  for (const [generate, writer, prefix] of [
    [codexFiles, '.codex-build/codex-agents/ue_test_writer.toml', '<ecu>/.codex-build/skills/'],
    [antigravityFiles, 'agents/ue-test-writer.md', '<ecu>/skills/ecu-'],
    [portableFiles, 'skills/ecu-unreal-standards/agents/ue-test-writer.md', '<skills>/ecu-'],
  ]) {
    const files = new Map(generate(root).map(({ path, content }) => [path, content]));
    const ref = prefix + 'unreal-standards/references/build-and-test.md';
    assert.ok(files.get(writer)?.includes(ref), writer);
    assert.match(files.get(writer), /CQTest/, writer);
    const local = (path) => files.get(path.replace('<ecu>/', '').replace('<skills>/', 'skills/'));
    assert.ok(local(ref)?.includes('TEST_CLASS_WITH_FLAGS'), ref);
    for (const name of ['test', 'unreal-standards']) {
      const entry = local(prefix + name + '/SKILL.md');
      assert.ok(entry.split('\n').some((line) => line.includes('CQTest fixtures') && line.includes(ref)), prefix + name);
    }
  }
});
