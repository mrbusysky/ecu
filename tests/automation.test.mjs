import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { digest } from '../cli/files.mjs';
import { reportCI } from '../release/plan.mjs';
import { REPO } from '../cli/version.mjs';
import * as releases from '../release/github.mjs';
const automation = () => import('../release/automatic.mjs');
const sha = 'a'.repeat(40),
  parent = 'b'.repeat(40),
  base = 'c'.repeat(40);
const v = '0.3.0',
  tag = 'v' + v,
  file = 'ecu-' + v + '.tgz';
const paths = [
  'CHANGELOG.md',
  'README.md',
  'package.json',
  '.claude-plugin/plugin.json',
  '.antigravity-plugin/plugin.json',
  '.codex-plugin/plugin.json',
  '.agents/plugins/marketplace.json',
  'docs/releases/' + v + '.md',
];
const run = {
  id: 123,
  head_sha: sha,
  event: 'push',
  head_branch: 'main',
  head_repository: { full_name: REPO },
  path: '.github/workflows/ci.yml',
  conclusion: 'success',
  status: 'completed',
};
const env = {
  GITHUB_ACTIONS: 'true',
  GITHUB_EVENT_NAME: 'workflow_run',
  GITHUB_REPOSITORY: REPO,
  GITHUB_SHA: sha,
  GITHUB_REF: 'refs/heads/main',
  ECU_AUTO_RELEASE_ENABLED: 'true',
};
const source = 'd'.repeat(40),
  promotion = 'e'.repeat(40),
  metadata = 'f'.repeat(40);
const pr = {
  merged_at: '2026-12-11',
  merge_commit_sha: sha,
  base: { repo: { full_name: REPO }, ref: 'main', sha: parent },
  head: { sha: promotion, repo: { full_name: REPO }, ref: 'dev' },
  user: { login: 'github-actions[bot]' },
  title: 'chore: release ECU ' + v,
  body: 'Prepare ECU ' + v + ' from dev ' + promotion + ' onto main ' + parent + '.',
};
const preparation = {
  ...pr,
  merge_commit_sha: promotion,
  base: { ...pr.base, ref: 'dev', sha: source },
  head: { ...pr.head, ref: 'automation/ecu-release', sha: metadata },
  body: pr.body.replace(promotion, source),
};
function dir(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ecu automation '));
  t.after(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 }));
  return root;
}
function fixture(t) {
  const root = dir(t);
  fs.mkdirSync(path.join(root, 'docs/releases'), { recursive: true });
  fs.mkdirSync(path.join(root, 'dist'));
  fs.writeFileSync(path.join(root, paths.at(-1)), '# ECU ' + v + '\n\n- Reviewed change\n');
  const bytes = Buffer.from('tested archive'),
    hash = digest(bytes);
  fs.writeFileSync(path.join(root, 'dist', file), bytes);
  fs.writeFileSync(path.join(root, 'dist/SHA256SUMS'), hash + '  ' + file + '\n');
  const git = (...args) => {
    if (args.includes('HEAD^1')) return parent;
    if (args.includes('HEAD^2')) return promotion;
    if (args[0] === 'rev-list') return [sha, parent, promotion].join(' ');
    if (args.includes('HEAD^{tree}') || args.includes('HEAD^2^{tree}')) return 'tree';
    if (args[0] === 'merge-base' && args[1] === parent) return parent;
    if (args.includes('--is-shallow-repository')) return 'false';
    if (args.includes('HEAD')) return sha;
    if (args[0] === 'diff') return paths.join('\n');
    if (args[0] === 'show') return JSON.stringify({ version: '0.2.0-beta.3' });
    if (args[0] === 'tag') return '';
    if (args[0] === 'merge-base' || args.includes('--diff-filter=A')) return base;
    if (args.includes('--first-parent') && args.includes(base + '..' + source))
      return parent + '\0' + base + '\0feat: release planning\n\0';
    assert.fail(args.join(' '));
  };
  const api = async (route) => {
    if (route === 'actions/runs/123/artifacts?per_page=100')
      return {
        total_count: 1,
        artifacts: [{ name: 'ecu-package-' + hash, workflow_run: { id: 123, head_sha: sha }, expired: false }],
      };
    if (route === 'commits/' + metadata)
      return {
        sha: metadata,
        author: pr.user,
        parents: [{ sha: source }],
        commit: { verification: { verified: true }, message: pr.title, tree: { sha: base } },
        files: paths.map((filename) => ({ filename, status: 'modified' })),
      };
    if (route === 'pulls?state=closed&base=dev&head=mrbusysky:automation/ecu-release&per_page=100')
      return [preparation];
    if (route === 'git/commits/' + promotion)
      return {
        sha: promotion,
        parents: [{ sha: source }, { sha: metadata }],
        tree: { sha: base },
      };
    if (route === 'branches/dev') return { commit: { sha: promotion } };
    if (route === 'branches/main') return { commit: { sha } };
    if (route === 'commits/' + sha + '/pulls') return [pr];
    if (route.startsWith('actions/workflows/ci.yml/runs?')) return { workflow_runs: [run] };
    if (route === 'git/ref/tags/' + tag) return null;
    assert.fail(route);
  };
  return { root, hash, git, api, env, run, v };
}
test('a merged bot release for verified main can proceed and ordinary changes do nothing', async (t) => {
  const { inspect } = await automation();
  const f = fixture(t);
  assert.equal(await inspect(f), tag);
  for (const other of [
    [],
    [{ ...pr, user: { login: 'owner' }, title: 'ci: maintenance', body: 'Maintenance only' }],
  ])
    assert.equal(await inspect({ ...f, api: async (r) => (r.endsWith('/pulls') ? other : f.api(r)) }), null);
});
test('require fresh successful upstream CI, explicit opt-in and a same-repository push', async (t) => {
  const { inspect } = await automation();
  const f = fixture(t);
  for (const changes of [
    { head_branch: 'dev' },
    { head_sha: parent },
    { event: 'pull_request' },
    { conclusion: 'failure' },
    { status: 'queued' },
    { head_repository: { full_name: 'fork/ecu' } },
    { path: 'other.yml' },
  ])
    await assert.rejects(inspect({ ...f, run: { ...run, ...changes } }), /CI/);
  for (const changes of [
    { ECU_AUTO_RELEASE_ENABLED: '' },
    { GITHUB_ACTIONS: 'false' },
    { GITHUB_EVENT_NAME: 'workflow_dispatch' },
    { GITHUB_REPOSITORY: 'fork/ecu' },
    { GITHUB_REF: 'refs/heads/dev' },
  ])
    await assert.rejects(inspect({ ...f, env: { ...env, ...changes } }), /CI/);
  await assert.rejects(
    inspect({ ...f, api: async (r) => (r === 'branches/main' ? { commit: { sha: parent } } : f.api(r)) }),
    /main/,
  );
});
test('reject forged, stale or ambiguous release pull requests and unexpected files', async (t) => {
  const { inspect } = await automation();
  const f = fixture(t);
  for (const change of [
    { head: { ...pr.head, ref: 'automation/ecu-release' } },
    { base: { ...pr.base, sha: source } },
    { merged_at: null },
    { merge_commit_sha: base },
    { title: 'wrong' },
    { user: { login: 'another' } },
    { body: 'stale' },
    { head: { ...pr.head, repo: { full_name: 'fork/ecu' } } },
    { base: { ...pr.base, ref: 'dev' } },
  ])
    await assert.rejects(
      inspect({ ...f, api: async (r) => (r.endsWith('/pulls') ? [{ ...pr, ...change }] : f.api(r)) }),
      /release PR|release bot/,
    );
  await assert.rejects(
    inspect({ ...f, api: async (r) => (r.endsWith('/pulls') ? [pr, pr] : f.api(r)) }),
    /release PR|release bot/,
  );
  for (const files of [
    paths.slice(1),
    paths.filter((file) => file !== '.antigravity-plugin/plugin.json'),
    [...paths, 'docs/installation.md'],
    [...paths, '.antigravity-plugin/hooks.json'],
    [...paths, 'cli/ecu.mjs'],
  ])
    await assert.rejects(
      inspect({ ...f, git: (...args) => (args[0] === 'diff' ? files.join('\n') : f.git(...args)) }),
      /paths/,
    );
  await assert.rejects(
    inspect({ ...f, git: (...args) => (args.includes('-z') ? '' : f.git(...args)) }),
    /recommendation/,
  );
  fs.writeFileSync(path.join(f.root, paths.at(-1)), 'incomplete notes');
  await assert.rejects(inspect(f), /notes/);
});
test('only a single live artifact from the tested main run is eligible', async (t) => {
  const { testedArchive } = await automation();
  const f = fixture(t);
  const good = (await f.api('actions/runs/123/artifacts?per_page=100')).artifacts[0];
  assert.equal(await testedArchive(run, f.api), f.hash);
  for (const artifacts of [
    [],
    [good, good],
    [{ ...good, expired: true }],
    [{ ...good, name: 'ecu-package-bad' }],
    [{ ...good, workflow_run: { id: 123, head_sha: base } }],
    [{ ...good, workflow_run: { id: 124, head_sha: sha } }],
  ]) {
    await assert.rejects(
      testedArchive(run, async () => ({ artifacts, total_count: artifacts.length })),
      /archive/,
    );
  }
  await assert.rejects(testedArchive({ ...run, id: null }, f.api), /run ID/);
});

test('promotion must preserve the reviewed tree, dev revision and main ancestry', async (t) => {
  const { inspect } = await automation();
  const f = fixture(t);
  const withDev = (tip) => ({
    ...f,
    api: async (r) => (r === 'branches/dev' ? { commit: { sha: tip } } : f.api(r)),
  });
  assert.equal(await inspect(withDev(sha)), tag);
  await assert.rejects(
    inspect({
      ...f,
      api: async (r) =>
        r === 'commits/' + metadata
          ? { ...(await f.api(r)), commit: { ...(await f.api(r)).commit, verification: { verified: false } } }
          : f.api(r),
    }),
    /verified release/,
  );
  await assert.rejects(inspect(withDev(base)), /Stale/);
  for (const [arg, value] of [
    ['HEAD^2', base],
    ['HEAD^{tree}', 'altered'],
    ['--parents', promotion + ' ' + source + ' ' + base],
    ['merge-base', base],
  ]) {
    await assert.rejects(
      inspect({ ...f, git: (...args) => (args.includes(arg) ? value : f.git(...args)) }),
      /promotion/,
    );
  }
  const diff = (...args) => {
    if (args[0] === 'diff') assert.deepEqual(args.slice(-3), [source, sha, '--']);
    return f.git(...args);
  };
  assert.equal(await inspect({ ...f, git: diff }), tag);
});

test('only a missing tag permits creation and only a matching verified tag permits resume', async (t) => {
  const { guard } = await automation();
  const f = fixture(t);
  const input = { ...f, env: { ...env, RELEASE_TAG: tag, ARCHIVE_SHA: f.hash } };
  assert.equal(await guard(input), 'create');
  const api = async (route) => {
    if (route === 'git/ref/tags/' + tag) return { object: { type: 'tag', sha: base } };
    if (route === 'git/tags/' + base)
      return { tag, verification: { verified: true }, object: { type: 'commit', sha } };
    if (route.startsWith('actions/workflows/ci.yml/runs?')) return { workflow_runs: [run] };
    return f.api(route);
  };
  assert.equal(await guard({ ...input, api }), 'resume');
  for (const [key, result] of [
    ['git/ref/', { object: { type: 'commit', sha } }],
    ['git/tags/', { tag, verification: { verified: false }, object: { type: 'commit', sha } }],
    ['git/tags/', { tag, verification: { verified: true }, object: { type: 'commit', sha: base } }],
  ])
    await assert.rejects(
      guard({ ...input, api: async (r) => (r.startsWith(key) ? result : api(r)) }),
      /signed|verified/,
    );
  await assert.rejects(guard({ ...input, env: { ...input.env, RELEASE_TAG: 'v1.0.0' } }), /tag/);
  await assert.rejects(guard({ ...input, api: async (r) => (r.endsWith('/pulls') ? [] : api(r)) }), /tag/);
  await assert.rejects(guard({ ...input, env: { ...input.env, ARCHIVE_SHA: 'x' } }), /archive/);
  fs.writeFileSync(path.join(f.root, 'dist/SHA256SUMS'), 'bad');
  await assert.rejects(guard(input), /archive/);
});
test('a later failed or pending run stops a new tag even after a successful event', async (t) => {
  const { guard } = await automation();
  const f = fixture(t);
  for (const conclusion of ['failure', null]) {
    const api = async (route) =>
      route.startsWith('actions/workflows/ci.yml/runs?')
        ? {
            workflow_runs: [
              { ...run, run_number: 1 },
              { ...run, run_number: 2, conclusion },
            ],
          }
        : f.api(route);
    await assert.rejects(guard({ ...f, api, env: { ...env, RELEASE_TAG: tag, ARCHIVE_SHA: f.hash } }), /CI/);
  }
});
test('automation outputs a validated tag or an explicit skip and never writes a release', async (t) => {
  const { runAutomation } = await automation();
  const f = fixture(t);
  const output = path.join(f.root, 'output'),
    summary = path.join(f.root, 'summary');
  const input = {
    ...f,
    env: { ...env, GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: summary, RELEASE_TAG: tag, ARCHIVE_SHA: f.hash },
  };
  await runAutomation('detect', input);
  await runAutomation('guard', input);
  await runAutomation('detect', {
    ...input,
    api: async (route) => (route.endsWith('/pulls') ? [] : f.api(route)),
  });
  assert.equal(fs.readFileSync(output, 'utf8'), 'sha=' + f.hash + '\ntag=' + tag + '\nstate=create\ntag=\n');
  assert.match(fs.readFileSync(summary, 'utf8'), /No merged ECU release PR/);
  await assert.rejects(runAutomation('publish', input), /detect or guard/);
});
test('CI reports preview, manual review and no change without granting write access', (t) => {
  const root = dir(t),
    summary = path.join(root, 'summary');
  const settings = { GITHUB_SHA: sha, GITHUB_OUTPUT: path.join(root, 'output'), GITHUB_STEP_SUMMARY: summary };
  const report = {
    head: sha,
    base,
    source: 'notes',
    review: [],
    qualifying: [parent],
    next: v,
    current: '0.2.0-beta.3',
    ready: true,
  };
  for (const [data, vars, re] of [
    [report, {}, /Preview only/],
    [{ ...report, bump: 'override' }, {}, /Release-As/],
    [{ ...report, review: [sha], ready: false }, {}, /Manual review/],
    [report, { ECU_RELEASE_PR_ENABLED: 'true', ECU_MANUAL_RELEASE_PR_ENABLED: 'true' }, /Prepare ECU release/],
    [{ ...report, next: null, ready: false }, {}, /No version change/],
  ]) {
    fs.writeFileSync(summary, '');
    reportCI(data, { ...settings, ...vars });
    const text = fs.readFileSync(summary, 'utf8');
    assert.match(text, re);
    assert.ok(text.includes(sha));
    assert.doesNotMatch(text, /ECU_RELEASE_PR_ENABLED|release-draft/);
    assert.equal(fs.existsSync(settings.GITHUB_OUTPUT), false);
  }
});
test('GitHub-only health checks validate the checksum manifest against the asset digest', async () => {
  const bytes = Buffer.from('archive'),
    hash = digest(bytes);
  const name = 'ecu-1.2.3.tgz';
  const sums = Buffer.from(hash + '  ' + name + '\n');
  const release = {
    tag_name: 'v1.2.3',
    draft: false,
    prerelease: false,
    assets: [
      { name, digest: 'sha256:' + hash },
      { name: 'SHA256SUMS', digest: 'sha256:' + digest(sums) },
    ],
  };
  assert.equal(releases.githubHealth(release, sums), '1.2.3');
  assert.throws(() => releases.githubHealth(release, Buffer.from('bad')), /digest/);
  release.assets[0].digest = 'sha256:' + digest(Buffer.from('other'));
  assert.throws(() => releases.githubHealth(release, sums), /digest/);
});
test('workflow limits automated release writes to checked pushes and keeps npm separately gated', () => {
  const read = (name) =>
    fs.readFileSync(new URL('../.github/workflows/' + name + '.yml', import.meta.url), 'utf8');
  const release = read('release');
  assert.match(release, /workflow_dispatch:/);
  assert.ok(release.includes('file="dist/ecu-$version.tgz"'));
  assert.match(release, /workflow_run:/);
  assert.match(release, /github.event.workflow_run.event == 'push'/);
  assert.match(release, /github.event.workflow_run.head_sha == github.sha/);
  assert.match(release, /vars.ECU_AUTO_RELEASE_ENABLED == 'true'/);
  assert.match(release, /vars.ECU_AUTO_NPM_ENABLED == 'true'/);
  assert.match(release, /vars.ECU_PUBLISH_ENABLED == 'true'/);
  const section = release.split('  automatic:')[1].split('\n  publish:')[0];
  assert.match(section, /environment: release-github/);
  assert.ok(section.includes('git tag -s "$RELEASE_TAG" "$GITHUB_SHA" -m "$RELEASE_TAG"'));
  assert.match(section, /needs.candidate.outputs.sha/);
  assert.match(section, /run-id: \$\{\{ github.event.workflow_run.id/);
  assert.match(release, /needs: \[candidate, automatic\]/);
  const sync = section.split('  sync-dev:')[1];
  assert.match(sync, /needs\.candidate\.result == 'success'/);
  assert.match(sync, /needs\.automatic\.result == 'success' \|\| needs\.candidate\.outputs\.tag == ''/);
  assert.ok(release.includes('sync_base: ${{ steps.identify.outputs.sync_base }}'));
  assert.ok(sync.includes('ECU_SYNC_RELEASE_TAG: ${{ needs.candidate.outputs.tag }}'));
  assert.match(
    sync,
    /ECU_SYNC_RELEASE_BASE: .*needs\.automatic\.result == 'success' && needs\.candidate\.outputs\.sync_base \|\| ''/,
  );
  assert.match(sync, /pull-requests: write/);
  assert.match(sync, /node release\/branches\.mjs sync/);
  assert.doesNotMatch(sync, /^\s*contents: write|git push|git\/refs/m);
  assert.match(sync, /environment: ecu-sync/);
  assert.match(sync, /permissions:\s+contents: read\s+actions: read\s+pull-requests: write\s+steps:/);
  assert.match(sync, /uses: actions\/create-github-app-token@[a-f0-9]{40}/);
  assert.match(sync, /repositories: ecu\s+permission-contents: write\s+permission-pull-requests: write/);
  assert.match(sync, /steps\.app\.outcome == 'success' && steps\.app\.outputs\.token/);
  assert.ok(sync.includes('private-key: ${{ secrets.ECU_SYNC_PRIVATE_KEY }}'));
  assert.doesNotMatch(release.replace(sync, ''), /ECU_SYNC_|environment: ecu-sync/);
  assert.match(release, /github.event_name == 'workflow_dispatch'\s*$/m);
  assert.doesNotMatch(section, /npm publish|id-token: write|--force/);
  const order = [
    'node release/automatic.mjs guard',
    'git tag -s',
    'git push',
    'node release/gates.mjs',
    'node release/github.mjs',
  ];
  let last = -1;
  for (const needle of order) {
    const index = section.indexOf(needle);
    assert.ok(index > last, needle);
    last = index;
  }
  assert.doesNotMatch(read('ci'), /ECU_AUTO_RELEASE_ENABLED|ECU_RELEASE_PR_ENABLED/);
  assert.match(read('ci'), /ECU_MANUAL_RELEASE_PR_ENABLED/);
  assert.match(read('maintenance'), /monitor-github/);
});
