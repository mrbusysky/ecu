import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (file) => fs.readFileSync(new URL('../skills/' + file, import.meta.url), 'utf8');
const guide = () => read('unreal-standards/references/mass-entity.md');

test('Mass tracing reads the shared guide and keeps ordinary NPC diagnosis separate', () => {
  const entry = read('trace-mass-smart-objects/SKILL.md');
  assert.ok(entry.includes('`$ARGUMENTS`'));
  assert.ok(entry.includes('`${ECU_ROOT}/skills/unreal-standards/references/mass-entity.md`'));
  assert.match(entry, /supplied evidence only.*stop before project scans, editor discovery, execution or changes/i);
  assert.match(entry, /guide is missing.*stop/i);
  assert.match(entry, /ordinary NPC.*navigation.*existing workflows.*unless.*Mass Entity or Smart Objects/i);
  assert.doesNotMatch(entry, /disable-model-invocation:\s*true|\/scripts\/|\/ecu:/);
});

test('Mass Entity and Smart Object records stop before project inspection or fixes', () => {
  for (const [name, start] of [['plan', 'Choose the workflow'], ['review', 'For C++ review']]) {
    const body = read(name + '/SKILL.md');
    const route = body.split('\n\n').find((p) => p.includes('/references/mass-entity.md'));
    assert.ok(route && body.indexOf(start) > body.indexOf(route), name);
    assert.match(route, /Mass Entity.*Smart Object/i);
    assert.match(route, /supplied evidence only.*stop before.*scans.*editor.*changes/i);
    assert.match(route, /missing.*stop/i);
  }
});

test('Mass queries match declared access and separate structural changes from value writes', () => {
  const text = guide();
  assert.match(text, /FMassFragment.*trivially copyable/i);
  assert.match(text, /RegisterWithProcessor.*once|once.*RegisterWithProcessor/i);
  assert.match(text, /ReadOnly.*GetFragmentView/);
  assert.match(text, /ReadWrite.*GetMutableFragmentView/);
  assert.match(text, /ProcessingPhase.*ExecutionOrder/);
  assert.match(text, /Defer\(\).*AddTag/);
  assert.match(text, /UMassObserverProcessor.*ObservedTypes.*ObservedOperations/);
  assert.match(text, /value write.*does not.*observer/i);
});

test('Mass worker callbacks hand off actor writes and revalidate bindings', () => {
  const text = guide();
  assert.match(text, /ParallelForEachEntityChunk.*worker/i);
  assert.match(text, /game thread.*RequireMutatingWorldAccess/i);
  assert.match(text, /FMassActorFragment.*weak/i);
  assert.match(text, /SyncDirection.*one writer/i);
  assert.match(text, /revalidate.*world.*entity.*actor/i);
});

test('Mass diagnosis requests existing records for each unresolved step', () => {
  const text = guide().split('\n\n').find((p) => /ask for existing records.*unresolved/i.test(p));
  assert.ok(text, 'request records instead of proposing only future tests');
  assert.match(text, /processor phase.*command flush/i);
  assert.match(text, /actor binding history.*entity serial/i);
  assert.match(text, /claim.*invalidation.*stop.*release.*attempt/i);
});

test('Smart Object verdict separates actual cleanup ownership from expected duties', () => {
  const text = guide();
  assert.match(text, /one task may perform both/i);
  assert.match(text, /verdict.*records.*state.*cleanup owner is unknown/i);
});

test('Smart Object cleanup distinguishes a failed start from a superseded claim', () => {
  const text = guide();
  assert.match(text, /GetRequestCandidates.*RemoveRequest/);
  assert.match(text, /FSmartObjectClaimHandle.*StartUsingSmartObject/);
  assert.match(text, /use owner calls? `StopUsingSmartObject`.*claim owner then calls `ReleaseSmartObject` once.*still owns/i);
  assert.match(text, /failed start.*still own/i);
  assert.match(text, /neither .*IsClaimedSmartObjectValid.*nor .*proves current ownership/i);
  assert.match(text, /invalidation.*retire.*ignore late cancellation/i);
  assert.match(text, /stale.*unregister.*callback/i);
  assert.match(text, /higher priority can preempt a claim.*cannot preempt an occupied slot/i);
});

test('Smart Object cleanup guards a newer use when invalidation already stopped the old one', () => {
  const text = guide();
  assert.match(text, /invalidation.*already.*stop.*clear.*InteractionHandle/i);
  assert.match(text, /retired attempt.*neither stop nor release/i);
  const stop = text.split('\n').find((line) => line.includes('StopUsingSmartObject'));
  assert.ok(stop, 'explain the condition for stopping use');
  assert.match(stop, /explicitly state[^.]*same attempt[^.]*still active[^.]*InteractionHandle[^.]*matches[^.]*saved claim/i);
  assert.match(stop, /only then.*use owner calls? `StopUsingSmartObject` once/i);
  assert.match(text, /late stop.*newer interaction.*same entity/i);
});

test('Smart Object normal release leaves contention and recovery unproven', () => {
  const text = guide();
  assert.match(text, /normal release.*contention.*unknown/i);
  assert.match(text, /separate evidence.*callback.*reclaim/i);
  assert.match(text, /proposed.*competing/i);
});

test('Smart Object controls report only observed events and require independent contention evidence', () => {
  const text = guide();
  assert.match(text, /each control.*observed.*release/i);
  assert.match(text, /explicitly report.*contention.*unknown.*competing claim/i);
  assert.doesNotMatch(text, /uncontested (?:slot|comparison|control)/i);
});
