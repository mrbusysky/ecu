import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseFrontmatter } from '../scripts/lib/targets/text.mjs';

const read = (file) => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const ref = 'skills/unreal-standards/references/pcg.md';
const guide = () => read(ref);

for (const [name, reference, topic, boundary] of [
  ['trace-pcg', 'pcg', /PCG.*graph/i, /stop before editor discovery.*regeneration.*tests.*fixes/i],
  ['check-generated-layout', 'build-and-test', /generated level layout/i, /stop before project scans.*editor discovery.*replay.*validation/i],
]) {
  test(name + ' routes supplied evidence to one guide and stops before live work', () => {
    const { data, body } = parseFrontmatter(read('skills/' + name + '/SKILL.md'));
    assert.equal(data['argument-hint'], '<question>');
    assert.notEqual(data['disable-model-invocation'], true);
    assert.match(data.description, topic);
    assert.ok(body.includes('`$ARGUMENTS`'));
    const route = body.split('\n\n').find((p) => p.includes('/references/' + reference + '.md'));
    assert.ok(route, reference);
    assert.match(route, /supplied evidence only/i);
    assert.match(route, boundary);
    assert.match(route, /unavailable.*stop/i);
    if (name === 'trace-pcg') assert.match(body, /layout.*unless.*PCG graph/i);
    else {
      assert.match(route, /Graphs and layouts/);
      assert.match(route, /future checks/i);
    }
  });
}

test('PCG routes stop graph diagnosis before generic planning, repair or automatic review fixes', () => {
  for (const [skill, boundary, stop] of [
    ['plan', 'Choose the workflow', /stop before editor discovery.*project scans.*plan files/i],
    ['fix-bug', 'For missing or incorrectly loaded assets', /stop before editor discovery.*regeneration.*tests.*fixes/i],
    ['review', '1. Collect the change', /stop before editor discovery.*diffs.*fixes/i],
  ]) {
    const body = read('skills/' + skill + '/SKILL.md');
    const route = body.split('\n\n').find((p) => p.includes('/' + ref));
    assert.ok(route && body.indexOf(route) < body.indexOf(boundary), skill);
    assert.match(route, /PCG.*graph/i);
    assert.match(route, /supplied evidence only/i);
    assert.match(route, stop, skill);
    assert.match(route, /(?:unavailable|missing).*stop/i);
    if (skill !== 'fix-bug') assert.match(route, /C\+\+.*element/i);
  }
});

test('PCG graph diagnosis stops before capture, MCP discovery and editor scripting', () => {
  for (const [skill, step, blocked] of [
    ['profile', 'For Niagara', /capture/],
    ['unreal-mcp', 'Discover current schemas', /tool calls/],
    ['editor-script', 'Start in **preview**', /Python/],
  ]) {
    const body = read('skills/' + skill + '/SKILL.md');
    const route = body.split('\n\n').find((p) => p.includes('/' + ref));
    assert.ok(route && body.indexOf(route) < body.indexOf(step), skill);
    assert.match(route, /PCG graph.*supplied evidence only.*stop before.*discovery/i);
    assert.match(route, blocked);
    assert.match(route, /unavailable.*stop/i);
  }
});

test('PCG element guidance keeps execution state per run and protects point data on workers', () => {
  const text = guide();
  assert.match(text, /PCGEditor.*[Rr]untime|[Rr]untime.*PCGEditor/);
  for (const api of ['UPCGSettings', 'InputPinProperties', 'OutputPinProperties', 'CreateElement',
    'IPCGElement', 'ExecuteInternal', 'GetInputSettings', 'CanExecuteOnlyOnMainThread']) {
    assert.ok(text.includes(api), api);
  }
  assert.match(text, /false.*resum/i);
  assert.match(text, /per[- ](?:run|execution).*context|context.*per[- ](?:run|execution)/i);
  assert.match(text, /worker.*(?:never|do not).*mutat/i);
  assert.match(text, /UPCGBasePointData/);
  assert.match(text, /SupportsBasePointDataInputs.*both legacy and array-backed/i);
  assert.match(text, /(?:preserve|copy).*tags.*metadata/i);
});

test('PCG point batch example forwards the original data only after checking the effective threshold', () => {
  const cpp = guide().match(/```cpp\n([\s\S]*?)```/)?.[1] ?? '';
  assert.match(cpp, /Context->GetInputSettings<\w+>\(\)/);
  assert.match(cpp, /if \(!Settings \|\| Settings->MinPoints < 1\)\s*\{\s*return true;\s*\}\s*for \(/);
  assert.match(cpp, /GetInputsByPin\(PCGPinConstants::DefaultInputLabel\)/);
  assert.match(cpp, /const UPCGBasePointData\* Points/);
  const accepted = cpp.match(/if \(Points && Points->GetNumPoints\(\) >= Settings->MinPoints\)\s*\{([^}]*)\}/)?.[1];
  assert.ok(accepted, 'forward only accepted batches');
  assert.match(accepted, /Output = Context->OutputData\.TaggedData\.Add_GetRef\(Input\);/);
  assert.match(accepted, /Output\.Pin = PCGPinConstants::DefaultOutputLabel;/);
  assert.doesNotMatch(cpp, /const_cast|GetMutable|GetWorld\(|NewObject</);
});

test('PCG determinism distinguishes keyed output from order and cache reuse', () => {
  const text = guide();
  assert.match(text, /UseSeed.*GetSeed/);
  const diagnosis = text.split('## Determinism and caching')[1]?.split('\n## ')[0] ?? '';
  const repeat = diagnosis.split('\n').find((line) => /repeatability/i.test(line)) ?? '';
  assert.match(repeat, /(?:ask|request).*existing.*independent.*(?:runs|executions)/i);
  assert.match(repeat, /(?:same|identical|matched) ordered inputs.*effective seeds/i);
  assert.match(repeat, /cache events/i);
  assert.match(diagnosis, /order[- ]sensitivity.*vary only (?:the )?order/i);
  assert.match(text, /inputs changed.*without declaring nondeterminism/i);
  assert.match(text, /stable.*(?:ID|key).*duplicates/i);
  assert.match(text, /order.*does not prove.*caused/i);
  assert.match(text, /GetDependenciesCrc.*FPCGGetDependenciesCrcParams/);
  assert.match(text, /ShouldComputeFullOutputDataCrc.*downstream/i);
  assert.match(text, /CRC.*(?:cannot|does not|neither).*cache hit/i);
  assert.match(text, /IsCacheable/);
});

test('PCG diagnosis separates pending cells, empty pins and spawn cost without live inspection', () => {
  const text = guide();
  assert.match(text, /supplied evidence only/i);
  assert.match(text, /GetNodeDataView.*write.*(?:generat|refresh)/i);
  assert.match(text, /(?:never|do not).*UPCGToolset/i);
  assert.match(text, /PreservesState/);
  assert.match(text, /\/Skills\/PCG\//);
  assert.match(text, /World Partition.*Data Layer/i);
  assert.match(text, /pending.*empty/i);
  assert.match(text, /pin.*spawn/i);
  assert.match(text, /wall time.*(?:wait|active)/i);
  assert.doesNotMatch(text, /\x60(?:node |\/ecu:)|\$\{ECU_ROOT\}\/skills\/unreal-mcp/);
});
