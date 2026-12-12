import { execFileSync } from 'node:child_process';
import { findOnPath } from '../scripts/lib/which.mjs';
import { version } from '../cli/version.mjs';

const fullSha = /^[0-9a-f]{40}$/;
export function reader(root) {
  const git = findOnPath('git');
  if (!git) throw new Error('Git is required to read release history');
  return (...args) =>
    execFileSync(git, ['--no-optional-locks', ...args], {
      cwd: root,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 30000,
      maxBuffer: 16 * 1024 * 1024,
    });
}

function baseline(current, git, head, since) {
  if (since !== undefined) {
    if (!fullSha.test(since)) throw new Error('Use a full commit SHA for --since');
    return { base: since, source: 'explicit' };
  }
  const tag = 'v' + current;
  if (git('tag', '--list', tag).trim() === tag) {
    return { base: git('rev-parse', '--verify', 'refs/tags/' + tag + '^{commit}').trim(), source: 'tag' };
  }
  const base = git(
    'log',
    '-1',
    '--format=%H',
    '--first-parent',
    '--diff-filter=A',
    head,
    '--',
    'docs/releases/' + current + '.md',
  ).trim();
  if (!base)
    throw new Error('No release baseline. Fetch tags or supply --since with the current version commit SHA.');
  return { base, source: 'notes' };
}

function parseLog(raw) {
  if (!raw) return [];
  const fields = raw.split('\0');
  if (fields.pop() !== '' || fields.length % 3) throw new Error('Incomplete Git history');
  const commits = [];
  for (let i = 0; i < fields.length; i += 3) {
    if (!fullSha.test(fields[i])) throw new Error('Invalid commit in history');
    const parents = fields[i + 1].split(' ');
    if (!parents.every((sha) => fullSha.test(sha))) throw new Error('Invalid parent in history');
    let message = fields[i + 2].trimEnd();
    // GitHub's default merge message puts the PR title in the first body paragraph.
    if (parents.length === 2) message = message.replace(/^Merge pull request #\d+ from \S+\r?\n\r?\n/, '');
    commits.push({ sha: fields[i], message });
  }
  return commits;
}

export function history(current, git, since, revision) {
  version(current);
  if (git('rev-parse', '--is-shallow-repository').trim() !== 'false')
    throw new Error('Fetch full history and tags before planning in a shallow checkout');
  const head = revision ?? git('rev-parse', '--verify', 'HEAD').trim();
  if (!fullSha.test(head)) throw new Error('Invalid HEAD');
  const { base, source } = baseline(current, git, head, since);
  if (!fullSha.test(base) || git('merge-base', base, head).trim() !== base)
    throw new Error('Release baseline must be an ancestor of HEAD');
  for (const sha of new Set([base, head])) {
    if (JSON.parse(git('show', sha + ':package.json')).version !== current)
      throw new Error('Release baseline or HEAD version differs from the checkout');
  }
  const raw = git(
    'log',
    '--first-parent',
    '--no-show-signature',
    '-z',
    '--format=%H%x00%P%x00%B',
    base + '..' + head,
  );
  return { head, base, source, commits: parseLog(raw) };
}
