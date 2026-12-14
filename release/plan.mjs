import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { check, prepare, releasePaths } from './metadata.mjs';
import { history, reader } from './history.mjs';
import { recommend } from './bump.mjs';

function options(args) {
  const values = new Map();
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (values.has(key)) throw new Error('Duplicate option ' + key);
    if (key === '--write' || key === '--ci') values.set(key, true);
    else if (['--since', '--channel'].includes(key) && args[i + 1] && !args[i + 1].startsWith('-'))
      values.set(key, args[++i]);
    else throw new Error('Invalid option or missing value: ' + key);
  }
  return values;
}

// Never put raw commit text in Actions outputs, headings or shell commands.
export function draftNotes({ current, changes }) {
  if (!changes.length) return '- Promote the changes in `' + current + '` to the next release channel.';
  const lines = changes.map(({ sha, subject }) => {
    const text = subject
      .replace(/[\p{Cc}\p{Cf}`]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 160);
    return '- `' + text + '` (' + sha.slice(0, 12) + ')';
  });
  return '### Changes\n\n' + lines.join('\n');
}

export function checkDraft(git, head) {
  const old = git('for-each-ref', '--format=%(objectname)', 'refs/remotes/origin/automation/ecu-release').trim();
  if (!old) return;
  const count = git('rev-list', '--count', head + '..' + old).trim();
  if (count === '0') return;
  const fail = () => {
    throw new Error('Review unexpected edits on the release draft branch');
  };
  if (count !== '1') fail();
  const match = /^chore: release ECU (\d+\.\d+\.\d+(?:-(?:beta|rc)\.\d+)?)$/.exec(
    git('log', '-1', '--format=%s', old).trim(),
  );
  if (!match) fail();
  const allowed = releasePaths(match[1]);
  const paths = git('diff-tree', '--no-commit-id', '--no-renames', '--name-only', '-r', old).trim().split('\n');
  if (paths.length !== allowed.size || paths.some((file) => !allowed.has(file))) fail();
}

function checkCI(head, env) {
  if (!env.GITHUB_OUTPUT || !env.GITHUB_STEP_SUMMARY || env.GITHUB_SHA !== head)
    throw new Error('Expected CI on the planned commit');
}

export function planRelease(root, args, git = reader(root), env = process.env) {
  const flags = options(args);
  const current = check(root);
  const { head, base, source, commits } = history(current, git, flags.get('--since'));
  const result = recommend(current, commits, flags.get('--channel'));
  const write = flags.has('--write');
  if (flags.has('--ci')) {
    checkCI(head, env);
    if (flags.has('--channel') || flags.has('--since')) throw new Error('CI requires default options');
    if (write) {
      if (
        env.GITHUB_REPOSITORY !== 'mrbusysky/ecu' ||
        env.GITHUB_REF !== 'refs/heads/dev' ||
        env.GITHUB_EVENT_NAME !== 'push' ||
        env.ECU_RELEASE_PR_ENABLED !== 'true' ||
        env.EXPECTED_VERSION !== result.next
      )
        throw new Error('CI draft is disabled or stale');
      checkDraft(git, head);
    }
  }
  const report = {
    head,
    base,
    source,
    current,
    channel: result.channel,
    bump: result.bump,
    next: result.next,
    ready: result.ready,
    review: result.review,
    qualifying: result.changes.map((c) => c.sha),
    written: false,
  };
  if (write && !result.ready)
    throw new Error('No automatic release available. Check commits requiring review or use manual preparation.');
  if (
    write &&
    (git('status', '--porcelain', '--untracked-files=normal').trim() ||
      git('rev-parse', '--verify', 'HEAD').trim() !== head)
  )
    throw new Error('Use a clean checkout at the planned commit before writing');
  if (result.ready) {
    const prepared = prepare(root, result.next, !write, draftNotes(result));
    return { ...report, note: prepared.note, written: write };
  }
  return report;
}

export function reportCI(report, env) {
  checkCI(report.head, env);
  const { current, next, ready, review, base, source, qualifying } = report;
  const decision = review.length ? 'Manual review required' : next ? 'Propose ' + next : 'No version change';
  const lines = [
    '### ECU release plan',
    decision,
    '',
    'Current version: `' + current + '`. Baseline: ' + source + ' `' + base + '`.',
    'Qualifying commits: ' + qualifying.length + '.',
  ];
  if (report.bump === 'override') lines.push('A Release-As footer sets the proposed version.');
  if (review.length) lines.push('Check unclassified commits: ' + review.map((sha) => '`' + sha + '`').join(', '));
  if (ready) {
    lines.push(
      env.ECU_RELEASE_PR_ENABLED === 'true'
        ? 'Check the release-draft job for the metadata PR into dev. Merge it to open dev to main.'
        : 'Draft skipped. Set ECU_RELEASE_PR_ENABLED=true and allow Actions to create pull requests.',
    );
  }
  lines.push(
    env.ECU_AUTO_RELEASE_ENABLED === 'true'
      ? 'A verified release PR merge can trigger a signed tag and GitHub release after main CI.'
      : 'Automatic tagging is off. Configure signing before setting ECU_AUTO_RELEASE_ENABLED=true.',
  );
  fs.appendFileSync(env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
  fs.appendFileSync(env.GITHUB_OUTPUT, 'ready=' + ready + '\nnext=' + (next ?? '') + '\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const report = planRelease(process.cwd(), args);
  if (args.includes('--ci')) reportCI(report, process.env);
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
}
