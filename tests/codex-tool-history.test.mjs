import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codexToolHistory } from '../quality/codex-tool-history.mjs';

const start = { type: 'thread.started', thread_id: 'trial' };
const turn = { type: 'turn.started' };
const end = { type: 'turn.completed' };
const meta = { type: 'session_meta', payload: { id: 'trial' } };
const done = { type: 'event_msg', payload: { type: 'task_complete' } };
const response = (payload) => ({ type: 'response_item', payload });
const item = (id, type) => ({ type, item: { type: 'tool_call', tool: 'exec', id } });
const pair = (id) => [item(id, 'item.started'), item(id, 'item.completed')];
const read = response({ type: 'custom_tool_call', name: 'exec', call_id: 'a', input: 'Get-Content SKILL.md' });
const block = response({ type: 'custom_tool_call', name: 'exec', call_id: 'b', input: 'Get-Content guide.md' });
const ok = response({ type: 'custom_tool_call_output', call_id: 'a', output: [{ type: 'input_text', text: 'ok' }] });
const denied = response({ type: 'custom_tool_call_output', call_id: 'b', output: 'blocked by policy' });
const events = [start, turn, ...pair('item_1'), ...pair('item_2'), end];

test('Codex tool history pairs calls by ID, retains denials and omits unrelated messages', () => {
  const message = response({ type: 'message', content: 'not tool evidence' });
  const config = response({ type: 'configuration_update' });
  const result = codexToolHistory(events, [meta, config, message, read, block, denied, ok, done]);
  assert.deepEqual(result, [
    { id: 'a', name: 'exec', input: read.payload.input, output: ok.payload.output },
    { id: 'b', name: 'exec', input: block.payload.input, output: denied.payload.output },
  ]);
  assert.deepEqual(codexToolHistory([start, turn, end], [meta, message, done]), []);
});

test('Codex wrapper completions cannot prove a read with incomplete or mismatched session evidence', () => {
  const one = [start, turn, ...pair('item_1'), end];
  const session = [meta, read, ok, done];
  assert.throws(() => codexToolHistory(one, []));
  assert.throws(() => codexToolHistory(events, session));
  assert.throws(() => codexToolHistory(one, [meta, read, done]));
  assert.throws(() => codexToolHistory(one, [meta, read, denied, done]));
  assert.throws(() => codexToolHistory(one, [meta, read, ok, ok, done]));
  assert.throws(() => codexToolHistory(one, [meta, read, ok]));
  assert.throws(() => codexToolHistory(one, [meta, read, response({ ...ok.payload, output: [] }), done]));
  assert.throws(() => codexToolHistory(one, [meta, read, ok, response({ type: 'web_search_call' }), done]));
  assert.throws(() => codexToolHistory([{ ...start, thread_id: 'other' }, ...one.slice(1)], session));
  assert.throws(() => codexToolHistory([start, turn, item('x', 'item.started'), end], session));
});
