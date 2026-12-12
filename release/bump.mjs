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
  if (!maintenance.has(type) && !['feat', 'fix', 'perf'].includes(type)) return -1;
  if (bang || body.some((line) => /^BREAKING[ -]CHANGE: \S/.test(line))) return 3;
  if (type === 'feat') return 2;
  if (type === 'fix' || type === 'perf') return 1;
  return 0;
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
  const target = from.major === 0n && channel === 'stable' && rank > 0 ? { ...from, channel: 'stable' } : from;
  const core = targetCore(target, rank).join('.');
  const repeat = from.channel === channel && current.startsWith(core + '-');
  const result = channel === 'stable' ? core : core + '-' + channel + '.' + (repeat ? from.number + 1n : 1n);
  if (!newer(result, current)) throw new Error('Expected a newer version');
  return result;
}

/** @param {string} message */
function releaseAs(message) {
  const lines = message.trimEnd().split(/\r?\n/);
  const requests = lines.filter((line) => /^release-as\b/i.test(line));
  if (!requests.length) return;
  const footer = /^Release-As: ((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*))$/i.exec(lines.at(-1) ?? '');
  if (requests.length !== 1 || !footer || lines.at(-2) !== '' || lines.length < 3)
    throw new Error('Use one Release-As: X.Y.Z footer after a blank line');
  return footer[1];
}

/** @param {string} current @param {readonly Commit[]} commits @param {string} [channel] */
export function recommend(current, commits, channel) {
  const from = parse(current);
  let rank = 0;
  let requested;
  const review = [];
  const changes = [];
  for (const { sha, message } of commits) {
    const score = impact(message);
    const override = releaseAs(message);
    if (override) {
      if (requested || (channel && channel !== 'stable') || !newer(override, current))
        throw new Error('Release-As requires a single newer stable version');
      requested = override;
    }
    if (score < 0) review.push(sha);
    if (score > 0 || override) changes.push({ sha, subject: message.split(/\r?\n/)[0] ?? '' });
    rank = Math.max(rank, score);
  }
  if (from.major === 0n) rank = Math.min(rank, 2);
  const output = channel ?? (requested || (from.major === 0n && rank > 0) ? 'stable' : from.channel);
  const next = requested ?? candidate(current, rank, output);
  const bump = requested ? 'override' : levels[rank];
  return { current, channel: output, bump, next, ready: next !== null && !review.length, review, changes };
}
