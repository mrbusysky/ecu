import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REPO } from '../cli/version.mjs';
import { releasePaths } from '../release/metadata.mjs';
import { additions, promote, promotionDetails, updateRef } from '../release/promotion.mjs';
import {
  appWriter,
  preparedRelease,
  prepareRequest,
  runRequest,
  verifyRequest,
  verifyBaseline,
} from '../release/replan.mjs';
import { devRoute } from '../release/branches.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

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
    if (route === 'git/ref/heads/automation/ecu-release') return { object: { sha: head } };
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

test('a separate writer opens the release PR while GitHub Actions signs the commit', async () => {
  const input = inputs();
  const opened = [];
  await promote({ ...input, open: async (route, data) => (opened.push({ route, data }), pr) });
  assert.equal(opened.length, 1);
  assert.equal(opened[0].route, 'pulls');
  assert.equal(opened[0].data.head, 'automation/ecu-release');
  assert.ok(!input.calls.some((call) => call.route === 'pulls'));
  assert.ok(input.calls.some((call) => call.route === 'graphql'));
  // An open proposal from the app passes the PR check and reaches commit verification.
  const reused = inputs([{ ...pr, user: { login: 'mrbusysky-ecu-sync[bot]' } }]);
  await assert.rejects(promote(reused), (error) => !/promotion PR or head/.test(error.message));
  const other = inputs([{ ...pr, user: { login: 'mrbusysky-ecu-sync' } }]);
  await assert.rejects(promote(other), /promotion PR or head/);
});

test('stale or unexpected open proposals cannot be refreshed or replaced', async () => {
  const input = inputs([pr]);
  await assert.rejects(promote(input), /Stale|Unexpected/);
  assert.deepEqual(input.calls, []);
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
    commit: { verification: { verified: true }, message: title, committer: { date: '2026-12-15T14:00:00Z' } },
    author: pr.user,
    parents: [{ sha: dev }],
    files: files.map(({ path }) => ({ filename: path, status: 'modified' })),
  };
  const api = (route) => (route === 'commits/' + old ? commit : input.api(route));
  const git = (cmd, arg) =>
    cmd === 'show' ? arg.slice(old.length + 1) : cmd === 'merge-base' ? arg : input.git(cmd);
  const args = { ...input, git, api, files };
  assert.equal((await promote(args)).number, pr.number);
  assert.deepEqual(input.calls, []);
  const log = (day) => '# Changelog\n\n## [Unreleased]\n\n## [' + next + '] - 2026-12-' + day + '\n';
  files.find((file) => file.path === 'CHANGELOG.md').contents = Buffer.from(log(16)).toString('base64');
  args.git = (cmd, arg) => (cmd === 'show' && arg.endsWith(':CHANGELOG.md') ? log(15) : git(cmd, arg));
  assert.equal((await promote(args)).number, pr.number);
  assert.deepEqual(input.calls, []);
  files[0].contents = Buffer.from('different').toString('base64');
  await assert.rejects(promote(args), /Stale/);
  assert.deepEqual(input.calls, []);
});

function repair() {
  const env = {
    GITHUB_REPOSITORY: REPO,
    GITHUB_EVENT_NAME: 'workflow_dispatch',
    GITHUB_WORKFLOW_REF: REPO + '/.github/workflows/replan.yml@refs/heads/main',
    GITHUB_REF: 'refs/heads/main',
    GITHUB_SHA: main,
    EXPECTED_DEV: dev,
    ECU_MANUAL_RELEASE_PR_ENABLED: 'true',
    GITHUB_ACTIONS: 'true',
    GITHUB_RUN_ATTEMPT: '1',
    GITHUB_RUN_ID: '100',
    GITHUB_ACTOR: 'mrbusysky',
    GITHUB_ACTOR_ID: '123',
    GITHUB_REPOSITORY_OWNER_ID: '123',
    GITHUB_TRIGGERING_ACTOR: 'mrbusysky',
    GITHUB_REF_PROTECTED: 'true',
  };
  const repo = { full_name: REPO };
  const sync = {
    number: 45,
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
  const devCI = { ...run, head_sha: dev, head_branch: 'dev' };
  const routes = {
    ['actions/workflows/ci.yml/runs?event=push&branch=dev&head_sha=' + dev]: { workflow_runs: [devCI] },
    'pulls?state=open&base=main&head=mrbusysky:dev': [],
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
  const git = (...args) =>
    args[0] === 'merge-base' ? main : history[args[0] === 'rev-list' ? 'parents' : args.at(-1)];
  const api = async (route) => routes[route];
  const check = () => verifyRequest({ main, env, git, api });
  return { check, env, sync, run, devCI, history, routes, git, api };
}

// Reproduce a feature on dev, a same-version maintenance merge into main,
// then the return sync. The tag predates both merges.
function maintenance() {
  const f = repair();
  const prior = '6'.repeat(40);
  const promotion = {
    merged_at: '2026-12-14',
    merge_commit_sha: main,
    head: { repo: { full_name: REPO }, ref: 'dev', sha: old },
    base: { repo: { full_name: REPO }, ref: 'main', sha: prior },
  };
  f.routes['commits/' + main + '/pulls?per_page=100'] = [promotion];
  const data = {
    ...f.history,
    [main + '^{tree}']: head,
    [prior + ':package.json']: '{"version":"0.4.3"}',
    mainParents: [main, prior, old].join(' '),
    before: 'feat: project skills',
    sync: 'chore: sync main back into dev',
  };
  const git = (cmd, ...args) => {
    const key = args.at(-1);
    if (cmd === 'rev-list') return key === main ? data.mainParents : data.parents;
    if (cmd === 'rev-parse' && key === '--is-shallow-repository') return 'false';
    if (cmd === 'tag') return 'v0.4.3';
    if (key === 'refs/tags/v0.4.3^{commit}') return prior;
    if (cmd === 'merge-base') return args[0] === main ? main : prior;
    if (cmd === 'log') {
      assert.equal(key, prior + '..' + dev);
      return [dev, old + ' ' + main, data.sync, old, prior, data.before, ''].join('\0');
    }
    return data[key];
  };
  const route = () => devRoute(dev, f.api, git);
  const resume = () => verifyRequest({ main, env: f.env, git, api: f.api });
  return { ...f, route, resume, data, prior, promotion };
}

test('a verified maintenance return previews an outstanding bump and permits a pinned owner request', async () => {
  const f = maintenance();
  assert.equal(await f.route(), 'plan');
  assert.equal(await f.resume(), f.sync);
  const repairOnly = repair();
  assert.equal(await devRoute(dev, repairOnly.api, repairOnly.git), 'sync');
});

test('published, no-bump, altered and unrelated syncs cannot create a proposal', async () => {
  for (const change of [
    (f) => (f.data[f.prior + ':package.json'] = '{"version":"0.4.2"}'),
    (f) => (f.data.before = 'docs: revise instructions'),
    (f) => (f.data.before = 'unclassified work'),
    (f) => (f.data.sync = 'chore: sync\n\nRelease-As: 1.0.0'),
    (f) => (f.data.parents = [dev, main, old].join(' ')),
    (f) => (f.data.mainParents = [main, old, f.prior].join(' ')),
    (f) => (f.data[dev + '^{tree}'] = main),
    (f) => (f.data[old + '^{tree}'] = dev),
    (f) => (f.promotion.head.ref = 'feature'),
    (f) => (f.promotion.head.repo.full_name = 'fork/ecu'),
    (f) => (f.promotion.head.sha = dev),
    (f) => (f.promotion.base.sha = dev),
  ]) {
    const f = maintenance();
    change(f);
    assert.equal(await f.route(), 'sync');
    await assert.rejects(f.resume(), /repair/);
  }
});

test('automatic maintenance recovery requires an exact promotion, current tips and successful main CI', async () => {
  for (const change of [
    (f) => (f.routes['commits/' + main + '/pulls?per_page=100'] = []),
    (f) => (f.run.conclusion = 'failure'),
    (f) => (f.run.conclusion = null),
    (f) => (f.run.head_sha = old),
    (f) => (f.routes['branches/dev'].commit.sha = old),
    (f) => (f.routes['branches/main'].commit.sha = old),
  ]) {
    const f = maintenance();
    change(f);
    await assert.rejects(f.route(), /Cannot identify|main CI|Branches changed/);
    await assert.rejects(f.resume(), /Cannot identify|main CI|Branches changed/);
  }
});

test('owner requests require a protected dispatch, current tips and green CI', async () => {
  const valid = repair();
  assert.equal(await valid.check(), valid.sync);
  for (const change of [
    (x) => (x.env.GITHUB_EVENT_NAME = 'push'),
    (x) => (x.env.GITHUB_REPOSITORY = 'fork/ecu'),
    (x) => (x.env.GITHUB_REF = 'refs/heads/dev'),
    (x) => (x.env.GITHUB_WORKFLOW_REF = 'wrong'),
    (x) => (x.env.GITHUB_SHA = dev),
    (x) => (x.env.EXPECTED_DEV = old),
    (x) => (x.env.ECU_MANUAL_RELEASE_PR_ENABLED = 'false'),
    (x) => (x.env.GITHUB_ACTIONS = 'false'),
    (x) => (x.env.GITHUB_REF_PROTECTED = 'false'),
    (x) => (x.env.GITHUB_RUN_ATTEMPT = '2'),
    (x) => (x.env.GITHUB_ACTOR_ID = '124'),
    (x) => (x.env.GITHUB_ACTOR_ID = x.env.GITHUB_REPOSITORY_OWNER_ID = ''),
    (x) => (x.env.GITHUB_TRIGGERING_ACTOR = 'other'),
    (x) => (x.env.EXPECTED_DEV = 'HEAD'),
    (x) => (x.devCI.conclusion = 'failure'),
    (x) => (x.devCI.head_sha = old),
    (x) => (x.routes['pulls?state=open&base=main&head=mrbusysky:dev'] = [pr]),
    (x) => (x.env.GITHUB_RUN_ID = ''),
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
    await assert.rejects(f.check(), /repair|Branches changed|CI|request|promotion|version/);
  }
});

test('only the sync app identity may open and merge release PRs from Prepare', () => {
  assert.equal(typeof appWriter({ ECU_APP_TOKEN: 'token', ECU_APP_SLUG: 'mrbusysky-ecu-sync' }), 'function');
  for (const env of [
    {},
    { ECU_APP_TOKEN: 'token' },
    { ECU_APP_SLUG: 'mrbusysky-ecu-sync' },
    { ECU_APP_TOKEN: 'token', ECU_APP_SLUG: 'github-actions' },
    { ECU_APP_TOKEN: 'token', ECU_APP_SLUG: 'another-app' },
  ])
    assert.equal(appWriter(env), null, JSON.stringify(env));
});

test('a request after the release PR merged resumes with the promotion, and only for the owner', async () => {
  const { env, sync } = repair();
  const repo = { full_name: REPO };
  const git = (cmd) => (cmd === 'rev-parse' ? dev + '\n' : assert.fail(cmd));
  const api = (tip) => async (route) => {
    assert.equal(route, 'commits/' + dev + '/pulls?per_page=100');
    return [tip];
  };
  const release = { ...sync, head: { repo, ref: 'automation/ecu-release', sha: head } };
  assert.equal(await preparedRelease({ main, env, git, api: api(release) }), dev);
  assert.equal(await preparedRelease({ main, env, git, api: api(sync) }), null);
  await assert.rejects(
    preparedRelease({ main, env: { ...env, GITHUB_ACTOR_ID: '999' }, git, api: api(release) }),
    /owner request/,
  );
});

test('a request prepares, merges and promotes with the app, resumes after the metadata merge and reports stops', async () => {
  const { env, sync } = repair();
  const repo = { full_name: REPO };
  const summary = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ecu-run-')), 'summary.md');
  const app = { ...env, GITHUB_STEP_SUMMARY: summary, ECU_APP_TOKEN: 'token', ECU_APP_SLUG: 'mrbusysky-ecu-sync' };
  const plain = { ...env, GITHUB_STEP_SUMMARY: summary };
  const git = (cmd) => (cmd === 'rev-parse' ? dev + '\n' : assert.fail(cmd));
  const release = { ...sync, head: { repo, ref: 'automation/ecu-release', sha: head } };
  const api = (tip) => async (route) => {
    assert.equal(route, 'commits/' + dev + '/pulls?per_page=100');
    return [tip];
  };
  const calls = [];
  const deps = {
    root: 'source',
    main,
    git,
    prepare: async (input) => (calls.push(['prepare', typeof input.open]), { number: 5 }),
    pull: async (number) => (calls.push(['pull', number]), old),
    promote: async (sha, input) => (calls.push(['promote', sha, typeof input.app]), { number: 6 }),
  };
  assert.deepEqual(await runRequest({ ...deps, env: app, api: api(sync) }), { number: 6 });
  assert.deepEqual(calls.splice(0), [
    ['prepare', 'function'],
    ['pull', 5],
    ['promote', old, 'function'],
  ]);
  assert.deepEqual(await runRequest({ ...deps, env: plain, api: api(sync) }), { number: 5 });
  assert.deepEqual(calls.splice(0), [['prepare', 'undefined']]);
  assert.equal(await runRequest({ ...deps, env: app, api: api(sync), prepare: async () => undefined }), undefined);
  assert.deepEqual(await runRequest({ ...deps, env: app, api: api(release) }), { number: 6 });
  assert.deepEqual(calls.splice(0), [['promote', dev, 'function']]);
  await assert.rejects(runRequest({ ...deps, env: plain, api: api(release) }), /Finish or reverse/);
  assert.match(fs.readFileSync(summary, 'utf8'), /\*\*Stopped:\*\* Finish or reverse/);
});

test('replanning is manual, shares the draft lock and executes only protected main code', () => {
  const workflow = fs.readFileSync('.github/workflows/replan.yml', 'utf8');
  assert.match(workflow, /name: Prepare ECU release/);
  assert.match(workflow, /github.actor_id == github.repository_owner_id/);
  assert.match(workflow, /github.actor == github.triggering_actor/);
  assert.match(workflow, /github.run_attempt == '1'/);
  assert.match(workflow, /github.ref_protected/);
  assert.match(workflow, /ECU_MANUAL_RELEASE_PR_ENABLED/);
  assert.ok(workflow.indexOf('gh api') > 0 && workflow.indexOf('gh api') < workflow.indexOf('actions/checkout'));
  assert.match(workflow, /on:\s+workflow_dispatch:/);
  assert.match(workflow, /github.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /group: ecu-release-draft\s+cancel-in-progress: false/);
  assert.match(workflow, /ref: \$\{\{ github.sha \}\}\s+path: trusted/);
  assert.match(workflow, /ref: \$\{\{ steps.dev.outputs.sha \}\}\s+path: source/);
  assert.match(workflow, /dev_sha:[\s\S]*?required: false/);
  assert.ok(workflow.indexOf('id: dev') < workflow.indexOf('actions/checkout'));
  assert.match(workflow, /environment: ecu-sync/);
  assert.match(workflow, /create-github-app-token@[0-9a-f]{40}/);
  assert.match(workflow, /timeout-minutes: 60/);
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
  assert.deepEqual(input.calls.at(-1), { temp, head: dev, cleanup: true });
  assert.equal(input.calls.length, 2);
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

test('an owner can select a feature merge while prepared versions stay on hold', async () => {
  const f = repair();
  f.sync.head.ref = 'feature';
  assert.equal(await f.check(), f.sync);
  f.history[dev + ':package.json'] = '{"version":"0.5.0"}';
  await assert.rejects(f.check(), /version/);
  f.history[dev + ':package.json'] = '{"version":"0.4.3"}';
  f.sync.head.ref = 'automation/ecu-release';
  await assert.rejects(f.check(), /prepared/);
});

test('only a published ancestor with an unused next tag, release and npm version can advance', async () => {
  const current = '0.5.0';
  const plan = { current, source: 'tag', next: '0.6.0', base: old };
  const data = {
    'git/ref/tags/v0.5.0': { object: { type: 'tag', sha: head } },
    ['git/tags/' + head]: {
      verification: { verified: true },
      tag: 'v0.5.0',
      object: { type: 'commit', sha: old },
    },
    'releases/tags/v0.5.0': { tag_name: 'v0.5.0', published_at: '2026-12-01', draft: false },
    'git/ref/tags/v0.6.0': null,
    'releases/tags/v0.6.0': null,
  };
  const npm = { 'dist-tags': { latest: current }, versions: { [current]: {} } };
  const args = {
    main,
    api: async (route) => data[route],
    git: () => old,
    env: { ECU_PUBLISH_ENABLED: 'true' },
    fetcher: async () => ({ ok: true, json: async () => npm }),
  };
  await verifyBaseline(plan, args);
  await assert.rejects(verifyBaseline({ ...plan, source: 'notes' }, args), /baseline/);
  await assert.rejects(verifyBaseline(plan, { ...args, git: () => main }), /baseline/);
  await assert.rejects(verifyBaseline(plan, { ...args, fetcher: async () => ({ ok: false }) }), /npm/);
  for (const key of Object.keys(data)) {
    const api = async (route) => (route === key ? {} : data[route]);
    await assert.rejects(verifyBaseline(plan, { ...args, api }), /baseline|already/);
  }
  npm.versions[plan.next] = {};
  await assert.rejects(verifyBaseline(plan, args), /npm/);
});

test('a branch change after publishing the bot ref stops PR creation', async () => {
  const f = inputs();
  const api = (route) =>
    route === 'branches/main' && f.calls.some((op) => op.cleanup) ? { commit: { sha: old } } : f.api(route);
  await assert.rejects(promote({ ...f, api }), /Branches changed/);
  assert.equal(f.calls.at(-1).cleanup, true);
  assert.ok(!f.calls.some((op) => op.route === 'pulls'));
});

test('a verified interrupted proposal needs only a PR, while a closed sibling requires a lease', async () => {
  const input = inputs();
  const { title } = promotionDetails(next, dev, main);
  const files = [...releasePaths(next)].map((path) => ({ path, contents: Buffer.from(path).toString('base64') }));
  const commit = {
    sha: old,
    author: pr.user,
    parents: [{ sha: dev }],
    commit: { verification: { verified: true }, message: title },
    files: files.map(({ path }) => ({ filename: path, status: 'modified' })),
  };
  const api = (route) => {
    if (route === 'commits/' + old) return commit;
    if (route === 'git/ref/heads/automation/ecu-release' && commit.parents[0].sha === dev)
      return { object: { sha: old } };
    return input.api(route);
  };
  const git = (cmd, arg) => (cmd === 'merge-base' ? arg : cmd === 'show' ? arg.slice(old.length + 1) : old);
  const args = { ...input, files, api, git };
  await promote(args);
  assert.deepEqual(
    input.calls.map((c) => c.route),
    ['pulls'],
  );
  input.calls.length = 0;
  commit.parents[0].sha = main;
  await promote(args);
  assert.equal(input.calls[2].old, old);
  assert.equal(input.calls.at(-1).route, 'pulls');
  input.calls.length = 0;
  commit.files[0].filename = 'other.txt';
  await assert.rejects(promote(args), /Unexpected/);
  assert.deepEqual(input.calls, []);
});

test('owner requests with no bump or unclassified commits never reach submission', async (t) => {
  const f = repair();
  f.sync.head.ref = 'feature';
  const root = process.cwd();
  const { version } = JSON.parse(fs.readFileSync('package.json'));
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'ecu-request-'));
  t.after(() => fs.rmSync(scratch, { recursive: true, force: true }));
  const summary = path.join(scratch, 'summary');
  f.env.GITHUB_STEP_SUMMARY = summary;
  let message = 'docs: revise instructions';
  const git = (cmd, ...args) => {
    if (cmd === 'show') return JSON.stringify({ version });
    if (cmd === 'rev-parse' && args.includes('--is-shallow-repository')) return 'false';
    if (cmd === 'tag') return 'v' + version;
    if (cmd === 'rev-parse' && args.at(-1).startsWith('refs/tags/')) return main;
    if (cmd === 'log') return [dev, main, message, ''].join('\0');
    return f.git(cmd, ...args);
  };
  const run = () => prepareRequest({ ...f, root, main, git, submit: () => assert.fail('unexpected submission') });
  await run();
  assert.match(fs.readFileSync(summary, 'utf8'), /No version change/);
  message = 'unclassified work';
  await assert.rejects(run(), /Manual review/);
});
