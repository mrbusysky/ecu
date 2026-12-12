import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { findOnPath } from '../scripts/lib/which.mjs';
import { REPO } from '../cli/version.mjs';
import { syncDev, verifyPromotion } from '../release/branches.mjs';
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
  base: { repo, ref: 'main', sha: main },
  head: { repo, ref: 'automation/ecu-release', sha: head },
  user: bot,
  title,
  body,
};
const commit = {
  sha: head,
  author: bot,
  parents: [{ sha: dev }],
  commit: { message: title, verification: { verified: true } },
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
      /Branches changed/,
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

const workflow = readFileSync(new URL('../.github/workflows/submissions.yml', import.meta.url), 'utf8').replaceAll(
  '\r\n',
  '\n',
);
const titleJob = workflow.split('\n  title:')[1].split('\n  template:')[0];

test('the required title job reads bot verification code from the trusted base before running PR code', () => {
  assert.match(workflow, /permissions:\s+contents: read\s+jobs:/);
  assert.match(titleJob, /if: github.base_ref == 'main'\s+env:/);
  assert.ok(titleJob.includes('SOURCE_REPO: ${{ github.event.pull_request.head.repo.full_name }}'));
  assert.ok(titleJob.includes('PR_AUTHOR: ${{ github.event.pull_request.user.login }}'));
  const condition = "if: github.base_ref == 'main' && github.head_ref == 'automation/ecu-release'";
  assert.equal(titleJob.split(condition).length, 3);
  const base = titleJob.indexOf('ref: ${{ github.event.pull_request.base.sha }}');
  const verify = titleJob.indexOf('run: node release/branches.mjs verify');
  assert.ok(base > 0 && base < verify && verify < titleJob.indexOf('pnpm install'));
});

test('the main branch gate accepts only local dev and the local bot promotion', () => {
  const bash =
    process.platform === 'win32' ? path.resolve(path.dirname(findOnPath('git')), '../bin/bash.exe') : 'bash';
  const script = titleJob.match(/run: \|\n((?: {10}[^\n]*\n)+)/)[1];
  for (const [source, ref, author, expected] of [
    [REPO, 'dev', 'owner', 0],
    ['other/ecu', 'dev', 'owner', 1],
    [REPO, 'feature/example', 'owner', 1],
    [REPO, 'automation/ecu-release', bot.login, 0],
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
