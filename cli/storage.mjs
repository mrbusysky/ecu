import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { atomic, digest, json, location, read, readJson, safe } from './files.mjs';
import { version } from './version.mjs';
import { isPortable, targets } from './targets.mjs';

export function lock(paths, fn) {
  fs.mkdirSync(paths.dir, { recursive: true, mode: 0o700 });
  const file = safe(paths.dir, 'operation.lock');
  const tmp = safe(paths.dir, randomUUID() + '.lock');
  fs.writeFileSync(tmp, String(process.pid), { flag: 'wx' });
  try {
    try {
      fs.linkSync(tmp, file);
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      const pid = Number(fs.readFileSync(file, 'utf8'));
      if (!Number.isSafeInteger(pid) || pid <= 0) throw new Error('Invalid operation lock', { cause: e });
      try {
        process.kill(pid, 0);
        throw new Error('ECU operation in progress', { cause: e });
      } catch (err) {
        if (err.code !== 'ESRCH') throw err;
      }
      fs.renameSync(file, safe(paths.dir, randomUUID() + '.stale'));
      fs.linkSync(tmp, file);
    }
    try {
      return fn();
    } finally {
      fs.unlinkSync(file);
    }
  } finally {
    fs.unlinkSync(tmp);
  }
}

function snapshotPath(paths, id) {
  if (!/^[a-f0-9]{64}$/.test(id)) throw new Error('Invalid snapshot id');
  return safe(paths.dir, 'versions/' + id + '.json');
}
export function load(paths, id) {
  if (!id) return null;
  const raw = read(snapshotPath(paths, id));
  if (!raw || digest(raw) !== id)
    throw new Error('ECU snapshot missing or corrupt. Reinstall from a verified package.');
  const data = JSON.parse(raw);
  version(data.version);
  if (!data.targets.every((t) => targets.includes(t))) throw new Error('Unknown installed target');
  return data;
}
export function inspect(paths) {
  const state = readJson(paths.state, { current: null, previous: null });
  if (state.previousSkills) state.previous = state.previousSkills;
  const data = load(paths, state.current);
  const problems = [];
  for (const [key, value] of Object.entries(data?.files ?? {})) {
    const bytes = read(location(paths, key));
    if (bytes?.toString('base64') !== value) problems.push({ key, issue: bytes ? 'modified' : 'missing' });
  }
  return { state, data, problems };
}

function applyEntry(paths, entry, reverse) {
  const file = location(paths, entry.key);
  const from = reverse ? entry.after : entry.before;
  const to = reverse ? entry.before : entry.after;
  const actual = read(file)?.toString('base64') ?? null;
  if (actual === to) return;
  if (actual !== from) throw new Error('Concurrent edit preserved at ' + file);
  if (to === null) fs.unlinkSync(file);
  else atomic(file, Buffer.from(to, 'base64'));
}

export function recover(paths) {
  const pending = readJson(paths.journal);
  if (!pending) return false;
  if (readJson(paths.state)?.transaction !== pending.id) {
    for (const change of pending.changes.reverse()) applyEntry(paths, change, true);
  }
  fs.unlinkSync(paths.journal);
  return true;
}

function rollbackHistory(paths, old, current, next) {
  // Older CLIs validate the previous selection on every status check. Keep their
  // rollback slot empty when restoring plugins from a snapshot with new targets.
  const same = current === old.current;
  const previous = same ? old.previous : old.current;
  const hideSkills = same
    ? !!old.previousSkills
    : !paths.project && old.targets?.some(isPortable) && !next?.targets.some(isPortable);
  return hideSkills ? { previous: null, previousSkills: previous } : { previous };
}

function commit(paths, old, next, changes) {
  const id = randomUUID();
  const content = next ? json(next) : null;
  const current = content ? digest(content) : null;
  if (current) atomic(snapshotPath(paths, current), content);
  const pending = json({ id, changes });
  if (changes.some((c) => c.before !== null)) atomic(safe(paths.dir, 'backups/' + id + '.json'), pending);
  atomic(paths.journal, pending);
  try {
    for (const entry of changes) applyEntry(paths, entry, false);
    for (const entry of changes) {
      if ((read(location(paths, entry.key))?.toString('base64') ?? null) !== entry.after)
        throw new Error('Write validation failed');
    }
    const history = rollbackHistory(paths, old, current, next);
    const checksums = Object.fromEntries(
      Object.entries(next?.files ?? {}).map(([key, bytes]) => [key, digest(Buffer.from(bytes, 'base64'))]),
    );
    const record = {
      version: next?.version ?? null,
      source: next?.source ?? null,
      targets: next?.targets ?? [],
      files: changes.length,
      time: new Date().toISOString(),
    };
    atomic(safe(paths.dir, 'logs/' + id + '.json'), json(record));
    atomic(paths.state, json({ current, ...history, transaction: id, ...record, checksums }));
  } catch (error) {
    recover(paths);
    throw error;
  }
  fs.unlinkSync(paths.journal);
}

function plan(paths, old, next, options) {
  const changes = [],
    preserved = [];
  const before = old?.files ?? {},
    after = next?.files ?? {};
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const actual = read(location(paths, key))?.toString('base64') ?? null;
    const wanted = after[key] ?? null;
    if (actual !== null && !Object.hasOwn(before, key) && !(options.migrate && actual === wanted)) {
      throw new Error('Refusing unmanaged file ' + key + '. Use migrate for matching copies.');
    }
    if (actual === wanted) continue;
    if (actual !== null && actual !== before[key]) {
      if (wanted === null) {
        preserved.push(key);
        continue;
      }
      if (!options.replace)
        throw new Error('Locally modified file ' + key + '. Review before repair --replace-modified.');
    }
    changes.push({ key, before: actual, after: wanted });
  }
  return { changes, preserved };
}

export function activate(paths, prior, next, options) {
  const { changes, preserved } = plan(paths, prior.data, next, options);
  const summary = {
    version: next?.version ?? null,
    targets: next?.targets ?? [],
    dryRun: options.dryRun,
    changes: changes.map((c) => c.key),
    preserved,
  };
  if (options.dryRun) return summary;
  const nextId = next ? digest(json(next)) : null;
  if (!changes.length && nextId === prior.state.current) return summary;
  commit(paths, prior.state, next, changes);
  return summary;
}
