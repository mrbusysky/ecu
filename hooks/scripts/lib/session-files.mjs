/**
 * Remembers each C++ and module file (Build.cs, .uplugin, .uproject) as it was just before Claude
 * first edited it in a session, so the Stop hook can check only what changed since, never the
 * user's own earlier work. Snapshots live in
 * the plugin's data folder (CLAUDE_PLUGIN_DATA, else a private folder in the home directory), one
 * folder per session, pruned after 7 days. Each file gets its own entry, so parallel edits are safe.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TRACKED_FILE = /\.(h|hpp|cpp|inl|build\.cs|uplugin|uproject)$/i;
const MAX_SNAPSHOT_BYTES = 2 * 1024 * 1024;
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const PRIVATE_DIR_MODE = 0o700;

export function dataDirOf(env = process.env) {
  return env.CLAUDE_PLUGIN_DATA || path.join(os.homedir(), '.ecu');
}

function sessionDir(dataDir, sessionId) {
  const safe = String(sessionId ?? '').replace(/[^A-Za-z0-9_-]/g, '') || 'unknown';
  return path.join(dataDir, 'sessions', safe);
}

function readText(file) {
  try {
    if (fs.statSync(file).size > MAX_SNAPSHOT_BYTES) return null;
    return fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  } catch {
    return null;
  }
}

/** Saves the file as it is now, the first time a session edits it. C++ and module files only. */
export function snapshotBeforeEdit({ dataDir, sessionId, file }) {
  const target = path.resolve(file);
  if (!TRACKED_FILE.test(target)) return;
  const dir = sessionDir(dataDir, sessionId);
  const id = crypto.createHash('sha1').update(target).digest('hex');
  if (fs.existsSync(path.join(dir, `${id}.json`))) return;
  const content = fs.existsSync(target) ? readText(target) : '';
  if (content === null) return;
  fs.mkdirSync(dir, { recursive: true, mode: PRIVATE_DIR_MODE });
  fs.writeFileSync(path.join(dir, `${id}.orig`), content, { mode: 0o600 });
  fs.writeFileSync(path.join(dir, `${id}.json`), JSON.stringify({ file: target }), { mode: 0o600 });
}

/** Compares lines ignoring indentation and runs of spaces, so a reformatted old line isn't "added". */
function normalized(line) {
  return line.trim().replace(/\s+/g, ' ');
}

/** Lines in `now` that weren't in `before` (by content, counting repeats), with their line numbers. */
function addedLines(before, now) {
  const remaining = new Map();
  for (const line of before.split(/\r?\n/).map(normalized)) remaining.set(line, (remaining.get(line) ?? 0) + 1);
  const result = [];
  now.split(/\r?\n/).forEach((text, i) => {
    const key = normalized(text);
    const left = remaining.get(key) ?? 0;
    if (left > 0) remaining.set(key, left - 1);
    else if (key !== '') result.push({ line: i + 1, text });
  });
  return result;
}

function entries(dir) {
  try {
    return fs.readdirSync(dir).filter((name) => name.endsWith('.json'));
  } catch {
    return [];
  }
}

/** [{ file, before, now, added }] for every tracked file this session edited, with the lines added since. */
export function sessionFiles({ dataDir, sessionId }) {
  const dir = sessionDir(dataDir, sessionId);
  const result = [];
  for (const name of entries(dir)) {
    let file;
    try {
      file = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')).file;
    } catch {
      continue;
    }
    const now = readText(file);
    const before = readText(path.join(dir, name.replace(/\.json$/, '.orig')));
    if (now === null || before === null) continue;
    result.push({ file, before, now, added: addedLines(before, now) });
  }
  return result;
}

/** { file: [{ line, text }] } for lines added to each file since this session first edited it. */
export function addedLinesSince({ dataDir, sessionId }) {
  const result = {};
  for (const { file, added } of sessionFiles({ dataDir, sessionId })) {
    if (added.length > 0) result[file] = added;
  }
  return result;
}

const HOST_FILE = 'host.state';

/** Remembers, for the rest of the session, whether it runs inside the Unreal Editor. */
export function writeSessionHost({ dataDir, sessionId, inEditor }) {
  const dir = sessionDir(dataDir, sessionId);
  fs.mkdirSync(dir, { recursive: true, mode: PRIVATE_DIR_MODE });
  fs.writeFileSync(path.join(dir, HOST_FILE), inEditor ? 'in-editor' : 'terminal', { mode: 0o600 });
}

/** True or false as written at session start, or null when unknown. */
export function readSessionHost({ dataDir, sessionId }) {
  try {
    const value = fs.readFileSync(path.join(sessionDir(dataDir, sessionId), HOST_FILE), 'utf8');
    return value === 'in-editor' ? true : value === 'terminal' ? false : null;
  } catch {
    return null;
  }
}

/** Deletes session folders older than 7 days. Never throws. */
export function pruneOldSessions(dataDir, now = Date.now()) {
  const root = path.join(dataDir, 'sessions');
  try {
    for (const name of fs.readdirSync(root)) {
      const dir = path.join(root, name);
      if (now - fs.statSync(dir).mtimeMs > MAX_AGE_MS) fs.rmSync(dir, { recursive: true, force: true });
    }
  } catch {
    // Nothing to prune.
  }
}
