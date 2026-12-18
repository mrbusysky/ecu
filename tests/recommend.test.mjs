import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { recommend } from '../release/bump.mjs';
import { history } from '../release/history.mjs';
import { releaseManifest } from '../release/pack.mjs';
import { checkDraft, planRelease, reportCI } from '../release/plan.mjs';
import { matchesReleaseEdits } from '../release/automatic.mjs';
import { releasePaths } from '../release/metadata.mjs';

const head = 'a'.repeat(40);
const base = 'b'.repeat(40);
const commits = (...messages) => messages.map((message, i) => ({ sha: String(i + 1).padStart(40, '0'), message }));
const next = (current, message, channel) => recommend(current, commits(message), channel).next;

test('the largest release impact wins, including breaking scopes and footers', () => {
  for (const message of [
    'feat(editor)!: remove API',
    'fix!: change format',
    'chore: migrate\n\nBREAKING CHANGE: old files no longer work',
    'feat: new feature\n\nBREAKING-CHANGE: migration required',
  ]) {
    assert.equal(next('0.2.1', message), '0.3.0');
    assert.equal(next('1.2.3', message), '2.0.0');
  }
  const result = recommend('1.2.3', commits('fix: a', 'feat(cli): b', 'perf: c', 'docs: d'));
  assert.equal(result.next, '1.3.0');
  assert.equal(result.bump, 'minor');
  assert.equal(next('1.2.3', 'fix(tool): parse arguments'), '1.2.4');
  assert.equal(next('1.2.3', 'perf: reduce startup time'), '1.2.4');
  assert.equal(next('1.2.3', 'feat: user-facing change\n\nMention BREAKING CHANGE: words'), '1.3.0');
});

test('maintenance alone stays put and ambiguous commits require review', () => {
  for (const type of ['docs', 'test', 'ci', 'chore', 'build', 'refactor', 'style'])
    assert.equal(next('1.2.3', type + ': maintenance'), null);
  assert.equal(recommend('1.0.0', []).next, null);
  assert.equal(recommend('0.3.0', commits('wip!: unclear')).ready, false);
  const result = recommend('1.0.0', commits('update', 'feat: enable', 'fix:'));
  assert.equal(result.next, '1.1.0');
  assert.equal(result.review.length, 2);
  assert.equal(result.ready, false);
});

test('automatic 0.x releases advance from the numeric package version only for qualifying titles', () => {
  const current = '0.2.0-beta.3';
  for (const title of ['feat: add', 'feat!: replace', 'fix(cli)!: remove']) {
    const plan = recommend(current, commits('fix: first', title, 'ci: last'));
    assert.equal(plan.next, '0.3.0');
    assert.equal(plan.channel, 'stable');
    assert.equal(plan.bump, 'minor');
  }
  assert.equal(next(current, 'fix: repair'), '0.2.1');
  assert.equal(next(current, 'fix: repair', 'stable'), '0.2.1');
  assert.equal(next(current, 'docs: clarify'), null);
  assert.equal(next('0.2.1', 'feat: add'), '0.3.0');
  assert.equal(next('0.3.0', 'fix: repair'), '0.3.1');
});

test('a deliberate Release-As footer can select a newer stable version, including 1.0.0', () => {
  const current = '0.2.0-beta.3';
  const request = 'chore: graduate\n\nRelease-As: 1.0.0';
  const plan = recommend(current, commits(request));
  assert.equal(plan.next, '1.0.0');
  assert.equal(plan.ready, true);
  assert.equal(plan.bump, 'override');
  assert.equal(plan.changes[0].subject, 'chore: graduate');
  assert.equal(next(current, 'feat: new\n\nRelease-As: 0.5.0'), '0.5.0');
  assert.equal(recommend(current, commits(request, 'wip')).ready, false);
  assert.throws(() => recommend(current, commits(request, request)), /Release-As/);
  assert.throws(() => next(current, request, 'beta'), /Release-As/);
  for (const value of ['0.1.0', '01.0.0', '0.5.0-beta.1', 'bad', '0.5.0\n\nmore'])
    assert.throws(() => next(current, 'fix: one\n\nRelease-As: ' + value), /Release-As/);
});

test('explicit beta, rc and stable choices preserve numeric ordering', () => {
  assert.equal(next('0.1.3', 'feat: add', 'beta'), '0.2.0-beta.1');
  assert.equal(next('0.2.0-beta.9', 'feat: add', 'beta'), '0.2.0-beta.10');
  assert.equal(next('0.2.0-beta.1', 'fix: repair', 'beta'), '0.2.0-beta.2');
  assert.equal(next('0.2.0-beta.1', 'feat!: incompatible'), '0.3.0');
  assert.equal(next('1.2.1-rc.1', 'feat: additional'), '1.3.0-rc.1');
  assert.equal(next('1.0.0-beta.1', 'feat!: incompatible'), '1.0.0-beta.2');
  assert.equal(recommend('0.2.0-beta.1', [], 'rc').next, '0.2.0-rc.1');
  assert.equal(recommend('0.2.0-rc.1', [], 'stable').next, '0.2.0');
  assert.equal(recommend('0.2.0-beta.1', []).next, null);
  assert.throws(() => next('1.0.0-rc.1', 'fix: repair', 'beta'), /channel/);
  assert.throws(() => next('1.0.0-alpha.1', 'fix: repair'), /manual/);
  assert.throws(() => next('1.0.0', 'fix: repair', 'preview'), /channel/);
});

function repository({
  tag = true,
  shallow = false,
  notes = true,
  version = '1.0.0',
  log = head + '\0' + base + '\0feat: add\n\0',
} = {}) {
  return (...args) => {
    if (args[0] === 'rev-parse')
      return args.includes('--is-shallow-repository') ? String(shallow) : args.includes('HEAD') ? head : base;
    if (['status', 'for-each-ref'].includes(args[0])) return '';
    if (args[0] === 'tag') return tag ? 'v1.0.0' : '';
    if (args[0] === 'show') return JSON.stringify({ version });
    if (args[0] === 'merge-base') return base;
    if (args[0] === 'log' && args.includes('--diff-filter=A')) return notes ? base : '';
    if (args[0] === 'log') {
      assert.ok(args.includes('--first-parent'));
      assert.ok(args.includes(base + '..' + head));
      return log;
    }
    throw new Error('Unexpected command ' + args.join(' '));
  };
}

test('history uses a matching tag or the release notes commit and follows the first parent', () => {
  for (const tag of [true, false]) {
    const data = history('1.0.0', repository({ tag }));
    assert.equal(data.base, base);
    assert.equal(data.source, tag ? 'tag' : 'notes');
    assert.deepEqual(data.commits, [{ sha: head, message: 'feat: add' }]);
  }
  assert.equal(history('1.0.0', repository({ tag: false, notes: false }), base).source, 'explicit');
});

test('default GitHub merges use the PR title once, squash merges use the subject', () => {
  const wrapper = 'Merge pull request #18 from owner/branch\n\n';
  const run = (parents, message) => {
    const log = [head, parents, message, ''].join('\0');
    return recommend('1.0.0', history('1.0.0', repository({ log })).commits);
  };
  const parents = base + ' ' + 'c'.repeat(40);
  const result = run(parents, wrapper + 'feat: add a plugin');
  assert.equal(result.next, '1.1.0');
  assert.deepEqual(result.changes, [{ sha: head, subject: 'feat: add a plugin' }]);
  assert.equal(run(base, 'fix: repair (#19)').next, '1.0.1');
  assert.equal(run(parents, 'feat!: change API (#20)').next, '2.0.0');
  assert.equal(run(base, wrapper + 'feat: spoof').ready, false);
  assert.equal(run(parents, wrapper + 'unclear').ready, false);
});

test('incomplete or conflicting history cannot trigger a version bump', () => {
  assert.throws(() => history('1.0.0', repository({ shallow: true })), /shallow/);
  assert.throws(() => history('1.0.0', repository({ tag: false, notes: false })), /baseline/);
  assert.throws(() => history('1.0.0', repository({ version: '1.0.1' })), /version/);
  assert.throws(() => history('1.0.0', repository(), '--all'), /SHA/);
  assert.throws(() => history('1.0.0', repository({ log: 'bogus' })), /history/);
  const git = repository();
  assert.throws(() => history('1.0.0', (...args) => (args[0] === 'merge-base' ? head : git(...args))), /ancestor/);
});

test('a plan is read-only by default and requires unambiguous commits to apply', () => {
  const root = new URL('../', import.meta.url);
  const current = JSON.parse(fs.readFileSync(new URL('package.json', root))).version;
  const fake = (log) => repository({ version: current, tag: false, log });
  const before = fs.readFileSync(new URL('package.json', root));
  const plan = planRelease(process.cwd(), [], fake(head + '\0' + base + '\0fix: one\n\0'));
  assert.equal(plan.ready, true);
  assert.equal(plan.written, false);
  assert.deepEqual(fs.readFileSync(new URL('package.json', root)), before);
  assert.throws(() => planRelease(process.cwd(), ['--write'], fake(head + '\0' + base + '\0update\0')), /review/);
  assert.throws(() => planRelease(process.cwd(), ['--push'], fake('')), /option/);
});

test('dev plans one promotion, PRs and branch pushes run full CI and main always builds the archive', () => {
  const ci = fs.readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  assert.match(ci, /branches: \[main, dev\]/);
  assert.match(ci, /github\.head_ref == 'main' && github\.base_ref == 'dev'/);
  assert.match(ci, /steps\.verify\.outcome == 'success' && steps\.verify\.outputs\.reuse == 'true'/);
  const full =
    "!cancelled() && (github.event_name == 'pull_request' || github.ref == 'refs/heads/main' || github.ref == 'refs/heads/dev')";
  for (const job of ['quality', 'distribution']) {
    const block = ci.split('\n  ' + job + ':')[1].split(/\n {2}\w/)[0];
    assert.ok(block.includes('needs: sync') && block.includes(full), job);
    assert.ok(block.includes("needs.sync.outputs.reuse == 'true'"), job);
  }
  const distribution = ci.split('\n  distribution:')[1].split('\n  test:')[0];
  assert.ok(
    distribution.includes("reuse: ${{ github.ref != 'refs/heads/main' && needs.sync.outputs.reuse == 'true' }}"),
  );
  assert.match(ci, /github\.head_ref == 'dev' && github\.base_ref == 'main'/);
  assert.match(ci, /github\.base_ref == 'main' && github\.event\.pull_request\.base\.sha/);
  const matrix = ci.split('\n  test:')[1].split('\n  release-plan:')[0];
  assert.match(
    matrix,
    /needs: sync\s+if: >-\s+!cancelled\(\) && \(github\.event_name == 'pull_request' \|\|\s+\(\(github\.ref == 'refs\/heads\/main' \|\| github\.ref == 'refs\/heads\/dev'\) && needs\.sync\.outputs\.reuse != 'true'\)\)/,
  );
  assert.doesNotMatch(ci.split('\n  release-plan:')[1], /needs: sync|outputs\.reuse/);
  const [planner, draft] = ci.split('\n  release-plan:')[1].split('\n  release-promotion:');
  assert.match(planner, /actions: read/);
  assert.doesNotMatch(planner, /: write/);
  assert.match(planner, /pull-requests: read/);
  assert.match(planner, /id: source[\s\S]*run: node release\/branches\.mjs source/);
  assert.match(
    planner,
    /steps\.source\.outputs\.plan == 'true'\s+id: plan[\s\S]*run: node release\/plan\.mjs --ci/,
  );
  assert.match(draft, /needs\.release-plan\.outputs\.promote == 'true'/);
  assert.match(draft, /github\.ref == 'refs\/heads\/dev'/);
  assert.match(draft, /vars\.ECU_MANUAL_RELEASE_PR_ENABLED == 'true'/);
  assert.match(planner, /fetch-depth: 0/);
  assert.match(draft, /ref: main/);
  assert.match(planner, /promote: \$\{\{ steps\.source\.outputs\.promote \}\}/);
  assert.match(draft, /contents: read\s+pull-requests: write/);
  assert.match(draft, /working-directory: trusted[\s\S]*run: node release\/branches\.mjs promote/);
  assert.doesNotMatch(
    ci,
    /contents: write|ECU_RELEASE_PR_ENABLED|outputs\.(ready|next)|--write|release\/(promotion|replan)\.mjs/,
  );
  assert.doesNotMatch(fs.readFileSync('release/promotion.mjs', 'utf8'), /process\.argv|planRelease/);
  assert.doesNotMatch(ci, /npm publish|git push|git tag -s|gh pr merge|create-pull-request@/);
});

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ecu plan '));
  t.after(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 4 }));
  for (const name of [
    'scripts',
    'skills',
    'agents',
    'templates',
    'hooks',
    'cli',
    '.claude-plugin',
    '.antigravity-plugin',
    'hooks.json',
    'assets',
    '.codex-plugin',
    '.agents',
    'LICENSE',
    'README.md',
    'package.json',
    'pnpm-lock.yaml',
    'CHANGELOG.md',
  ])
    fs.cpSync(path.resolve(name), path.join(root, name), { recursive: true });
  const current = JSON.parse(fs.readFileSync(path.join(root, 'package.json'))).version;
  const fake = repository({
    version: current,
    tag: false,
    log: head + '\0' + base + '\0feat: preview `setup`\n\nprivate body\0',
  });
  return { root, current, fake, read: (name) => fs.readFileSync(path.join(root, name), 'utf8') };
}

test('a release sync must reproduce every generated byte and file mode, even on allowed paths', (t) => {
  const { root, current, fake, read } = fixture(t);
  const plan = recommend(current, history(current, fake).commits);
  const v = plan.next;
  const paths = [...releasePaths(v)];
  const source = new Map(paths.slice(0, -1).map((name) => [head + ':' + name, read(name)]));
  const delta = paths.map((name) =>
    name.startsWith('docs/releases/')
      ? ':000000 100644 0000000 1234567 A\t' + name
      : ':100644 100644 7654321 1234567 M\t' + name,
  );
  planRelease(root, ['--write'], fake);
  const date = read('CHANGELOG.md').match(/^## \[[^\]]+\] - (\d{4}-\d{2}-\d{2})/m)[1];
  const git = (...args) => {
    if (args[0] === 'diff') return delta.join('\n');
    if (args.includes('--format=%ct')) return String(Date.parse(date) / 1000);
    return source.get(args.at(-1));
  };
  const matches = () => matchesReleaseEdits({ root, v, git }, { dev: head, metadata: head, plan });
  assert.ok(matches());
  for (const name of paths) {
    const file = path.join(root, name);
    const original = read(name);
    fs.appendFileSync(file, ' ');
    assert.equal(matches(), false, name);
    fs.writeFileSync(file, original);
  }
  const original = delta[0];
  delta[0] = original.replace(' 100644 ', ' 100755 ');
  assert.equal(matches(), false);
  delta[0] = original.replace('package.json', 'other.json');
  assert.equal(matches(), false);
  delta.pop();
  assert.equal(matches(), false);
});

test('applying a plan fills an empty changelog and syncs only release files', (t) => {
  const { root, current, fake, read } = fixture(t);
  const log = read('CHANGELOG.md').replace(/## \[Unreleased\]\n[\s\S]*?(?=^## \[)/m, '## [Unreleased]\n\n');
  fs.writeFileSync(path.join(root, 'CHANGELOG.md'), log);
  const lock = read('pnpm-lock.yaml');
  const plan = planRelease(root, ['--write'], fake);
  assert.ok(plan.written);
  assert.equal(plan.current, current);
  assert.equal(releaseManifest(root).version, plan.next);
  for (const file of ['package.json', '.claude-plugin/plugin.json', '.codex-plugin/plugin.json'])
    assert.equal(JSON.parse(read(file)).version, plan.next);
  assert.equal(JSON.parse(read('.agents/plugins/marketplace.json')).plugins[0].version, plan.next);
  assert.equal(JSON.parse(read('.antigravity-plugin/plugin.json')).version, plan.next);
  assert.equal(read('pnpm-lock.yaml'), lock);
  assert.match(read(plan.note), /\n## Release notes\n\n### Changes\n/);
  assert.match(read(plan.note), /feat: preview setup/);
  assert.doesNotMatch(read(plan.note), /private body/);
  assert.ok(read('CHANGELOG.md').includes('## [' + plan.next + ']'));
  assert.ok(read('README.md').includes('Version ' + plan.next));
  const examples = read('README.md').split('### Install from a GitHub release')[1];
  assert.ok(examples.includes('/releases/tag/v' + plan.next));
  assert.ok(examples.includes('ecu-' + plan.next + '.tgz'));
  assert.ok(!examples.includes('ecu-' + current + '.tgz'));
});

test('a reviewed changelog wins and CI stays read-only even with both switches enabled', (t) => {
  const { root, fake, read } = fixture(t);
  const curated = '- Curated entry about a preview.';
  fs.writeFileSync(
    path.join(root, 'CHANGELOG.md'),
    read('CHANGELOG.md').replace(/^## \[Unreleased\]\n[\s\S]*?(?=^## \[)/m, `## [Unreleased]\n\n${curated}\n\n`),
  );
  const plan = planRelease(root, [], fake);
  const env = {
    GITHUB_SHA: head,
    GITHUB_STEP_SUMMARY: path.join(root, 'summary'),
    GITHUB_OUTPUT: path.join(root, 'output'),
    ECU_MANUAL_RELEASE_PR_ENABLED: 'true',
    EXPECTED_VERSION: plan.next,
    ECU_RELEASE_PR_ENABLED: 'true',
    GITHUB_REF: 'refs/heads/dev',
    GITHUB_EVENT_NAME: 'push',
    GITHUB_REPOSITORY: 'mrbusysky/ecu',
  };
  const draft = (...args) =>
    ({
      'for-each-ref': base,
      'rev-list': '1',
      log: args.includes('--format=%s') ? 'chore: release ECU ' + plan.next : undefined,
      'diff-tree': [
        'package.json',
        '.claude-plugin/plugin.json',
        '.antigravity-plugin/plugin.json',
        '.codex-plugin/plugin.json',
        '.agents/plugins/marketplace.json',
        'README.md',
        'CHANGELOG.md',
        'docs/releases/' + plan.next + '.md',
      ].join('\n'),
    })[args[0]] ?? fake(...args);
  for (const [key, value] of [
    ['diff-tree', 'unexpected.txt'],
    ['log', 'fix: manual edit'],
  ]) {
    const manual = (...args) =>
      args[0] === key && !args.includes('--first-parent') && !args.includes('--diff-filter=A')
        ? value
        : draft(...args);
    assert.throws(() => checkDraft(manual, head), /draft branch/);
  }
  checkDraft(draft, head);
  assert.throws(() => planRelease(root, ['--ci', '--write'], draft, env), /CI/);
  const preview = planRelease(root, ['--ci'], draft, env);
  assert.equal(preview.written, false);
  reportCI(preview, env);
  assert.equal(fs.existsSync(env.GITHUB_OUTPUT), false);
  const result = planRelease(root, ['--write'], draft);
  assert.match(read('summary'), /Propose /);
  assert.doesNotMatch(read('summary'), /private body|preview setup/);
  assert.equal(read(result.note), `# ECU ${plan.next}\n\n${curated}\n`);
});

test('dirty, stale, unapproved and manually edited draft branches fail before writing', (t) => {
  const { root, fake, read } = fixture(t);
  const before = read('package.json');
  const dirty = (...args) => (args[0] === 'status' ? ' M README.md' : fake(...args));
  assert.throws(() => planRelease(root, ['--write'], dirty), /clean/);
  assert.throws(() => planRelease(root, ['--write', '--ci'], fake, {}), /CI/);
  const env = {
    GITHUB_SHA: head,
    GITHUB_STEP_SUMMARY: 'summary',
    GITHUB_OUTPUT: 'output',
    EXPECTED_VERSION: planRelease(root, [], fake).next,
    ECU_RELEASE_PR_ENABLED: 'true',
    GITHUB_REF: 'refs/heads/dev',
    GITHUB_EVENT_NAME: 'push',
    GITHUB_REPOSITORY: 'mrbusysky/ecu',
  };
  for (const override of [
    { GITHUB_SHA: base },
    { EXPECTED_VERSION: '0.0.1' },
    { ECU_RELEASE_PR_ENABLED: 'false' },
    { GITHUB_REF: 'refs/heads/main' },
    { GITHUB_EVENT_NAME: 'pull_request' },
  ])
    assert.throws(() => planRelease(root, ['--ci', '--write'], fake, { ...env, ...override }), /CI/);
  const edited = (...args) => (args[0] === 'for-each-ref' ? base : args[0] === 'rev-list' ? '2' : fake(...args));
  assert.throws(() => checkDraft(edited, head), /draft branch/);
  assert.equal(read('package.json'), before);
});
