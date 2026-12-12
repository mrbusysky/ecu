import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { recommend } from '../release/bump.mjs';
import { history } from '../release/history.mjs';
import { releasePaths } from '../release/metadata.mjs';
import { planRelease, reportCI } from '../release/plan.mjs';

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
    assert.equal(next('0.2.1', message), '1.0.0');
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
  const result = recommend('1.0.0', commits('update', 'feat: enable', 'fix:'));
  assert.equal(result.next, '1.1.0');
  assert.equal(result.review.length, 2);
  assert.equal(result.ready, false);
});

test('beta, rc and stable choices preserve numeric ordering and require explicit promotion', () => {
  assert.equal(next('0.1.3', 'feat: add', 'beta'), '0.2.0-beta.1');
  assert.equal(next('0.2.0-beta.9', 'feat: add'), '0.2.0-beta.10');
  assert.equal(next('0.2.0-beta.1', 'fix: repair'), '0.2.0-beta.2');
  assert.equal(next('0.2.0-beta.1', 'feat!: incompatible'), '1.0.0-beta.1');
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
  log = head + '\0feat: add\n\0',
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
      assert.ok(args.includes('--no-merges'));
      assert.ok(args.includes(base + '..' + head));
      return log;
    }
    throw new Error('Unexpected command ' + args.join(' '));
  };
}

test('history uses a matching tag or the release notes commit and excludes merge commits', () => {
  for (const tag of [true, false]) {
    const data = history('1.0.0', repository({ tag }));
    assert.equal(data.base, base);
    assert.equal(data.source, tag ? 'tag' : 'notes');
    assert.deepEqual(data.commits, [{ sha: head, message: 'feat: add' }]);
  }
  assert.equal(history('1.0.0', repository({ tag: false, notes: false }), base).source, 'explicit');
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
  const plan = planRelease(process.cwd(), [], fake(head + '\0fix: one\n\0'));
  assert.equal(plan.ready, true);
  assert.equal(plan.written, false);
  assert.deepEqual(fs.readFileSync(new URL('package.json', root)), before);
  assert.throws(() => planRelease(process.cwd(), ['--write'], fake(head + '\0update\0')), /review/);
  assert.throws(() => planRelease(process.cwd(), ['--push'], fake('')), /option/);
});

test('only the opt-in main job can prepare a draft, separate from manual publication', () => {
  const ci = fs.readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  assert.match(ci, /needs: \[quality, distribution, test\]/);
  assert.match(ci, /github\.event_name == 'push'/);
  assert.match(ci, /github\.ref == 'refs\/heads\/main'/);
  assert.match(ci, /vars\.ECU_RELEASE_PR_ENABLED == 'true'/);
  assert.match(ci, /fetch-depth: 0/);
  assert.match(ci, /peter-evans\/create-pull-request@[a-f0-9]{40}/);
  assert.match(ci, /draft: true/);
  assert.match(ci, /branch: automation\/ecu-release/);
  const draftPaths = ci.split('add-paths: |')[1].split('body: |')[0].trim().split(/\r?\n/);
  const version = '1.2.3';
  const paths = draftPaths.map((file) => file.trim().replace('${{ needs.release-plan.outputs.next }}', version));
  assert.deepEqual(new Set(paths), releasePaths(version));
  assert.match(ci, /node release\/plan\.mjs --ci --write/);
  assert.match(ci, /EXPECTED_VERSION: /);
  assert.match(ci, /steps\.tip\.outputs\.current/);
  assert.doesNotMatch(ci, /npm publish|git push|git tag -s|gh pr merge/);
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
    '.codex-build',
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
    log: head + '\0feat: preview `setup`\n\nprivate body\0',
  });
  return { root, current, fake, read: (name) => fs.readFileSync(path.join(root, name), 'utf8') };
}

test('applying a plan fills an empty changelog and syncs only release files', (t) => {
  const { root, current, fake, read } = fixture(t);
  const log = read('CHANGELOG.md').replace(/## \[Unreleased\]\n[\s\S]*?(?=^## \[)/m, '## [Unreleased]\n\n');
  fs.writeFileSync(path.join(root, 'CHANGELOG.md'), log);
  const lock = read('pnpm-lock.yaml');
  const plan = planRelease(root, ['--write'], fake);
  assert.ok(plan.written);
  assert.equal(plan.current, current);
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
});

test('a reviewed changelog wins and CI exports only validated fields', (t) => {
  const { root, fake, read } = fixture(t);
  fs.writeFileSync(
    path.join(root, 'CHANGELOG.md'),
    read('CHANGELOG.md').replace('## [Unreleased]', '## [Unreleased]\n\n- Curated entry.'),
  );
  const plan = planRelease(root, [], fake);
  const env = {
    GITHUB_SHA: head,
    GITHUB_STEP_SUMMARY: path.join(root, 'summary'),
    GITHUB_OUTPUT: path.join(root, 'output'),
    EXPECTED_VERSION: plan.next,
    ECU_RELEASE_PR_ENABLED: 'true',
    GITHUB_REF: 'refs/heads/main',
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
      args[0] === key && !args.includes('--no-merges') && !args.includes('--diff-filter=A')
        ? value
        : draft(...args);
    assert.throws(() => planRelease(root, ['--ci', '--write'], manual, env), /draft branch/);
  }
  const result = planRelease(root, ['--ci', '--write'], draft, env);
  reportCI(result, env);
  assert.equal(read('output'), 'ready=true\nnext=' + plan.next + '\n');
  assert.match(read('summary'), /Propose /);
  assert.doesNotMatch(read('summary'), /private body|preview setup/);
  assert.match(read(result.note), /Curated entry/);
  assert.doesNotMatch(read(result.note), /preview/);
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
    GITHUB_REF: 'refs/heads/main',
    GITHUB_EVENT_NAME: 'push',
    GITHUB_REPOSITORY: 'mrbusysky/ecu',
  };
  for (const override of [
    { GITHUB_SHA: base },
    { EXPECTED_VERSION: '0.0.1' },
    { ECU_RELEASE_PR_ENABLED: 'false' },
    { GITHUB_REF: 'refs/heads/dev' },
    { GITHUB_EVENT_NAME: 'pull_request' },
  ])
    assert.throws(() => planRelease(root, ['--ci', '--write'], fake, { ...env, ...override }), /CI/);
  const edited = (...args) => (args[0] === 'for-each-ref' ? base : args[0] === 'rev-list' ? '2' : fake(...args));
  assert.throws(() => planRelease(root, ['--ci', '--write'], edited, env), /draft branch/);
  assert.equal(read('package.json'), before);
});
