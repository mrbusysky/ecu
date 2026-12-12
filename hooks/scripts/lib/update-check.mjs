import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { compare, newer, PACKAGE, REPO, version } from './update-version.mjs';

const self = fileURLToPath(import.meta.url);
function readJson(file, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return fallback;
    throw e;
  }
}
function cached(file) {
  try {
    return readJson(file);
  } catch {
    return null;
  }
}
function atomic(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    fs.writeFileSync(tmp, content, { flag: 'wx', mode: 0o600 });
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}
const json = (data) => JSON.stringify(data) + '\n';
export const registry = 'https://registry.npmjs.org/@mrbusysky%2fecu';
export const day = 86400000;
export function settings(paths, options = {}) {
  const prior = readJson(paths.config, { channel: 'stable', checks: 'off', skip: null, remindAfter: 0 });
  const next = { ...prior };
  for (const key of ['channel', 'checks', 'skip']) if (options[key]) next[key] = options[key];
  if (!['stable', 'beta'].includes(next.channel)) throw new Error('Choose stable or beta');
  if (!['on', 'off'].includes(next.checks)) throw new Error('Choose on or off');
  if (next.skip === 'none') next.skip = null;
  if (next.skip) version(next.skip);
  if (options.remindDays !== undefined) {
    if (!/^\d{1,3}$/.test(options.remindDays)) throw new Error('Use 0 to 999 days');
    next.remindAfter = Date.now() + day * Number(options.remindDays);
  }
  return next;
}
export function releaseInfo(meta, channel) {
  if (meta.name !== PACKAGE) throw new Error('Unexpected registry package');
  const versions = Object.keys(meta.versions)
    .map(version)
    .sort((a, b) => compare(b, a));
  const tags = meta['dist-tags'];
  const stable = tags.latest && version(tags.latest);
  if (stable?.includes('-')) throw new Error('Stable tag points at a prerelease');
  const beta = channel === 'beta' && tags.next && version(tags.next);
  const latest = beta && (!stable || newer(beta, stable)) ? beta : stable;
  if (!latest || !versions.includes(latest)) throw new Error('No published release for this channel');
  const node = meta.versions[latest]?.engines?.node;
  const minimum = /^>=(\d+)$/.exec(node ?? '');
  const warning =
    minimum && Number(process.versions.node.split('.')[0]) < Number(minimum[1]) ? 'Requires Node ' + node : null;
  return { latest, versions, warning };
}
export async function lookup(paths, options, fetcher = fetch) {
  const config = settings(paths, options);
  const cache = cached(paths.cache);
  const saved = cache?.channel === config.channel ? cache : null;
  const age = Date.now() - saved?.checkedAt;
  if (options.offline || process.env.ECU_OFFLINE === '1' || (!options.refresh && age >= 0 && age < day)) {
    return { ...(saved ?? { versions: [], latest: null }), cached: true, stale: !(age >= 0 && age < day) };
  }
  try {
    const response = await fetcher(registry, { signal: AbortSignal.timeout(4000), redirect: 'error' });
    if (response.status === 404) throw new Error('No public ECU package is available');
    if (!response.ok) throw new Error('Registry returned ' + response.status);
    const meta = await response.json();
    const info = { ...releaseInfo(meta, config.channel), channel: config.channel, checkedAt: Date.now() };
    if (!options.dryRun) atomic(paths.cache, json(info));
    return { ...info, cached: false, stale: false };
  } catch (error) {
    return {
      ...(saved ?? { versions: [], latest: null }),
      cached: Boolean(saved),
      stale: true,
      warning: error.message,
    };
  }
}
export function notice(info, installed, config) {
  if (
    !installed ||
    !info?.latest ||
    info.stale ||
    config.skip === info.latest ||
    config.remindAfter > Date.now() ||
    !newer(info.latest, installed)
  )
    return null;
  return {
    version: info.latest,
    warning: info.warning ?? null,
    notes: 'https://github.com/' + REPO + '/releases/tag/v' + info.latest,
    command: 'npx ' + PACKAGE + '@' + info.latest + ' update --offline --version ' + info.latest,
  };
}

function pathsFor(home) {
  const dir = path.join(home, '.ecu');
  const cache = path.join(dir, 'cache');
  for (const folder of [dir, cache]) {
    if (fs.lstatSync(folder, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error('Linked ECU cache');
  }
  return {
    config: path.join(dir, 'config.json'),
    cache: path.join(cache, 'releases.json'),
    attempt: path.join(cache, 'last-check'),
  };
}

function background() {
  const child = spawn(process.execPath, [self, '--refresh-cache'], {
    cwd: os.tmpdir(),
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.on('error', () => {});
  child.unref();
}

// Only an opt-in, rate-limited worker goes online. The editor reads last session's cache.
export function sessionNotice(home, installed, offline = process.env.ECU_OFFLINE === '1', start = background) {
  try {
    const paths = pathsFor(home);
    const config = settings(paths);
    if (config.checks !== 'on') return null;
    const saved = cached(paths.cache);
    const age = Date.now() - saved?.checkedAt;
    if (saved?.channel === config.channel && age >= 0 && age < day) {
      const update = notice(saved, installed, config);
      if (!update) return null;
      return (
        'ECU ' +
        update.version +
        ' available. ' +
        update.notes +
        ' · Informational only. Wait for the user to request installation.'
      );
    }
    if (offline) return null;
    const last = fs.lstatSync(paths.attempt, { throwIfNoEntry: false });
    if (last && (last.isSymbolicLink() || Date.now() - last.mtimeMs < day)) return null;
    if (last) fs.unlinkSync(paths.attempt);
    fs.mkdirSync(path.dirname(paths.attempt), { recursive: true, mode: 0o700 });
    fs.writeFileSync(paths.attempt, '', { flag: 'wx', mode: 0o600 });
    start();
  } catch {
    /* Optional release information must never block an editor session. */
  }
  return null;
}

if (process.argv[1] === self && process.argv[2] === '--refresh-cache') {
  const paths = pathsFor(os.homedir());
  if (settings(paths).checks === 'on') await lookup(paths, {});
}
