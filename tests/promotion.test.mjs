import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REPO } from '../cli/version.mjs';
import { releasePaths } from '../release/metadata.mjs';
import { additions, promote, promotionDetails, updateRef } from '../release/promotion.mjs';
import { verifyRepair } from '../release/replan.mjs';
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

test('an identical signed proposal is reused without another commit, push or feedback event', async () => {
  const { title, body } = promotionDetails(next, dev, main);
  const existing = { ...pr, title, body, base: { ...pr.base, sha: dev } };
  const input = inputs([existing]);
  const files = [...releasePaths(next)].map((path) => ({ path, contents: Buffer.from(path).toString('base64') }));
  const commit = {
    sha: old,
    commit: { verification: { verified: true }, message: title },
    author: pr.user,
    parents: [{ sha: dev }],
  };
  const api = (route) => (route === 'commits/' + old ? commit : input.api(route));
  const git = (cmd, arg) => (cmd === 'show' ? arg.slice(old.length + 1) : input.git(cmd));
  const args = { ...input, git, api, files };
  assert.equal((await promote(args)).number, pr.number);
  assert.deepEqual(input.calls, []);
  files[0].contents = Buffer.from('different').toString('base64');
  await promote(args);
  assert.equal(input.calls.at(-1).method, 'PATCH');
});

function repair() {
  const env = {
    GITHUB_REPOSITORY: REPO,
    GITHUB_EVENT_NAME: 'workflow_dispatch',
    GITHUB_WORKFLOW_REF: REPO + '/.github/workflows/replan.yml@refs/heads/main',
    GITHUB_REF: 'refs/heads/main',
    GITHUB_SHA: main,
    EXPECTED_DEV: dev,
    ECU_RELEASE_PR_ENABLED: 'true',
  };
  const repo = { full_name: REPO };
  const sync = {
    merged_at: '2026-12-14',
    merge_commit_sha: dev,
    head: { repo, ref: 'main', sha: main },
    base: { repo, ref: 'dev', sha: old },
  };
  const run = {
    head_sha: main,
    head_branch: 'main',
    event: 'push',
    path: '.github/workflows/ci.yml',
    conclusion: 'success',
  };
  const routes = {
    ['commits/' + dev + '/pulls?per_page=100']: [sync],
    ['actions/workflows/ci.yml/runs?event=push&branch=main&head_sha=' + main]: { workflow_runs: [run] },
    'branches/dev': { commit: { sha: dev } },
    'branches/main': { commit: { sha: main } },
  };
  const history = {
    HEAD: dev,
    [dev + '^{tree}']: head,
    [old + '^{tree}']: head,
    [main + '^{tree}']: '5'.repeat(40),
    [main + ':package.json']: '{"version":"0.4.3"}',
    [dev + ':package.json']: '{"version":"0.4.3"}',
    parents: [dev, old, main].join(' '),
  };
  const git = (...args) => history[args[0] === 'rev-list' ? 'parents' : args.at(-1)];
  const check = () => verifyRepair({ main, env, git, api: async (route) => routes[route] });
  return { check, env, sync, run, history, routes };
}

test('manual recovery accepts only a pinned main-to-dev history repair with green main CI', async () => {
  assert.equal(await repair().check(), dev);
  for (const change of [
    (x) => (x.env.GITHUB_EVENT_NAME = 'push'),
    (x) => (x.env.GITHUB_REPOSITORY = 'fork/ecu'),
    (x) => (x.env.GITHUB_REF = 'refs/heads/dev'),
    (x) => (x.env.GITHUB_WORKFLOW_REF = 'wrong'),
    (x) => (x.env.GITHUB_SHA = dev),
    (x) => (x.env.EXPECTED_DEV = old),
    (x) => (x.env.ECU_RELEASE_PR_ENABLED = 'false'),
    (x) => (x.sync.head.ref = 'feature'),
    (x) => (x.sync.head.repo = { full_name: 'fork/ecu' }),
    (x) => (x.sync.head.sha = old),
    (x) => (x.history.parents = [dev, main, old].join(' ')),
    (x) => (x.history[dev + '^{tree}'] = old),
    (x) => (x.history[main + '^{tree}'] = head),
    (x) => (x.history[main + ':package.json'] = '{"version":"0.4.4"}'),
    (x) => (x.run.conclusion = 'failure'),
    (x) => (x.routes['branches/dev'].commit.sha = old),
    (x) => (x.routes['branches/main'].commit.sha = old),
  ]) {
    const f = repair();
    change(f);
    await assert.rejects(f.check(), /repair|Branches changed|main CI/);
  }
});

test('replanning is manual, shares the draft lock and executes only protected main code', () => {
  const workflow = fs.readFileSync('.github/workflows/replan.yml', 'utf8');
  assert.match(workflow, /on:\s+workflow_dispatch:/);
  assert.match(workflow, /github.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /group: ecu-release-draft\s+cancel-in-progress: false/);
  assert.match(workflow, /ref: \$\{\{ github.sha \}\}\s+path: trusted/);
  assert.match(workflow, /ref: refs\/heads\/dev\s+path: source/);
  assert.match(workflow, /working-directory: trusted[\s\S]*run: node release\/replan\.mjs \.\.\/source/);
  assert.doesNotMatch(
    workflow,
    /^ {2}(pull_request|push|workflow_run|schedule):|npm publish|id-token:|git push|git tag|gh pr merge/m,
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
