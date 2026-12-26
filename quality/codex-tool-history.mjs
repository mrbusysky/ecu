import assert from 'node:assert/strict';

function cliCalls(events) {
  assert.equal(events[1]?.type, 'turn.started');
  assert.equal(events.at(-1)?.type, 'turn.completed');
  const wrappers = new Map();
  for (const { type, item } of events.slice(2, -1)) {
    if (item?.type === 'agent_message' || item?.type === 'reasoning') continue;
    assert.ok(item?.type === 'tool_call' && item.id && item.tool, 'Unsupported Codex event');
    if (type === 'item.started') {
      assert.ok(!wrappers.has(item.id), 'Duplicate tool start');
      wrappers.set(item.id, { name: item.tool, complete: false });
    } else {
      const call = wrappers.get(item.id);
      assert.ok(type === 'item.completed' && call?.name === item.tool && !call.complete, 'Unmatched tool end');
      call.complete = true;
    }
  }
  return [...wrappers.values()];
}

function recordResponse(calls, payload) {
  if (['message', 'reasoning', 'additional_tools', 'configuration_update'].includes(payload.type)) return;
  assert.ok(/^(custom_tool|function)_call(_output)?$/.test(payload.type), 'Unsupported Codex response');
  const { call_id: id, name, input = payload.arguments, output } = payload;
  assert.ok(id, 'Missing call ID');
  if (payload.type.endsWith('_output')) {
    const call = calls.get(id);
    assert.ok(call && !('output' in call) && output?.length, 'Missing or unmatched tool output');
    call.output = output;
  } else {
    assert.ok(!calls.has(id) && name && input?.length, 'Missing or duplicate tool input');
    calls.set(id, { id, name, input });
  }
}

// One fresh, single-turn evaluation. CLI item IDs differ from session call IDs.
// Check launch order and names across streams, and pair session results by ID.
export function codexToolHistory(events, session) {
  const thread = events[0]?.thread_id;
  assert.ok(thread && events[0].type === 'thread.started', 'Missing Codex thread');
  const wrappers = cliCalls(events);
  const calls = new Map();
  let started = false;
  let finished = false;
  for (const { type, payload } of session) {
    if (type === 'session_meta') {
      assert.ok(!started && payload.id === thread, 'Wrong Codex session');
      started = true;
    } else if (type === 'event_msg' && payload.type === 'task_complete') {
      assert.ok(started && !finished, 'Expected a single Codex turn');
      finished = true;
    } else if (type === 'response_item') {
      assert.ok(started && !finished, 'Response outside the evaluated turn');
      recordResponse(calls, payload);
    }
  }
  assert.ok(finished && calls.size === wrappers.length, 'Incomplete Codex history');
  const result = [...calls.values()];
  for (const [i, wrapper] of wrappers.entries()) {
    assert.ok(
      wrapper.complete && wrapper.name === result[i].name && 'output' in result[i],
      'Incomplete tool call',
    );
  }
  return result;
}
