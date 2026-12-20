import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (file) => fs.readFileSync(new URL('../skills/' + file, import.meta.url), 'utf8');
const guide = () => read('unreal-standards/references/rdg-shaders.md');

test('RDG diagnosis stops before generic planning and source review', () => {
  for (const [name, start] of [['plan', 'Choose the workflow'], ['review', 'For C++ review']]) {
    const body = read(name + '/SKILL.md');
    const route = body.split('\n\n').find((p) => p.includes('/references/rdg-shaders.md'));
    assert.ok(route && body.indexOf(route) < body.indexOf(start), name);
    assert.match(route, /Render Dependency Graph.*RDG.*compute shader/i);
    assert.match(route, /supplied evidence only.*stop before.*scans.*editor.*changes/i);
    assert.match(route, /missing.*stop/i);
  }
});

test('RDG render commands transfer values without carrying game objects or stack references', () => {
  const text = guide();
  assert.match(text, /game thread.*snapshot.*by value.*ENQUEUE_RENDER_COMMAND/i);
  assert.match(text, /never.*UObject.*render or RHI thread/i);
  assert.match(text, /weak.*game thread.*generation/i);
});

test('RDG parameters declare dependencies and account for partial thread groups', () => {
  const text = guide();
  assert.match(text, /BEGIN_SHADER_PARAMETER_STRUCT.*16.byte.*stride/i);
  assert.match(text, /SHADER_PARAMETER_RDG_BUFFER_SRV.*StructuredBuffer/);
  assert.match(text, /SHADER_PARAMETER_RDG_BUFFER_UAV.*RWStructuredBuffer/);
  assert.match(text, /AllocParameters.*CreateSRV.*CreateUAV/);
  assert.match(text, /FComputeShaderUtils::AddPass/);
  assert.match(text, /GetGroupCount.*numthreads.*bounds/i);
});

test('RDG extraction keeps a stable output until the owner executes and imports into a new graph', () => {
  const text = guide();
  assert.match(text, /borrowed.*FRDGBuilder.*never.*Execute/i);
  assert.match(text, /QueueBufferExtraction.*address.*TRefCountPtr<FRDGPooledBuffer>.*stable.*Execute/i);
  assert.match(text, /helper.local.*relocat/i);
  assert.match(text, /RegisterExternalBuffer.*new.*views/i);
  assert.match(text, /never.*FRDGBufferRef.*graph boundar/i);
});

test('RDG handoff verdicts spell out CPU copy, readiness and flush limits even for GPU reuse', () => {
  const verdict = guide().split('\n\n').find((p) => /handoff verdict/i.test(p));
  assert.ok(verdict, 'require an explicit handoff verdict, even in short reviews');
  assert.match(verdict, /GPU.only.*no readback/i);
  assert.match(verdict, /CPU.*enqueue.*copy.*IsReady.*before.*Lock/i);
  assert.match(verdict, /flush cannot.*expired.*replace.*copy.*readiness/i);
});

test('RDG readback checks copy size and a successful mapping before using CPU data', () => {
  const text = guide();
  assert.match(text, /Execute.*does not.*GPU completion/i);
  assert.match(text, /FRHIGPUBufferReadback.*AddEnqueueCopyPass.*IsReady.*Lock.*Unlock/);
  assert.match(text, /zero bytes.*whole buffer/i);
  assert.match(text, /Lock.*null.*stop.*without.*copy.*unlock/i);
});

test('RDG global shader registration precedes shader type initialization', () => {
  const text = guide();
  assert.match(text, /PostConfigInit.*shader types/i);
  assert.match(text, /\/Project.*Shaders/);
  assert.match(text, /AddShaderSourceDirectoryMapping.*once/i);
  assert.match(text, /IMPLEMENT_GLOBAL_SHADER.*SF_Compute/);
});
