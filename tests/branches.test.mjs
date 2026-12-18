import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { findOnPath } from '../scripts/lib/which.mjs';
import { REPO } from '../cli/version.mjs';
import { openMainPromotion, devRoute, pendingRelease, syncDev, verifyPromotion } from '../release/branches.mjs';
import { finishSync } from '../release/sync.mjs';
import { promotionDetails } from '../release/promotion.mjs';
import { releasePaths } from '../release/metadata.mjs';

const dev = 'a'.repeat(40);
const main = 'b'.repeat(40);
const head = 'c'.repeat(40);
const repo = { full_name: REPO };
const bot = { login: 'github-actions[bot]' };
const next = '0.2.2';
const { title, body } = promotionDetails(next, dev, main);
const pr = {
  base: { repo, ref: 'dev', sha: dev },
  head: { repo, ref: 'automation/ecu-release', sha: head },
  user: bot,
  title,
  body,
};
const commit = {
  sha: head,
  author: bot,
  parents: [{ sha: dev }],
  commit: { tree: { sha: 'd'.repeat(40) }, message: title, verification: { verified: true } },
  files: [...releasePaths(next)].map((filename) => ({ filename, status: 'modified' })),
};

function client(overrides = {}) {
  const routes = {
    ['commits/' + head]: commit,
    'branches/dev': { commit: { sha: dev } },
    'branches/main': { commit: { sha: main } },
    ['compare/' + dev + '...' + main]: { status: 'ahead' },
    'pulls?state=open&base=dev&head=mrbusysky:main': [],
    ...overrides,
  };
  return async (route) => {
    assert.ok(Object.hasOwn(routes, route), route);
    return routes[route];
  };
}

test('a local main sync without proven recovery history stays idle regardless of its reported diff', async () => {
  const merge = {
    merged_at: '2026-12-12T00:00:00Z',
    merge_commit_sha: dev,
    base: { repo, ref: 'dev' },
    head: { repo, ref: 'main' },
  };
  const check = (...pulls) => devRoute(dev, client({ ['commits/' + dev + '/pulls?per_page=100']: pulls }), () => '{"version":"0.5.0"}');
  for (const changed_files of [0, 8, 12])
    assert.equal(await check({ ...merge, changed_files }, { ...merge, merge_commit_sha: head }), 'sync');
  assert.equal(await check({ ...merge, head: { repo, ref: 'feature/example' } }), 'plan');
  assert.equal(await check({ ...merge, head: { repo: { full_name: 'fork/ecu' }, ref: 'main' } }), 'plan');
  const feature = { ...merge, head: { repo, ref: 'feature/example' } };
  const versions = (_, ref) => JSON.stringify({ version: ref.startsWith(dev) ? '0.6.0' : '0.5.0' });
  assert.equal(await devRoute(dev, async () => [feature], versions), 'hold');
  assert.equal(await check({ ...merge, ...pr }), 'promote');
  await assert.rejects(check({ ...merge, ...pr, user: { login: 'owner' } }), /release bot/);
  for (const pulls of [
    [],
    [merge, merge],
    [{ ...merge, merged_at: null }],
    [{ ...merge, merge_commit_sha: head }],
    [{ ...merge, base: { repo, ref: 'main' } }],
    [{ ...merge, head: { ref: 'main', repo: null } }],
  ])
    await assert.rejects(check(...pulls), /Cannot identify/);
  await assert.rejects(
    devRoute(dev, async () => Promise.reject(new Error('API unavailable'))),
    /API unavailable/,
  );
});

test('only a verified bot promotion on the current dev and main revisions passes', async () => {
  await verifyPromotion(pr, client());
  for (const change of [
    { user: { login: 'someone' } },
    { head: { ...pr.head, repo: { full_name: 'other/ecu' } } },
    { body: '' },
    { title: 'chore: release ECU 0.3.0' },
  ])
    await assert.rejects(verifyPromotion({ ...pr, ...change }, client()));
  for (const change of [
    { author: { login: 'someone' } },
    { commit: { ...commit.commit, verification: { verified: false } } },
    { parents: [{ sha: dev }, { sha: main }] },
    { files: commit.files.slice(1) },
    { files: [...commit.files.slice(1), commit.files[1]] },
    { files: [...commit.files.slice(1), { filename: 'unrelated', status: 'added' }] },
  ])
    await assert.rejects(
      verifyPromotion(pr, client({ ['commits/' + head]: { ...commit, ...change } })),
      /verified release/,
    );
  for (const branch of ['dev', 'main'])
    await assert.rejects(
      verifyPromotion(pr, client({ ['branches/' + branch]: { commit: { sha: head } } })),
      /Branches changed|verified release/,
    );
});

test('the sync app may open release PRs, but the signed commit stays with GitHub Actions', async () => {
  const app = { login: 'mrbusysky-ecu-sync[bot]' };
  await verifyPromotion({ ...pr, user: app }, client());
  await assert.rejects(verifyPromotion({ ...pr, user: { login: 'mrbusysky-ecu-sync' } }, client()));
  await assert.rejects(
    verifyPromotion({ ...pr, user: app }, client({ ['commits/' + head]: { ...commit, author: app } })),
    /verified release/,
  );
});

test('only the exact signed merge into dev opens or reuses a dev to main release PR', async () => {
  const merged = 'e'.repeat(40);
  const merge = { sha: merged, parents: [{ sha: dev }, { sha: head }], tree: commit.commit.tree };
  const prepared = { ...pr, merged_at: '2026-12-14', merge_commit_sha: merged };
  const history = 'pulls?state=closed&base=dev&head=mrbusysky:automation/ecu-release&per_page=100';
  const route = 'pulls?state=open&base=main&head=mrbusysky:dev';
  const api = (extra = {}) =>
    client({
      [history]: [{ ...prepared, merge_commit_sha: main }, prepared],
      ['git/commits/' + merged]: merge,
      'branches/dev': { commit: { sha: merged } },
      [route]: [],
      ...extra,
    });
  const data = await openMainPromotion(merged, main, api(), (key, input) => {
    assert.equal(key, 'pulls');
    return input;
  });
  assert.equal(data.head, 'dev');
  assert.equal(data.base, 'main');
  assert.equal(data.title, title);
  assert.ok(data.body.includes(promotionDetails(next, merged, main).marker));
  const existing = {
    ...data,
    user: bot,
    base: { repo, ref: 'main', sha: main },
    head: { repo, ref: 'dev', sha: merged },
  };
  await verifyPromotion(existing, api());
  await assert.rejects(verifyPromotion({ ...existing, body: pr.body }, api()), /Stale/);
  const noWrite = () => assert.fail('unexpected write');
  assert.equal(await openMainPromotion(merged, main, api({ [route]: [existing] }), noWrite), existing);
  for (const change of [
    { [route]: [{ ...existing, user: { login: 'owner' } }] },
    { [route]: [existing, existing] },
    { [route]: [{ ...existing, body: pr.body }] },
    { ['git/commits/' + merged]: { ...merge, parents: [{ sha: dev }] } },
    { ['git/commits/' + merged]: { ...merge, parents: [...merge.parents].reverse() } },
    { ['git/commits/' + merged]: { ...merge, tree: { sha: dev } } },
    { [history]: [] },
    { [history]: [prepared, prepared] },
    { [history]: [{ ...prepared, merged_at: null }] },
    { [history]: [{ ...prepared, base: { ...prepared.base, ref: 'main' } }] },
    { 'branches/dev': { commit: { sha: head } } },
    { 'branches/main': { commit: { sha: dev } } },
  ])
    await assert.rejects(
      openMainPromotion(merged, main, api(change), noWrite),
      /Unexpected|Expected|Stale|Ambiguous|Cannot identify|Branches changed/,
    );
});

test('sync requests a review even when dev has advanced, and never writes a ref', async () => {
  for (const status of ['ahead', 'diverged', 'behind', 'identical']) {
    const calls = [];
    const result = await syncDev(
      main,
      client({ ['compare/' + dev + '...' + main]: { status } }),
      async (route, data) => {
        calls.push([route, data.head, data.base]);
        assert.match(data.title, /^chore: /);
        assert.match(data.body, /Create a merge commit/);
        return { number: 42 };
      },
    );
    const needed = status === 'ahead' || status === 'diverged';
    assert.deepEqual(calls, needed ? [['pulls', 'main', 'dev']] : []);
    assert.match(result, needed ? /#42/ : /already contains/);
  }
});

test('sync retries reuse the PR and stop on stale or unexpected data', async () => {
  const key = 'pulls?state=open&base=dev&head=mrbusysky:main';
  const existing = { number: 37, head: { repo, sha: main } };
  const write = () => assert.fail('unexpected write');
  assert.match(await syncDev(main, client({ [key]: [existing] }), write), /#37/);
  await assert.rejects(syncDev(main, client({ [key]: [pr] }), write), /Unexpected existing/);
  await assert.rejects(
    syncDev(main, client({ 'branches/main': { commit: { sha: head } } }), write),
    /Branches changed/,
  );
  await assert.rejects(syncDev(main, client({ ['compare/' + dev + '...' + main]: {} }), write), /Unknown branch/);
});

function automaticSync(release = false) {
  const sync = { number: 42, author: 'ecu-sync[bot]', dev, main };
  if (release) Object.assign(sync, { releaseTag: 'v' + next, releaseBase: dev });
  const pull = {
    number: 42,
    created_at: '2026-01-01T00:00:00Z',
    state: 'open',
    draft: false,
    changed_files: 0,
    head: { repo, ref: 'main', sha: main },
    base: { repo, ref: 'dev', sha: dev },
    user: { login: sync.author, type: 'Bot' },
    mergeable: true,
    mergeable_state: 'blocked',
    merge_commit_sha: head,
  };
  const runs = ['ci', 'submissions'].map((name) => ({
    path: '.github/workflows/' + name + '.yml',
    event: 'pull_request',
    pull_requests: [{ number: 42, head: { sha: main }, base: { sha: dev } }],
    head_sha: main,
    head_branch: 'main',
    head_repository: repo,
    created_at: pull.created_at,
    status: 'completed',
    conclusion: 'success',
  }));
  const tree = { sha: 'd'.repeat(40) };
  const push = { ...runs[0], event: 'push' };
  const routes = {
    'pulls/42': pull,
    ['actions/runs?event=pull_request&head_sha=' + main + '&per_page=100']: {
      total_count: 2,
      workflow_runs: runs,
    },
    ['actions/workflows/ci.yml/runs?event=push&branch=main&head_sha=' + main]: { workflow_runs: [push] },
    ['git/commits/' + main]: { sha: main, tree },
    ['git/commits/' + dev]: { sha: dev, tree },
    ['releases/tags/v' + next]: { tag_name: 'v' + next, draft: false, published_at: pull.created_at },
    ['git/commits/' + head]: { sha: head, tree, parents: [{ sha: dev }, { sha: main }] },
  };
  const calls = [];
  const io = {
    api: client(routes),
    wait: async () => {},
    review: async (route, data) => {
      calls.push(['actions', route, data.event, data.commit_id]);
      pull.mergeable_state = 'clean';
      return { state: 'APPROVED', commit_id: main };
    },
    app: async (route, data, method) => {
      calls.push(['app', route, data.merge_method, data.sha, method]);
      return { merged: true };
    },
  };
  return { sync, calls, routes, pull, runs, push, io, run: () => finishSync(sync, io) };
}

test('published release metadata can sync only from the exact verified dev base into the tested tree', async () => {
  const f = automaticSync(true);
  assert.match(await f.run(), /Merged .*identical trees for/);
  assert.deepEqual(f.calls, [
    ['actions', 'pulls/42/reviews', 'APPROVE', main],
    ['app', 'pulls/42/merge', 'merge', main, 'PUT'],
  ]);
  for (const change of [
    (f) => {
      f.sync.releaseBase = '';
    },
    (f) => {
      f.sync.releaseBase = head;
    },
    (f) => {
      f.sync.releaseTag = '';
    },
    (f) => {
      f.routes['git/commits/' + dev].tree = { sha: head };
    },
    (f) => {
      f.pull.changed_files++;
    },
    (f) => {
      f.pull.base.sha = head;
    },
    (f) => {
      f.pull.base.ref = 'main';
    },
    (f) => {
      f.routes['releases/tags/v' + next].draft = true;
    },
    (f) => {
      f.routes['releases/tags/v' + next].published_at = null;
    },
    (f) => {
      f.routes['git/commits/' + head].tree = { sha: dev };
    },
    (f) => {
      f.runs[0].status = 'pending';
    },
  ]) {
    const blocked = automaticSync(true);
    change(blocked);
    assert.match(await blocked.run(), /manually/);
    assert.deepEqual(blocked.calls, []);
  }
  const changed = automaticSync(true);
  changed.io.wait = async () => {
    changed.pull.base.sha = head;
  };
  assert.match(await changed.run(), /manually/);
  assert.equal(changed.calls.length, 1);
  const failed = automaticSync(true);
  failed.runs[1].conclusion = 'failure';
  await assert.rejects(failed.run(), /Unsuccessful PR checks/);
  assert.deepEqual(failed.calls, []);
});

test('only a new, identical sync gets an independent review and a revision-bound merge', async () => {
  const f = automaticSync();
  f.runs[0].status = 'in_progress';
  f.io.wait = async () => {
    f.runs[0].status = 'completed';
  };
  assert.match(await f.run(), /Merged .*identical/);
  assert.deepEqual(f.calls, [
    ['actions', 'pulls/42/reviews', 'APPROVE', main],
    ['app', 'pulls/42/merge', 'merge', main, 'PUT'],
  ]);
  const existing = { number: 42, head: { repo, sha: main } };
  const api = client({ 'pulls?state=open&base=dev&head=mrbusysky:main': [existing] });
  const fail = () => assert.fail('existing PR must remain manual');
  assert.match(await syncDev(main, api, fail, fail), /existing/);
});

test('changed files, unrelated PRs, missing checks and mismatched trees cannot earn approval', async () => {
  for (const change of [
    (f) => {
      f.pull.changed_files = 1;
    },
    (f) => {
      f.pull.draft = true;
    },
    (f) => {
      f.pull.user.login = 'other[bot]';
    },
    (f) => {
      f.pull.head.repo = { full_name: 'someone/ecu' };
    },
    (f) => {
      f.pull.base.ref = 'main';
    },
    (f) => {
      f.pull.mergeable = false;
    },
    (f) => {
      f.runs[1].pull_requests = [];
    },
    (f) => {
      f.runs[0].pull_requests[0].number = 43;
    },
    (f) => {
      f.runs[0].status = 'queued';
    },
    (f) => {
      f.routes['git/commits/' + dev].tree = { sha: head };
    },
    (f) => {
      f.routes['git/commits/' + head].tree = { sha: dev };
    },
  ]) {
    const f = automaticSync();
    change(f);
    assert.match(await f.run(), /manually/);
    assert.deepEqual(f.calls, []);
  }
});

test('failed checks and verification errors stop the sync before writing', async () => {
  for (const change of [
    (f) => {
      f.runs[1].conclusion = 'failure';
    },
    (f) => {
      f.push.conclusion = 'failure';
    },
    (f) => {
      f.io.api = async () => {
        throw new Error('API unavailable');
      };
    },
  ]) {
    const f = automaticSync();
    change(f);
    await assert.rejects(f.run(), /checks|main CI|API unavailable/);
    assert.deepEqual(f.calls, []);
  }
});

test('a moved tip, a new pending check or a blocked merge after approval leaves the PR open', async () => {
  for (const change of [
    (f) => {
      f.pull.base.sha = head;
    },
    (f) => {
      f.pull.head.sha = head;
    },
    (f) => {
      f.runs[1].status = 'queued';
    },
    (f) => {
      f.pull.mergeable_state = 'blocked';
    },
    (f) => {
      f.routes['git/commits/' + dev].tree = { sha: head };
    },
  ]) {
    const f = automaticSync();
    f.io.wait = async () => change(f);
    assert.match(await f.run(), /manually/);
    assert.equal(f.calls.length, 1);
    assert.equal(f.calls[0][0], 'actions');
  }
});

const workflow = readFileSync(new URL('../.github/workflows/submissions.yml', import.meta.url), 'utf8').replaceAll(
  '\r\n',
  '\n',
);
const titleJob = workflow.split('\n  title:')[1].split('\n  template:')[0];

test('the required title job reads bot verification code from the trusted base before running PR code', () => {
  assert.match(workflow, /permissions:\s+contents: read\s+jobs:/);
  assert.match(titleJob, /if: github.base_ref == 'main'\s+env:/);
  assert.ok(titleJob.includes('SOURCE_REPO: ${{ github.event.pull_request.head.repo.full_name }}'));
  assert.doesNotMatch(titleJob, /PR_AUTHOR/);
  const condition = "github.base_ref == 'dev' && github.head_ref == 'automation/ecu-release'";
  assert.equal(titleJob.split(condition).length, 3);
  const base = titleJob.indexOf('ref: ${{ github.event.pull_request.base.sha }}');
  const verify = titleJob.indexOf('run: node release/branches.mjs verify');
  assert.ok(base > 0 && base < verify && verify < titleJob.indexOf('pnpm install'));
});

test('the main branch gate accepts only local dev, including for bots', () => {
  const bash =
    process.platform === 'win32' ? path.resolve(path.dirname(findOnPath('git')), '../bin/bash.exe') : 'bash';
  const script = titleJob.match(/run: \|\n((?: {10}[^\n]*\n)+)/)[1];
  for (const [source, ref, author, expected] of [
    [REPO, 'dev', 'owner', 0],
    ['other/ecu', 'dev', 'owner', 1],
    [REPO, 'feature/example', 'owner', 1],
    [REPO, 'dev', bot.login, 0],
    [REPO, 'automation/ecu-release', bot.login, 1],
    [REPO, 'automation/ecu-release', 'owner', 1],
    ['other/ecu', 'automation/ecu-release', bot.login, 1],
  ]) {
    const run = spawnSync(bash, ['--noprofile', '--norc', '-ec', script], {
      env: {
        ...process.env,
        GITHUB_REPOSITORY: REPO,
        GITHUB_HEAD_REF: ref,
        SOURCE_REPO: source,
        PR_AUTHOR: author,
      },
      encoding: 'utf8',
    });
    assert.ifError(run.error);
    assert.equal(run.status, expected, run.stderr || source + ':' + ref);
    if (expected) assert.match(run.stdout, /Open contributor PRs against dev/);
  }
});

test('a hand-made dev to main PR is blocked while a release is prepared or proposed', () => {
  const git = (versions) => (cmd, ref) => {
    assert.equal(cmd, 'show');
    return JSON.stringify({ version: versions[ref.split(':')[0]] });
  };
  const same = git({ HEAD: '0.7.0', 'refs/remotes/origin/main': '0.7.0' });
  const plan = (result) => () => ({ review: [], next: null, ...result });
  assert.equal(pendingRelease('root', same, plan({})), null);
  assert.match(pendingRelease('root', same, plan({ next: '0.8.0' })), /proposes ECU 0\.8\.0[\s\S]*Prepare ECU release/);
  assert.match(pendingRelease('root', same, plan({ review: ['f'.repeat(40)] })), /classify/);
  const prepared = git({ HEAD: '0.8.0', 'refs/remotes/origin/main': '0.7.0' });
  assert.match(pendingRelease('root', prepared, () => assert.fail('no plan needed')), /prepared version/);
});

test('the title job runs the promotion guard from trusted main code, skipping release bots', () => {
  const guard = titleJob.indexOf('node release/branches.mjs guard');
  assert.ok(guard > 0, 'guard step');
  const step = titleJob.slice(titleJob.lastIndexOf('      - ', guard), guard);
  assert.match(step, /github\.base_ref == 'main' && !contains\(fromJSON\(/);
  assert.match(step, /mrbusysky-ecu-sync\[bot\]/);
  const block = titleJob.slice(titleJob.lastIndexOf('      - uses: actions/checkout', guard) - 400, guard);
  assert.match(block, /ref: \$\{\{ github\.event\.pull_request\.base\.sha \}\}\s+path: guard-trusted/);
  assert.match(block, /ref: \$\{\{ github\.event\.pull_request\.head\.sha \}\}\s+path: guard-source\s+fetch-depth: 0/);
  assert.ok(guard < titleJob.indexOf('pnpm install'));
});
