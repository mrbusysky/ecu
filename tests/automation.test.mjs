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
function fixture(t, previous = '0.2.0-beta.3') {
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
    if (args[0] === 'show' && args.at(-1).endsWith(':package.json')) {
      const revision = args.at(-1).split(':')[0];
      if ([base, parent, source, 'HEAD^1'].includes(revision)) return JSON.stringify({ version: previous });
      if ([metadata, promotion, sha, 'HEAD', 'HEAD^2'].includes(revision)) return JSON.stringify({ version: v });
    }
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
test('an archive from an older run of the same commit is never eligible', async (t) => {
  const { testedArchive } = await automation();
  const f = fixture(t);
  const older = { ...run, run_number: 1 };
  const newest = { ...run, id: 124, run_number: 2 };
  const withRuns = (...workflow_runs) => ({
    api: async (r) => (r.startsWith('actions/workflows/ci.yml/runs?') ? { workflow_runs } : f.api(r)),
  });
  await assert.rejects(testedArchive(run, withRuns(older, newest).api), /newer/i);
  for (const conclusion of ['failure', null])
    await assert.rejects(testedArchive(run, withRuns(older, { ...newest, conclusion }).api), /CI to pass/);
  await assert.rejects(testedArchive(run, withRuns().api), /CI to pass/);
  assert.equal(await testedArchive(run, withRuns({ ...newest, id: 122, run_number: 0 }, older).api), f.hash);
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
test('detection distinguishes pending manual publication from maintenance without authorizing either', async (t) => {
  const { runAutomation } = await automation();
  // Keep the same release-looking title on both human merges. Only the package version changes.
  const human = { ...pr, user: { login: 'owner' }, body: 'Promote reviewed dev changes.' };
  async function detect(previous) {
    const f = fixture(t, previous);
    const output = path.join(f.root, 'output');
    const summary = path.join(f.root, 'summary');
    await runAutomation('detect', {
      ...f,
      env: { ...env, GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: summary },
      api: async (route) => {
        if (route === 'commits/' + sha + '/pulls') return [human];
        if (route === 'releases/tags/' + tag) return null;
        return f.api(route);
      },
    });
    const outputs = fs.readFileSync(output, 'utf8');
    assert.match(outputs, /^tag=$/m);
    assert.doesNotMatch(outputs, /^(?:tag|sha|sync_base|state)=.+/m);
    return fs.readFileSync(summary, 'utf8');
  }
  const pending = await detect('0.2.0');
  const maintenance = await detect(v);
  assert.match(pending, /recover/i);
  assert.ok(pending.includes(v) && pending.includes(sha));
  assert.match(maintenance, /maintenance|unchanged version|no version change/i);
  assert.doesNotMatch(maintenance, /recover/i);
});
async function explain(t, previous, release) {
  const { runAutomation } = await automation();
  const f = fixture(t, previous);
  const output = path.join(f.root, 'output');
  const summary = path.join(f.root, 'summary');
  const routes = [];
  await runAutomation('detect', {
    ...f,
    env: { ...env, GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: summary },
    api: async (route, optional) => {
      routes.push(route);
      if (route === 'commits/' + sha + '/pulls') return [];
      if (route !== 'releases/tags/' + tag) return f.api(route);
      assert.equal(optional, true);
      if (release instanceof Error) throw release;
      return release;
    },
  });
  assert.equal(fs.readFileSync(output, 'utf8'), 'tag=\n');
  return { text: fs.readFileSync(summary, 'utf8'), routes };
}
test('maintenance after a release stays green and reports the published version', async (t) => {
  const { text, routes } = await explain(t, v, { tag_name: tag, draft: false });
  assert.match(text, /Ordinary maintenance/);
  assert.match(text, new RegExp('GitHub release ' + tag + ' is already published'));
  assert.doesNotMatch(text, /recover|unknown/i);
  // The release tag belongs to an earlier commit here. Maintenance has no reason to inspect it.
  assert.ok(!routes.some((route) => route.startsWith('git/')));
});
test('maintenance reports an unpublished version instead of claiming that nothing is outstanding', async (t) => {
  const { text } = await explain(t, v, null);
  assert.match(text, /Ordinary maintenance/);
  assert.match(text, /not published/);
  assert.match(text, /may be outstanding/);
});
test('an unavailable or unexpected release lookup is unknown and never read as absence', async (t) => {
  for (const release of [
    new Error('releases lookup failed with 503'),
    undefined,
    { tag_name: 'v9.9.9', draft: false },
    { tag_name: tag, draft: true },
  ]) {
    const maintenance = (await explain(t, v, release)).text;
    assert.match(maintenance, /Ordinary maintenance/);
    assert.match(maintenance, /unknown/);
    assert.doesNotMatch(maintenance, /already published|not published/);
    const pending = (await explain(t, '0.2.0', release)).text;
    assert.match(pending, /Pending manual release/);
    assert.match(pending, /unknown/);
  }
  assert.match((await explain(t, v, new Error('failed with 503'))).text, /failed with 503/);
});
test('a version change that is published or moves backward is not offered for recovery', async (t) => {
  const published = (await explain(t, '0.2.0', { tag_name: tag, draft: false })).text;
  assert.match(published, /already published/);
  const backward = (await explain(t, '0.4.0', null)).text;
  assert.match(backward, /0\.4\.0.*0\.3\.0/);
  for (const text of [published, backward]) assert.doesNotMatch(text, /recover|Pending/i);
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
// Keep trigger, job and step conditions distinct. A matching concurrency key cannot authorize a job.
const workflow = (name) =>
  fs
    .readFileSync(new URL('../.github/workflows/' + name + '.yml', import.meta.url), 'utf8')
    .replaceAll('\r\n', '\n')
    .replace(/^ *#.*\n/gm, '');
const [header, jobText] = workflow('release').split('\njobs:\n');
const jobs = Object.fromEntries(
  jobText.split(/(?=^ {2}[\w-]+:\n)/m).map((block) => {
    const [key, ...body] = block.split('\n');
    return [key.trim().slice(0, -1), body.join('\n')];
  }),
);
const { candidate, automatic, 'sync-dev': sync, publish } = jobs;
function condition(job) {
  const value = job.match(/^ {4}if: .*(?:\n {6}.+)*/m);
  assert.ok(value, 'Expected a job-level condition');
  return value[0].replace(/\s+/g, ' ');
}

test('workflow limits automated release writes to checked pushes and keeps npm separately gated', () => {
  assert.match(header, /^ {2}workflow_run:/m);
  const detect = condition(candidate);
  assert.match(detect, /github\.event_name == 'workflow_run'/);
  assert.match(detect, /github\.event\.workflow_run\.event == 'push'/);
  assert.match(detect, /github\.event\.workflow_run\.head_sha == github\.sha/);
  assert.match(detect, /github\.event\.workflow_run\.conclusion == 'success'/);
  assert.match(detect, /vars\.ECU_AUTO_RELEASE_ENABLED == 'true'/);
  assert.match(condition(automatic), /needs\.candidate\.outputs\.tag != ''/);
  assert.match(automatic, /^ {4}environment: release-github$/m);
  assert.match(automatic, /^ {4}concurrency: ecu-release-writer$/m);
  assert.ok(automatic.includes('git tag -s "$RELEASE_TAG" "$GITHUB_SHA" -m "$RELEASE_TAG"'));
  assert.match(automatic, /needs\.candidate\.outputs\.sha/);
  assert.match(automatic, /run-id: \$\{\{ github\.event\.workflow_run\.id \}\}/);
  assert.match(header, /^ {2}workflow_dispatch:/m);
  assert.match(condition(jobs.quality), /github\.event_name == 'workflow_dispatch'$/);
  assert.doesNotMatch(automatic, /--force/);
  const gate = condition(publish);
  assert.match(gate, /vars\.ECU_PUBLISH_ENABLED == 'true'/);
  assert.match(gate, /vars\.ECU_AUTO_NPM_ENABLED == 'true'/);
  assert.match(gate, /needs\.automatic\.result == 'success'/);
  assert.match(gate, /inputs\.mode == 'publish'/);
  assert.match(publish, /^ {4}environment: release$/m);
  assert.match(publish, /^ {4}concurrency: ecu-release-writer$/m);
  assert.match(publish, /^ {6}id-token: write$/m);
  assert.ok(publish.includes('file="dist/ecu-$version.tgz"'));
  for (const [id, job] of Object.entries({ header, ...jobs })) {
    if (id !== 'automatic') assert.doesNotMatch(job, /ECU_TAG_SIGNING_KEY|environment: release-github/);
    if (id !== 'publish') assert.doesNotMatch(job, /npm publish|id-token: write/);
    if (id !== 'sync-dev') assert.doesNotMatch(job, /ECU_SYNC_|environment: ecu-sync/);
  }
  const order = [
    'node release/automatic.mjs guard',
    'git tag -s',
    'git push',
    'node release/gates.mjs',
    'node release/github.mjs',
  ];
  let last = -1;
  for (const needle of order) {
    const index = automatic.indexOf(needle);
    assert.ok(index > last, needle);
    last = index;
  }
  assert.doesNotMatch(workflow('ci'), /ECU_AUTO_RELEASE_ENABLED/);
  assert.match(workflow('maintenance'), /monitor-github/);
});

test('return sync keeps its own identity and cannot write refs directly', () => {
  assert.match(sync, /^ {4}needs: \[candidate, automatic\]/m);
  assert.match(condition(sync), /needs\.candidate\.result == 'success'/);
  assert.match(condition(sync), /needs\.automatic\.result == 'success' \|\| needs\.candidate\.outputs\.tag == ''/);
  assert.ok(candidate.includes('sync_base: ${{ steps.identify.outputs.sync_base }}'));
  assert.ok(sync.includes('ECU_SYNC_RELEASE_TAG: ${{ needs.candidate.outputs.tag }}'));
  assert.match(
    sync,
    /ECU_SYNC_RELEASE_BASE: .*needs\.automatic\.result == 'success' && needs\.candidate\.outputs\.sync_base \|\| ''/,
  );
  assert.match(sync, /node release\/branches\.mjs sync/);
  assert.doesNotMatch(sync, /^\s*contents: write|git push|git\/refs|--force/m);
  assert.match(sync, /environment: ecu-sync/);
  assert.match(sync, /permissions:\s+contents: read\s+actions: read\s+pull-requests: write\s+steps:/);
  assert.match(sync, /uses: actions\/create-github-app-token@[a-f0-9]{40}/);
  assert.match(sync, /repositories: ecu\s+permission-contents: write\s+permission-pull-requests: write/);
  assert.match(sync, /steps\.app\.outcome == 'success' && steps\.app\.outputs\.token/);
  assert.ok(sync.includes('private-key: ${{ secrets.ECU_SYNC_PRIVATE_KEY }}'));
});

test('npm promotion acts only on the fresh registry decision and checks the final channel', () => {
  const wait = publish.match(/(\w+)=\$\(node release\/gates\.mjs registry wait\)/);
  assert.ok(wait, 'Capture the channel decision after the registry wait');
  const afterWait = publish.slice(wait.index + wait[0].length);
  const guard = 'if [[ "$' + wait[1] + '" == resume ]]; then';
  const promotion = afterWait.split(guard)[1]?.split(/\n +fi\b/)[0];
  assert.ok(promotion?.includes('npm dist-tag add '), 'Only resume can move the channel');
  assert.equal(publish.match(/npm dist-tag add /g)?.length, 1);
  assert.match(afterWait, /\n +fi\s+node release\/gates\.mjs channel "\$channel"/);
});
