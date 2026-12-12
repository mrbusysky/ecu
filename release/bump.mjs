import { newer, version } from '../hooks/scripts/lib/update-version.mjs';

/** @typedef {{sha:string, message:string}} Commit */
const levels = ['none', 'patch', 'minor', 'major'];
const maintenance = new Set(['docs', 'test', 'ci', 'chore', 'refactor', 'build', 'style']);

/** @param {string} message */
function impact(message) {
  const [subject = '', ...body] = message.split(/\r?\n/);
  const match = /^([a-z]+)(?:\([^()\r\n]+\))?(!)?: \S.*$/.exec(subject);
  if (!match) return -1;
  const [, type = '', bang] = match;
  if (bang || body.some((line) => /^BREAKING[ -]CHANGE: \S/.test(line))) return 3;
  if (type === 'feat') return 2;
  if (type === 'fix' || type === 'perf') return 1;
  return maintenance.has(type) ? 0 : -1;
}

/** @param {string} current */
function parse(current) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-(beta|rc)\.(\d+))?$/.exec(version(current));
  if (!match) throw new Error('Use manual preparation for this prerelease format');
  const [, major = '0', minor = '0', patch = '0', channel = 'stable', number = '0'] = match;
  return { major: BigInt(major), minor: BigInt(minor), patch: BigInt(patch), channel, number: BigInt(number) };
}

/** @param {ReturnType<typeof parse>} from @param {number} rank */
function targetCore(from, rank) {
  const { major, minor, patch } = from;
  // A prerelease already reserves its target. Only widen it for a larger change.
  const pending = from.channel !== 'stable';
  if (rank === 3 && !(pending && minor === 0n && patch === 0n && major > 0n)) return [major + 1n, 0n, 0n];
  if (rank === 2 && !(pending && patch === 0n)) return [major, minor + 1n, 0n];
  if (rank === 1 && !pending) return [major, minor, patch + 1n];
  return [major, minor, patch];
}

/** @param {string} current @param {number} rank @param {string} channel */
function candidate(current, rank, channel) {
  const from = parse(current);
  if (!['beta', 'rc', 'stable'].includes(channel) || (from.channel === 'rc' && channel === 'beta'))
    throw new Error('Invalid or backward release channel');
  const promotion = from.channel !== 'stable' && from.channel !== channel;
  if (rank === 0 && !promotion) return null;
  const core = targetCore(from, rank).join('.');
  const repeat = from.channel === channel && current.startsWith(core + '-');
  const result = channel === 'stable' ? core : core + '-' + channel + '.' + (repeat ? from.number + 1n : 1n);
  if (!newer(result, current)) throw new Error('Expected a newer version');
  return result;
}

/** @param {string} current @param {readonly Commit[]} commits @param {string} [channel] */
export function recommend(current, commits, channel = parse(current).channel) {
  let rank = 0;
  const review = [];
  const changes = [];
  for (const { sha, message } of commits) {
    const score = impact(message);
    if (score < 0) review.push(sha);
    if (score > 0) changes.push({ sha, subject: message.split(/\r?\n/)[0] ?? '' });
    rank = Math.max(rank, score);
  }
  const next = candidate(current, rank, channel);
  return { current, channel, bump: levels[rank], next, ready: next !== null && !review.length, review, changes };
}
