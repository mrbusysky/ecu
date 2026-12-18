import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REPO } from '../cli/version.mjs';
import { drivePromotion, drivePull } from '../release/drive.mjs';

const repo = { full_name: REPO };
const head = 'a'.repeat(40);
const merged = 'b'.repeat(40);
const dev = 'c'.repeat(40);
const main = 'd'.repeat(40);

function fixture({ states = ['pending', 'passed'], mergeable = ['blocked', 'clean'], changes = {} } = {}) {
  const calls = { verify: 0, reviews: [], merges: [], waits: 0 };
  let polls = 0;
  const pull = () => ({
    number: 7,
    state: 'open',
    draft: false,
    head: { repo, ref: 'automation/ecu-release', sha: head },
    base: { repo, ref: 'dev', sha: dev },
    mergeable_state: mergeable[Math.min(Math.max(polls - states.length, 0), mergeable.length - 1)],
    ...(changes[polls] ?? {}),
  });
  const deps = {
    api: async (route) => {
      assert.equal(route, 'pulls/7');
      polls++;
      return pull();
    },
    checks: async () => {
      const state = states[Math.min(calls.waits, states.length - 1)];
      if (state === 'failed') throw new Error('Unsuccessful PR checks');
      return state === 'passed';
    },
    verify: async () => {
      calls.verify++;
    },
    review: async (route, data) => {
      calls.reviews.push({ route, data });
      return { state: 'APPROVED', commit_id: data.commit_id };
    },
    app: async (route, data, method) => {
      calls.merges.push({ route, data, method });
      return { merged: true, sha: merged };
    },
    wait: async () => {
      calls.waits++;
    },
  };
  return { deps, calls };
}

test('a bot PR merges only after its checks pass, a fresh verification and an approval of the exact head', async () => {
  const { deps, calls } = fixture();
  assert.equal(await drivePull(7, deps), merged);
  assert.equal(calls.reviews.length, 1);
  assert.deepEqual(calls.reviews[0].data.commit_id, head);
  assert.equal(calls.reviews[0].data.event, 'APPROVE');
  assert.ok(calls.verify >= 2, 'verified before approval and again before merging');
  assert.deepEqual(calls.merges, [
    { route: 'pulls/7/merge', data: { sha: head, merge_method: 'merge' }, method: 'PUT' },
  ]);
});

test('failed checks, a changed PR or failed verification stop before any approval or merge', async () => {
  for (const [options, verify, pattern] of [
    [{ states: ['failed'] }, null, /Unsuccessful/],
    [{ changes: { 2: { head: { repo, ref: 'automation/ecu-release', sha: dev } } } }, null, /changed/],
    [{ changes: { 2: { state: 'closed' } } }, null, /changed/],
    [{ states: ['passed'] }, 'fail', /stale/],
  ]) {
    const { deps, calls } = fixture(options);
    if (verify)
      deps.verify = async () => {
        throw new Error('stale branches');
      };
    await assert.rejects(drivePull(7, deps), pattern);
    assert.equal(calls.reviews.length, 0);
    assert.equal(calls.merges.length, 0);
  }
});

test('slow checks, a PR that never becomes mergeable or a refused merge leave the PR for review', async () => {
  const slow = fixture({ states: ['pending'] });
  await assert.rejects(drivePull(7, { ...slow.deps, polls: 3 }), /in time/);
  assert.equal(slow.calls.merges.length, 0);

  const blocked = fixture({ mergeable: ['blocked'] });
  await assert.rejects(drivePull(7, blocked.deps), /mergeable/);
  assert.equal(blocked.calls.reviews.length, 1);
  assert.equal(blocked.calls.merges.length, 0);

  const moved = fixture({ changes: { 3: { head: { repo, ref: 'automation/ecu-release', sha: dev } } } });
  await assert.rejects(drivePull(7, moved.deps), /changed/);
  assert.equal(moved.calls.merges.length, 0);

  const refused = fixture();
  refused.deps.app = async () => ({ merged: false });
  await assert.rejects(drivePull(7, refused.deps), /Merge failed/);

  const unapproved = fixture();
  unapproved.deps.review = async () => ({ state: 'COMMENTED', commit_id: head });
  await assert.rejects(drivePull(7, unapproved.deps), /Approval/);
  assert.equal(unapproved.calls.merges.length, 0);
});

test('promotion opens the dev to main PR with the app and stops when main already has dev', async () => {
  const lines = [];
  const opened = [];
  const base = {
    review: async () => assert.fail('no review expected'),
    app: async () => assert.fail('no app write expected'),
    report: (line) => lines.push(line),
    wait: async () => {},
  };
  const api = (status) => async (route) => {
    if (route === 'branches/main') return { commit: { sha: main } };
    assert.equal(route, 'compare/' + main + '...' + dev);
    return { status };
  };
  for (const status of ['identical', 'behind']) {
    const result = await drivePromotion(dev, {
      ...base,
      api: api(status),
      open: async () => assert.fail('opened'),
    });
    assert.equal(result, null);
  }
  assert.ok(lines.every((line) => /already/.test(line)));

  const result = await drivePromotion(dev, {
    ...base,
    api: api('ahead'),
    open: async (sha, tip, client, write) => {
      opened.push({ sha, tip, write });
      return { number: 9 };
    },
    drive: async (number) => (number === 9 ? merged : assert.fail('wrong PR')),
  });
  assert.deepEqual(result, { number: 9, merged });
  assert.equal(opened.length, 1);
  assert.equal(opened[0].sha, dev);
  assert.equal(opened[0].tip, main);
  assert.equal(opened[0].write, base.app);
});
