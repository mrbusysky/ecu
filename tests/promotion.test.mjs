import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REPO } from '../cli/version.mjs';
import { releasePaths } from '../release/metadata.mjs';
import { additions, promote, promotionDetails, updateRef } from '../release/promotion.mjs';
import fs from 'node:fs';

const main = '1'.repeat(40),
  dev = '2'.repeat(40),
  old = '3'.repeat(40),
  head = '4'.repeat(40);
const next = '0.2.0-beta.4',
  temp = 'automation/prepare-100-1';
const pr = {
  number: 22,
  user: { login: 'github-actions[bot]' },
  base: { ref: 'dev' },
  head: { ref: 'automation/ecu-release', sha: old, repo: { full_name: REPO } },
};
function inputs(pulls = []) {
  const calls = [];
  const api = async (route) => {
    if (route === 'branches/main') return { commit: { sha: main } };
    if (route === 'branches/dev') return { commit: { sha: dev } };
    if (route.startsWith('pulls?')) return pulls;
    if (route === 'commits/' + old) return { commit: { verification: { verified: true } }, author: pr.user };
    assert.fail(route);
  };
  const write = async (route, data, method = 'POST') => {
    calls.push({ route, data, method });
    if (route === 'graphql') return { data: { createCommitOnBranch: { commit: { oid: head } } } };
    return pr;
  };
  const git = (cmd) => (cmd === 'merge-base' ? main : pulls.length ? old : '');
  const publish = (operation) => calls.push(operation);
  return { api, write, git, publish, main, dev, files: [], next, temp, calls };
}

test('promotion preserves dev, generates a ready PR and cleans up the staging ref', async () => {
  const input = inputs();
  await promote(input);
  const [create, mutation, push, cleanup, open] = input.calls;
  assert.deepEqual(create.data, { ref: 'refs/heads/' + temp, sha: dev });
  assert.equal(mutation.data.variables.input.expectedHeadOid, dev);
  assert.deepEqual(push, { temp, head, old: '', dev, next });
  assert.deepEqual(cleanup, { temp, head, cleanup: true });
  assert.equal(open.route, 'pulls');
  assert.equal(open.data.base, 'dev');
  assert.equal(open.data.head, 'automation/ecu-release');
  assert.equal(open.data.draft, false);
  assert.ok(open.data.body.includes(promotionDetails(next, dev, main).marker));
  assert.throws(() => promotionDetails(next, 'bad', main), /revision/);
});

test('a new dev push refreshes only the expected bot PR', async () => {
  const input = inputs([pr]);
  await promote(input);
  assert.equal(input.calls[2].old, old);
  assert.equal(input.calls.at(-1).route, 'pulls/22');
  assert.equal(input.calls.at(-1).method, 'PATCH');
  for (const pulls of [
    [pr, pr],
    [{ ...pr, base: { ref: 'main' } }],
    [{ ...pr, user: { login: 'unknown' } }],
    [{ ...pr, head: { ...pr.head, sha: dev } }],
  ]) {
    const blocked = inputs(pulls);
    await assert.rejects(promote(blocked), /Unexpected/);
    assert.equal(blocked.calls.length, 0);
  }
  const edited = inputs([pr]);
  await assert.rejects(
    promote({
      ...edited,
      api: async (r) =>
        r.startsWith('commits/') ? { commit: { verification: { verified: false } } } : edited.api(r),
    }),
    /author/,
  );
});

test('divergence and races stop publication without overwriting the PR', async () => {
  const input = inputs();
  await assert.rejects(promote({ ...input, git: () => old }), /Sync main/);
  await assert.rejects(promote({ ...input, main: old }), /Branches changed/);
  assert.equal(input.calls.length, 0);
  const api = async (r) => (input.calls.length && r === 'branches/dev' ? { commit: { sha: head } } : input.api(r));
  await assert.rejects(promote({ ...input, api }), /Branches changed/);
  assert.deepEqual(input.calls.at(-1), { temp, head, cleanup: true });
  assert.equal(input.calls.length, 3);
  const failed = inputs();
  await assert.rejects(
    promote({
      ...failed,
      publish: (op) => {
        if (!op.cleanup) throw Error('lease');
        failed.publish(op);
      },
    }),
    /lease/,
  );
  assert.equal(failed.calls.at(-1).cleanup, true);
});

test('the promotion input is exactly the eight release files from a prepared tree', () => {
  const v = JSON.parse(fs.readFileSync('package.json')).version;
  const files = additions(process.cwd(), v);
  assert.deepEqual(new Set(files.map((f) => f.path)), releasePaths(v));
  for (const f of files) assert.deepEqual(Buffer.from(f.contents, 'base64'), fs.readFileSync(f.path));
});

test('writer leases both refs and never pushes main or dev', () => {
  const calls = [];
  const git = (...args) => {
    calls.push(args);
    if (args[0] === 'rev-list') return head + ' ' + dev;
    if (args[0] === 'diff') return [...releasePaths(next)].join('\n');
  };
  const input = { temp, head, old, dev, next };
  updateRef(git, input);
  assert.deepEqual(calls.at(-1), [
    'push',
    '--force-with-lease=refs/heads/automation/ecu-release:' + old,
    'origin',
    head + ':refs/heads/automation/ecu-release',
  ]);
  updateRef(git, { ...input, cleanup: true });
  assert.deepEqual(calls.at(-1), [
    'push',
    '--force-with-lease=refs/heads/' + temp + ':' + head,
    'origin',
    ':refs/heads/' + temp,
  ]);
  assert.throws(() => updateRef(git, { ...input, dev: old }), /Unexpected/);
  assert.throws(
    () => updateRef((...args) => (args[0] === 'diff' ? 'bad.txt' : git(...args)), input),
    /Unexpected/,
  );
});

test('unsuccessful signing cleans up only the staging ref at the expected revision', async () => {
  const input = inputs();
  await assert.rejects(promote({ ...input, write: async (route) => (route === 'graphql' ? {} : pr) }), /signed/);
  assert.deepEqual(input.calls, [{ temp, head: dev, cleanup: true }]);
});
