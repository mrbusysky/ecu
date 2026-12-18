import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { findOnPath } from '../scripts/lib/which.mjs';
import { fileURLToPath } from 'node:url';
import { problems, registryErrors, skillErrors, validateRepository } from '../quality/validate.mjs';
import { payload } from '../cli/files.mjs';
import { verifyDevChecks } from '../release/replan.mjs';
import { releaseManifest } from '../release/pack.mjs';
import { markdownInputs } from '../quality/markdown.mjs';
import { checkoutFiles } from '../scripts/lib/targets/checkout.mjs';
import { REPO } from '../cli/version.mjs';
import { reuseChecks, reuseMain } from '../quality/sync.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (name) => readFileSync(new URL('../' + name, import.meta.url), 'utf8');

test('text checks reject hidden controls and personal paths while allowing portable examples', () => {
  for (const input of [
    'a\u200bb',
    'a\u00adb',
    '/home/' + '作者/work',
    'a\ufeffb',
    'a\u202eb',
    'a\x00b',
    '/home/' + 'writer/project',
    '/Users/' + 'author/foo',
    'C:\\Users\\' + 'developer\\app',
  ]) {
    assert.ok(problems(input).length, JSON.stringify(input));
  }
  for (const input of [
    'C:\\Users\\<name>\\work',
    '/home/$USER/ecu',
    '~/.ecu',
    '日本語',
    '\\uFEFF',
    'line\r\nnext',
  ])
    assert.deepEqual(problems(input), []);
});

test('skill descriptions and generated names must match the inventory', () => {
  const skill = '---\nname: plan\ndescription: Plan a task\n---\nInstructions';
  assert.deepEqual(skillErrors('plan', skill, true), []);
  for (const bad of [
    skill.replace('name: plan', 'name: other'),
    skill.replace('Plan a task', ''),
    skill.replace('Instructions', ''),
    skill.replace('name: plan', ''),
  ])
    assert.ok(skillErrors('plan', bad, true).length);
});

test('command inventory rejects duplicate, missing and unexpected commands for each client', () => {
  assert.deepEqual(validateRepository(), []);
  const expected = ['one', 'two'];
  assert.deepEqual(registryErrors(expected, ['two', 'one']), []);
  for (const actual of [['one'], ['one', 'two', 'two'], ['one', 'two', 'three']])
    assert.ok(registryErrors(expected, actual).length);
});

test('quality gates cover discovery markdown', () => {
  const scripts = JSON.parse(read('package.json')).scripts;
  assert.match(scripts['lint:markdown'], /quality\/markdown\.mjs/);
  const inputs = markdownInputs();
  for (const { path } of checkoutFiles()) {
    if (!path.endsWith('.md')) continue;
    const folder = path.split('/')[0];
    assert.ok(inputs.includes(path) || inputs.includes(folder + '/**/*.md'), path);
  }
});

test('PowerShell lint reuses the Linux quality and Windows lifecycle jobs', () => {
  const quality = read('.github/workflows/quality.yml');
  const lifecycle = read('.github/workflows/package.yml').split('  lifecycle:')[1];
  assert.doesNotMatch(quality, /windows-powershell:|windows-latest/);
  assert.match(quality, /pnpm run lint\b/);
  assert.match(JSON.parse(read('package.json')).scripts.lint, /lint:powershell/);
  assert.match(lifecycle, /windows-latest/);
  assert.match(lifecycle, /if: runner.os == 'Windows' && !inputs.reuse\s+shell: powershell/);
  assert.match(lifecycle, /node quality\/setup\.mjs PSScriptAnalyzer/);
  assert.match(lifecycle, /\$env:Path = [^\n]+[\s\S]*quality\/native\.mjs powershell/);
  assert.doesNotMatch(lifecycle, /pnpm install|pnpm run tools:setup/);
});

function syncFixture() {
  const main = 'a'.repeat(40);
  const dev = 'b'.repeat(40);
  const merge = 'c'.repeat(40);
  const tree = { sha: 'd'.repeat(40) };
  const repo = { full_name: REPO };
  const pr = { head: { ref: 'main', repo, sha: main }, base: { ref: 'dev', repo, sha: dev } };
  const run = {
    head_sha: main,
    head_branch: 'main',
    event: 'push',
    path: '.github/workflows/ci.yml',
    conclusion: 'success',
    run_number: 1,
  };
  const candidate = { sha: merge, parents: [{ sha: dev }, { sha: main }], tree };
  const runs = [run];
  const routes = {
    ['git/commits/' + main]: { sha: main, tree },
    ['git/commits/' + merge]: candidate,
    ['actions/workflows/ci.yml/runs?event=push&branch=main&head_sha=' + main]: { workflow_runs: runs },
    'branches/main': { commit: { sha: main } },
    'branches/dev': { commit: { sha: dev } },
  };
  return { pr, candidate, runs, routes, check: () => reuseMain(pr, merge, async (route) => routes[route]) };
}

test('sync reuses only the tested main tree with the expected dev and main parents', async () => {
  assert.equal(await syncFixture().check(), true);
  for (const change of [
    { tree: { sha: 'e'.repeat(40) } },
    { tree: undefined },
    { parents: [] },
    { parents: syncFixture().candidate.parents.reverse() },
    { sha: 'f'.repeat(40) },
  ]) {
    const { candidate, check } = syncFixture();
    Object.assign(candidate, change);
    assert.equal(await check(), false);
  }
  for (const side of ['head', 'base']) {
    for (const change of [{ ref: 'feature' }, { repo: { full_name: 'other/ecu' } }, { sha: 'short' }]) {
      const { pr, check } = syncFixture();
      Object.assign(pr[side], change);
      assert.equal(await check(), false);
    }
  }
});

test('missing evidence, a newer unsuccessful run or a moved branch cannot authorize reuse', async () => {
  for (const change of [
    { conclusion: null },
    { conclusion: 'failure' },
    { head_sha: 'e'.repeat(40) },
    { event: 'pull_request' },
    { path: '.github/workflows/other.yml' },
  ]) {
    const { runs, check } = syncFixture();
    runs.push({ ...runs[0], run_number: 2, ...change });
    await assert.rejects(check(), /main CI/);
  }
  for (const branch of ['dev', 'main']) {
    const { routes, check } = syncFixture();
    routes['branches/' + branch].commit.sha = 'e'.repeat(40);
    await assert.rejects(check(), /Branches changed/);
  }
  const { runs, check } = syncFixture();
  runs.length = 0;
  await assert.rejects(check(), /main CI/);
});

function promotionFixture({ full = false, branch = 'dev' } = {}) {
  const repo = { full_name: REPO };
  const ref = (ref, id) => ({ ref, sha: id.repeat(40), repo });
  const main = ref('main', 'a'),
    dev = ref(branch, 'b'),
    feature = ref('feature/example', 'c');
  const tree = { sha: 'd'.repeat(40) };
  const routes = new Map();
  const api = async (route) => {
    assert.ok(routes.has(route), route);
    return routes.get(route);
  };
  const ci = read('.github/workflows/ci.yml');
  const matrix = (key) => ci.match(new RegExp(key + ': \\[([^\\]]+)\\]'))[1].split(', ');
  function merged(number, base, head, revision, preview, mode) {
    const pr = {
      number,
      base,
      head,
      merge_commit_sha: revision,
      created_at: '2026-01-01',
      merged_at: '2026-01-02',
    };
    const parents = [{ sha: base.sha }, { sha: head.sha }];
    const actual = { sha: revision, parents, tree };
    const tested = { sha: preview, parents, tree };
    const runs = ['ci', 'submissions'].map((name, i) => ({
      id: number * 10 + i,
      path: '.github/workflows/' + name + '.yml',
      event: 'pull_request',
      head_repository: repo,
      head_sha: head.sha,
      head_branch: head.ref,
      status: 'completed',
      conclusion: 'success',
      created_at: pr.created_at,
    }));
    const jobs = ['quality / quality', 'distribution / pack'].map((name) => ({
      name,
      conclusion: mode === 'Test' ? 'success' : 'skipped',
    }));
    for (const os of [...matrix('os'), 'macos-latest']) {
      const steps =
        os === 'macos-latest' && mode === 'Test'
          ? [
              'Node 22 suite at ' + preview,
              'Node 24 suite at ' + preview,
              'Exercise installed CLI with isolated client homes',
            ].map((name) => ({ name, conclusion: 'success' }))
          : [];
      jobs.push({ name: 'distribution / lifecycle (' + os + ')', conclusion: 'success', steps });
      for (const node of matrix('node'))
        jobs.push({
          name: 'Tests (' + os + ', Node ' + node + ')',
          conclusion: 'success',
          steps: [{ name: mode + ' refs/pull/' + number + '/merge at ' + preview, conclusion: 'success' }],
        });
    }
    routes.set('commits/' + revision + '/pulls?per_page=100', [pr]);
    routes.set('git/commits/' + revision, actual);
    routes.set('git/commits/' + preview, tested);
    routes.set('actions/runs?event=pull_request&head_sha=' + head.sha + '&per_page=100', {
      total_count: 2,
      workflow_runs: runs,
    });
    routes.set('actions/runs/' + runs[0].id + '/jobs?per_page=100', { total_count: jobs.length, jobs });
    return { pr, actual, tested, runs, jobs };
  }
  const prior = merged(64, ref('dev', '1'), feature, dev.sha, '2'.repeat(40), 'Test');
  const promotion = merged(65, main, dev, '3'.repeat(40), '4'.repeat(40), full ? 'Test' : 'Reuse');
  const comparison = { status: 'ahead', merge_base_commit: { sha: main.sha } };
  routes.set('compare/' + main.sha + '...' + dev.sha, comparison);
  routes.set('branches/dev', { commit: { sha: dev.sha } });
  const push = {
    repository: repo,
    ref: 'refs/heads/main',
    before: main.sha,
    after: promotion.actual.sha,
    forced: false,
  };
  const check = async (merged = false) => {
    routes.set('branches/main', { commit: { sha: merged ? push.after : main.sha } });
    return merged
      ? reuseChecks(push, push.after, api)
      : reuseChecks({ repository: repo, pull_request: promotion.pr }, promotion.tested.sha, api);
  };
  return { check, prior, promotion, comparison, push, routes };
}

test('release requests require the exact tested PR tree even after branch deletion', async () => {
  const { prior, routes } = promotionFixture();
  const check = () =>
    verifyDevChecks(
      prior.pr,
      async (route) => routes.get(route),
      () => 'd'.repeat(40),
    );
  await check();
  prior.pr.head.repo = { full_name: 'fork/ecu' };
  await assert.rejects(check(), /platform CI/);
  for (const run of prior.runs) run.head_repository = prior.pr.head.repo;
  await check();
  prior.tested.tree = { sha: 'e'.repeat(40) };
  await assert.rejects(check(), /tested merge/);
  prior.tested.tree = prior.actual.tree;
  prior.tested.parents = [];
  await assert.rejects(check(), /tested merge/);
  prior.jobs[2].conclusion = 'failure';
  await assert.rejects(check(), /platform CI/);
});

test('an unchanged promotion reuses full dev PR checks and revalidates them after merge', async () => {
  const f = promotionFixture();
  assert.equal(await f.check(), true);
  assert.equal(await f.check(true), true);
  f.prior.runs[0].status = 'in_progress';
  assert.equal(await f.check(true), false);
});

function devPushFixture() {
  const f = promotionFixture();
  const push = {
    repository: { full_name: REPO },
    ref: 'refs/heads/dev',
    before: f.prior.pr.base.sha,
    after: f.prior.actual.sha,
    forced: false,
  };
  const api = async (route) => {
    assert.ok(f.routes.has(route), route);
    return f.routes.get(route);
  };
  return { ...f, push, check: () => reuseChecks(push, f.prior.actual.sha, api) };
}

test('a dev push reuses PR checks only for the exact fully tested merge', async () => {
  assert.equal(await devPushFixture().check(), true);
  for (const change of [
    // Dev moved after the PR checks ran, so GitHub tested a different first parent.
    (f) => {
      f.prior.tested.parents = [{ sha: '9'.repeat(40) }, f.prior.tested.parents[1]];
    },
    // A squash or rebase merge leaves no tested merge to compare.
    (f) => {
      f.prior.actual.parents = [f.prior.actual.parents[0]];
    },
    (f) => {
      f.prior.actual.tree = { sha: 'e'.repeat(40) };
    },
    (f) => {
      f.push.before = '9'.repeat(40);
    },
    (f) => {
      f.push.forced = true;
    },
    (f) => {
      f.push.after = '9'.repeat(40);
    },
    (f) => {
      f.prior.runs[0].status = 'in_progress';
    },
    (f) => {
      f.prior.pr.head.repo = { full_name: 'fork/ecu' };
    },
  ]) {
    const f = devPushFixture();
    change(f);
    assert.equal(await f.check(), false);
  }
});

test('a dev push never treats a lightweight PR run as evidence', async () => {
  const f = devPushFixture();
  for (const job of f.prior.jobs) {
    if (job.name.startsWith('Tests ')) job.steps[0].name = job.steps[0].name.replace(/^Test /, 'Reuse ');
    if (['quality / quality', 'distribution / pack'].includes(job.name)) job.conclusion = 'skipped';
  }
  assert.equal(await f.check(), false);
});

test('dev pushes run the full checks unless main code verifies an exact tested merge', () => {
  const ci = read('.github/workflows/ci.yml');
  const job = (name) => ci.split('\n  ' + name + ':')[1].split(/\n {2}\w/)[0];
  const sync = job('sync');
  assert.match(
    sync,
    /github\.event_name == 'push' && \(github\.ref == 'refs\/heads\/main' \|\| github\.ref == 'refs\/heads\/dev'\)/,
  );
  assert.ok(sync.includes("ref: ${{ github.ref == 'refs/heads/dev' && 'main' ||"));
  for (const name of ['quality', 'distribution', 'test', 'macos-result'])
    assert.ok(job(name).includes("github.ref == 'refs/heads/dev'"), name);
  assert.ok(
    job('distribution').includes(
      "reuse: ${{ github.ref != 'refs/heads/main' && needs.sync.outputs.reuse == 'true' }}",
    ),
  );
  assert.doesNotMatch(job('release-plan'), /needs:/);
});

test('macOS result jobs alone cannot prove a full merge was tested', async () => {
  for (const corrupt of [
    (job) => {
      job.steps = [];
    },
    (job) => {
      job.steps[0].conclusion = 'skipped';
    },
    (job) => {
      job.steps[1].name = 'Node 24 suite at ' + '7'.repeat(40);
    },
    (job) => {
      job.steps[2].conclusion = 'failure';
    },
    (job) => {
      job.steps.push(job.steps[0]);
    },
  ]) {
    const f = promotionFixture();
    corrupt(f.prior.jobs.find((j) => j.name === 'distribution / lifecycle (macos-latest)'));
    assert.equal(await f.check(), false);
    assert.equal(await f.check(true), false);
  }
});

test('macOS checks accept only their own suite output for the current revision', () => {
  const ci = read('.github/workflows/ci.yml');
  const reporter = ci.split('\n  macos-result:')[1].split('\n  release-plan:')[0];
  assert.match(reporter, /needs: \[sync, distribution\]/);
  assert.match(reporter, /!cancelled\(\) && \(github.event_name == 'pull_request'/);
  assert.ok(reporter.includes('name: Tests (macos-latest, Node ${{ matrix.node }})'));
  assert.match(reporter, /node: \[22, 24\]/);
  assert.ok(reporter.includes("needs.distribution.outputs[format('node{0}', matrix.node)]"));
  assert.match(reporter, /runs-on: ubuntu-slim/);
  assert.doesNotMatch(reporter, /continue-on-error|checks: write/);
  const gate = reporter.split('      - name: Test ')[1];
  assert.ok(gate.includes("if: needs.sync.outputs.reuse != 'true'"));
  const script = gate.match(/run: (.*)/)[1];
  const bash =
    process.platform === 'win32' ? path.resolve(path.dirname(findOnPath('git')), '../bin/bash.exe') : 'bash';
  const sha = 'a'.repeat(40);
  for (const value of [sha, '', 'b'.repeat(40), 'success']) {
    const result = spawnSync(bash, ['--noprofile', '--norc', '-ec', script], {
      env: { ...process.env, TESTED_SHA: value, GITHUB_SHA: sha },
    });
    assert.ifError(result.error);
    assert.equal(result.status, value === sha ? 0 : 1);
  }
});

function repairFixture() {
  const { prior, promotion, routes } = promotionFixture();
  const { base: main, head: dev } = promotion.pr;
  const pr = { base: dev, head: main };
  const revision = '5'.repeat(40);
  const merge = { sha: revision, parents: [{ sha: dev.sha }, { sha: main.sha }], tree: prior.actual.tree };
  const run = {
    head_sha: main.sha,
    head_branch: 'main',
    event: 'push',
    path: '.github/workflows/ci.yml',
    conclusion: 'success',
  };
  routes.set('branches/main', { commit: { sha: main.sha } });
  routes.set('git/commits/' + main.sha, { sha: main.sha, tree: { sha: '6'.repeat(40) } });
  routes.set('git/commits/' + revision, merge);
  routes.set('actions/workflows/ci.yml/runs?event=push&branch=main&head_sha=' + main.sha, {
    workflow_runs: [run],
  });
  const api = async (route) => {
    assert.ok(routes.has(route), route);
    return routes.get(route);
  };
  const check = () => reuseChecks({ repository: main.repo, pull_request: pr }, revision, api);
  const approve = () => reuseMain(pr, revision, api, { identicalBranches: true });
  return { prior, merge, routes, run, check, approve };
}

test('a return sync can reuse the exact fully tested dev tree without qualifying for automatic review', async () => {
  const f = repairFixture();
  assert.equal(await f.check(), true);
  assert.equal(await f.approve(), false);
  for (const change of [
    (x) => (x.merge.tree = { sha: '7'.repeat(40) }),
    (x) => x.merge.parents.reverse(),
    (x) => (x.prior.tested.tree = { sha: '8'.repeat(40) }),
    (x) => (x.prior.runs[0].conclusion = 'cancelled'),
    (x) => (x.prior.jobs[0].conclusion = 'skipped'),
    (x) => (x.prior.pr.head.ref = 'main'),
    (x) => (x.prior.pr.head.repo = { full_name: 'other/ecu' }),
  ]) {
    const fixture = repairFixture();
    change(fixture);
    assert.equal(await fixture.check(), false);
  }
  f.run.conclusion = 'failure';
  await assert.rejects(f.check(), /main CI/);
  for (const branch of ['dev', 'main']) {
    const stale = repairFixture();
    stale.routes.get('branches/' + branch).commit.sha = '9'.repeat(40);
    await assert.rejects(stale.check(), /Branches changed/);
  }
});

test('only CI on the same PR can cancel an older run and marking ready does not repeat feedback', () => {
  const ci = read('.github/workflows/ci.yml');
  const feedback = read('.github/workflows/submissions.yml');
  const release = read('.github/workflows/release.yml');
  assert.ok(
    ci.includes(
      "group: ecu-ci-${{ github.event_name == 'pull_request' && format('pr-{0}', github.event.pull_request.number) || github.run_id }}",
    ),
  );
  assert.ok(ci.includes("cancel-in-progress: ${{ github.event_name == 'pull_request' }}"));
  for (const workflow of [ci, read('.github/workflows/replan.yml')])
    assert.match(workflow, /group: ecu-release-draft\s+cancel-in-progress: false/);
  assert.match(feedback, /pull_request:\s+types: \[opened, edited, reopened, synchronize\]/);
  assert.doesNotMatch(feedback, /ready_for_review|cancel-in-progress/);
  const groups = release.split('\nconcurrency:')[1].split('\njobs:')[0];
  assert.ok(groups.includes("github.event.workflow_run.event == 'push'"));
  assert.ok(groups.includes("github.event.workflow_run.conclusion == 'success'"));
  assert.ok(groups.includes("format('ecu-skip-{0}', github.run_id)"));
  assert.match(groups, /cancel-in-progress: false/);
  for (const workflow of [ci, feedback, release]) assert.match(workflow, /^run-name:/m);
  for (const field of ['event', 'run_number', 'run_attempt', 'conclusion']) {
    assert.ok(release.split('\non:')[0].includes('github.event.workflow_run.' + field));
  }
});

test('missing, stale, mixed or incomplete checks select full CI on the promotion and main push', async () => {
  for (const change of [
    (f) => {
      f.prior.runs[1].conclusion = 'failure';
    },
    (f) => {
      f.prior.runs[0].head_repository = { full_name: 'other/ecu' };
    },
    (f) => {
      f.prior.runs[0].event = 'push';
    },
    (f) => {
      f.prior.runs[0].head_sha = '0'.repeat(40);
    },
    (f) => {
      f.prior.runs[0].created_at = '2025-01-01';
    },
    (f) => {
      f.prior.runs.push({ ...f.prior.runs[0], conclusion: 'cancelled' });
    },
    (f) => {
      f.prior.jobs.pop();
    },
    (f) => {
      f.prior.jobs[0].conclusion = 'skipped';
    },
    (f) => {
      f.prior.jobs.at(-1).steps[0].name = 'Run the tests';
    },
    (f) => {
      f.prior.jobs.at(-1).steps[0].conclusion = 'skipped';
    },
    (f) => {
      f.prior.tested.tree = { sha: '5'.repeat(40) };
    },
    (f) => {
      f.prior.tested.parents = [];
    },
    (f) => {
      f.promotion.tested.tree = { sha: '6'.repeat(40) };
    },
    (f) => {
      f.promotion.tested.parents = [];
    },
    (f) => {
      f.comparison.status = 'diverged';
    },
    (f) => {
      f.comparison.merge_base_commit.sha = '7'.repeat(40);
    },
    (f) => {
      f.promotion.pr.head.repo = { full_name: 'other/ecu' };
    },
  ]) {
    const f = promotionFixture();
    change(f);
    assert.equal(await f.check(), false, String(change));
    assert.equal(await f.check(true), false, String(change));
  }
});

test('only exact main merges reuse successful PR tests, including a fully tested release promotion', async () => {
  const f = promotionFixture({ full: true, branch: 'automation/ecu-release' });
  assert.equal(await f.check(), false);
  assert.equal(await f.check(true), false);
  assert.equal(await promotionFixture({ full: true }).check(true), true);
  assert.equal(await promotionFixture({ branch: 'automation/ecu-release' }).check(true), false);
  assert.equal(await promotionFixture({ full: true, branch: 'other' }).check(true), false);
  for (const change of [
    (f) => {
      f.push.forced = true;
    },
    (f) => {
      f.push.before = '8'.repeat(40);
    },
    (f) => {
      f.promotion.actual.tree = { sha: '9'.repeat(40) };
    },
    (f) => {
      f.promotion.actual.parents = [];
    },
    (f) => {
      f.promotion.runs[0].conclusion = 'failure';
    },
  ]) {
    const fresh = promotionFixture({ full: true });
    change(fresh);
    assert.equal(await fresh.check(true), false);
  }
  const moved = promotionFixture();
  moved.routes.get('branches/dev').commit.sha = '7'.repeat(40);
  await assert.rejects(moved.check(), /Branches changed/);
  await assert.rejects(moved.check(true), /Branches changed/);
});

test('release workflows default to full validation and verified syncs skip every expensive matrix step', () => {
  const workflow = (name) => read('.github/workflows/' + name + '.yml');
  assert.doesNotMatch(workflow('release'), /\breuse:/);
  for (const name of ['quality', 'package']) {
    assert.match(workflow(name), /reuse:\s+type: boolean\s+default: false/);
    assert.match(workflow(name), /(?:quality|pack):\s+if: "!inputs.reuse"/);
  }
  const tests = workflow('ci').split('\n  test:')[1].split('\n  macos-result:')[0];
  const lifecycle = workflow('package').split('\n  lifecycle:')[1];
  for (const [job, guard] of [
    [tests, "needs.sync.outputs.reuse != 'true'"],
    [lifecycle, '!inputs.reuse'],
  ]) {
    assert.match(job, /'ubuntu-slim' \|\| matrix.os/);
    const steps = job.split(/\n {6}- /).slice(1);
    assert.match(steps.shift(), /^name: Reuse /);
    assert.ok(steps.length > 0);
    for (const step of steps) assert.ok(step.includes(guard), step);
  }
  for (const action of ['Test', 'Reuse'])
    assert.ok(tests.includes('name: ' + action + ' ${{ github.ref }} at ${{ github.sha }}'));
  assert.ok(tests.includes('test "$(git rev-parse HEAD)" = "$GITHUB_SHA"'));
  // Git Bash changes the Windows Git executable path used by the branch gate tests.
  const suite = tests.split('      - name: Test ${{ github.ref }}')[1].split('      - name:')[0];
  assert.match(suite, /run: node --test/);
  assert.doesNotMatch(suite, /shell:/);
});

test('development tools are excluded from the public installer', () => {
  const pkg = releaseManifest(root);
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
  assert.equal(pkg.packageManager, undefined);
  assert.equal(pkg.scripts, undefined);
  assert.equal(pkg.bin.ecu, 'cli/ecu.mjs');
  const files = payload(root, true);
  for (const f of ['install.ps1', 'install.sh']) assert.ok(files.includes(f));
  assert.ok(
    !files.some((f) =>
      /^(quality\/|package-lock|pnpm-|tsconfig|node_modules\/|\.tools\/|\.github\/|tests\/)/.test(f),
    ),
  );
});

test('release and CI reuse the same quality checks and archive validation', () => {
  const workflow = (name) => read('.github/workflows/' + name + '.yml');
  for (const name of ['release', 'ci'])
    assert.match(workflow(name), /uses: \.\/\.github\/workflows\/quality\.yml/);
  const manifest = JSON.parse(read('package.json'));
  const ci = workflow('quality')
    .split(/\r?\n/)
    .map((line) => line.trim());
  const local = manifest.scripts.verify.split(' && ');
  for (const task of ['type-check', 'lint', 'format:check', 'validate:repo', 'coverage']) {
    assert.ok(ci.includes('- run: pnpm run ' + task), task);
    assert.ok(local.includes('pnpm run ' + task), task);
  }
  // Coverage runs the focused tests already. Keep them available through standalone validate.
  assert.ok(!ci.includes('- run: pnpm run validate'));
  assert.ok(!local.includes('pnpm run validate'));
  assert.match(manifest.scripts.validate, /pnpm run validate:repo && node --test/);
  assert.doesNotMatch(manifest.scripts['validate:repo'], /--test/);
  assert.ok(manifest.scripts.coverage.includes('tests/**/*.test.mjs'));
  for (const runner of ['npx --yes --offline', 'pnpm dlx']) assert.ok(workflow('package').includes(runner));
  assert.ok(workflow('release').includes('needs: quality'));
  assert.ok(workflow('submissions').includes('pnpm run lint:title'));
  assert.match(workflow('submissions'), /pull_request/);
  for (const name of ['quality', 'submissions', 'package']) {
    assert.match(workflow(name), /pnpm\/action-setup@[a-f0-9]{40}/);
    assert.doesNotMatch(workflow(name), /--package pnpm@/);
  }
  for (const name of ['quality', 'submissions'])
    assert.match(workflow(name), /pnpm install --frozen-lockfile --ignore-scripts/);
  assert.equal(manifest.private, true);
  assert.match(manifest.packageManager, /^pnpm@\d+\.\d+\.\d+$/);
});
