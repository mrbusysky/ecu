import fs from 'node:fs';
import { archiveName } from './metadata.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readJson, digest } from '../cli/files.mjs';
import { newer, version, REPO, PACKAGE } from '../cli/version.mjs';

export function validateGate({ tag, version: v, main, sha, verified, tagSha, ci }) {
  if (
    tag !== 'v' + version(v) ||
    !/^[a-f0-9]{40}$/.test(sha) ||
    main !== sha ||
    verified !== true ||
    tagSha !== sha
  ) {
    throw new Error('Expected a verified annotated version tag on the current main commit');
  }
  validateCI(sha, ci);
  return true;
}
function validateCI(sha, ci, branch = 'main') {
  if (
    ci?.head_sha !== sha ||
    ci.head_branch !== branch ||
    ci.event !== 'push' ||
    ci.path !== '.github/workflows/ci.yml' ||
    ci.conclusion !== 'success'
  ) {
    throw new Error('Wait for ' + branch + ' CI to pass for this exact commit');
  }
}
async function latestCI(sha, api, branch = 'main') {
  const runs = await api('actions/workflows/ci.yml/runs?event=push&branch=' + branch + '&head_sha=' + sha);
  const ci = runs.workflow_runs.sort((a, b) => b.run_number - a.run_number)[0];
  return ci;
}
// An older success cannot stand in for a newer pending or failed run of the same commit.
export async function currentRun(sha, api) {
  const ci = await latestCI(sha, api);
  validateCI(sha, ci);
  return ci;
}
export async function requireCI(sha, api) {
  await currentRun(sha, api);
}
export async function requireDevCI(sha, api) {
  validateCI(sha, await latestCI(sha, api, 'dev'), 'dev');
}
// A push has no PR payload. Identify the exact merge, regardless of title or actor.
export async function mergedPull(revision, branch, api = github) {
  if (!/^[a-f0-9]{40}$/.test(revision)) throw new Error('Invalid merge revision');
  const pulls = await api('commits/' + revision + '/pulls?per_page=100');
  const matches = pulls.filter(
    (pr) =>
      pr.merged_at &&
      pr.merge_commit_sha === revision &&
      pr.base?.repo?.full_name === REPO &&
      pr.base.ref === branch,
  );
  const [pr] = matches;
  if (matches.length !== 1 || !pr.head?.ref || !pr.head.repo?.full_name)
    throw new Error('Cannot identify the merged ' + branch + ' PR. Retry when GitHub shows the merge.');
  return pr;
}
export function registryState(status, meta, integrity) {
  if (status === 404) return 'publish';
  if (status === 200 && meta?.dist?.integrity === integrity) return 'resume';
  throw new Error('Cannot confirm registry state or package integrity');
}

export async function github(route, optional = false) {
  const result = await fetch('https://api.github.com/repos/' + REPO + '/' + route, {
    headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN },
    signal: AbortSignal.timeout(12000),
    redirect: 'error',
  });
  if (optional && result.status === 404) return null;
  if (!result.ok) throw new Error(route + ' failed with ' + result.status);
  return result.json();
}
export async function verify(v, api = github, env = process.env, root = process.cwd()) {
  const { RELEASE_TAG: tag, GITHUB_SHA: sha, GITHUB_REF: ref, GITHUB_REPOSITORY: repo } = env;
  if (ref !== 'refs/heads/main' || repo !== REPO || tag !== 'v' + v)
    throw new Error('Dispatch from main with its exact version tag');
  const { object } = await api('git/ref/tags/' + tag);
  if (object.type !== 'tag') throw new Error('A signed annotated tag is required');
  const signed = await api('git/tags/' + object.sha);
  const main = (await api('branches/main')).commit.sha;
  const ci = await latestCI(sha, api);
  validateGate({
    tag,
    version: v,
    main,
    sha,
    verified: signed.verification.verified && signed.tag === tag && signed.object.type === 'commit',
    tagSha: signed.object.sha,
    ci,
  });
  reviewNotes(root, v);
}
export function reviewNotes(root, v) {
  const notes = fs.readFileSync(path.join(root, 'docs/releases', v + '.md'), 'utf8');
  if (!notes.startsWith('# ECU ' + v + '\n') || !notes.includes('\n- '))
    throw new Error('Review release notes first');
}

const channelFor = (v) => (v.includes('-') ? 'next' : 'latest');

async function readChannel(fetcher) {
  const res = await fetcher('https://registry.npmjs.org/' + PACKAGE.replace('/', '%2f'), {
    signal: AbortSignal.timeout(10000),
    cache: 'no-store',
  });
  // Only a package that may not exist yet can report 404 as an unused channel.
  if (res.status === 404) return 'absent';
  const tags = res.ok ? (await res.json())['dist-tags'] : null;
  if (!tags) throw new Error('npm channel lookup failed');
  return tags;
}

// While waiting, an unreadable channel is unknown and can be read again. A newer release always stops.
async function channelState(v, wait, fetcher) {
  let tags;
  try {
    tags = await readChannel(fetcher);
  } catch (error) {
    if (!wait) throw error;
    return 'unknown';
  }
  if (tags === 'absent') return wait ? 'unknown' : 'resume';
  const current = tags[channelFor(v)];
  if (current && newer(current, v)) throw new Error('Refusing to overwrite newer release');
  return current === v ? 'current' : 'resume';
}

// npm can serve the package document from a cache for five minutes. Wait longer than that.
const attempts = 40;
const pause = () => new Promise((resolve) => setTimeout(resolve, 10000));

export async function channel(v, tag, wait = false, fetcher = fetch) {
  if (tag !== channelFor(v)) throw new Error('Unexpected release channel');
  for (let i = 0; i < (wait ? attempts : 1); i++) {
    const state = await channelState(v, wait, fetcher);
    if (!wait || state === 'current') return;
    await pause();
  }
  throw new Error('Verify npm channel before retrying');
}

// While waiting, a failed read can be tried again. Different bytes always stop.
async function versionState(v, wait, integrity, fetcher) {
  let status, meta;
  try {
    const res = await fetcher('https://registry.npmjs.org/' + PACKAGE.replace('/', '%2f') + '/' + v, {
      signal: AbortSignal.timeout(10000),
      cache: 'no-store',
    });
    status = res.status;
    meta = res.ok ? await res.json() : null;
  } catch (error) {
    if (!wait) throw error;
    return 'unknown';
  }
  if (wait && (status === 429 || status >= 500)) return 'unknown';
  return registryState(status, meta, integrity);
}

// Without waiting: publish or resume. After waiting: resume or current, from a second channel read.
export async function registry(v, wait, dir = 'dist', expected = process.env.ARCHIVE_SHA, fetcher = fetch) {
  const name = archiveName(v);
  const bytes = fs.readFileSync(path.join(dir, name));
  const hash = digest(bytes);
  if (expected !== hash) throw new Error('Unexpected archive digest');
  const integrity = 'sha512-' + createHash('sha512').update(bytes).digest('base64');
  for (let i = 0; i < (wait ? attempts : 1); i++) {
    const action = await versionState(v, wait, integrity, fetcher);
    if (!wait) return action;
    const state = action === 'resume' ? await channelState(v, true, fetcher) : 'unknown';
    if (state !== 'unknown') return state;
    await pause();
  }
  throw new Error('Timed out waiting for npm. Re-run with the same reviewed tag.');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const v = version(readJson('package.json').version);
  if (process.argv[2] === 'channel') await channel(v, process.argv[3], true);
  else if (process.argv[2] === 'registry') {
    if (process.argv[3] !== 'wait') await channel(v, channelFor(v));
    process.stdout.write(await registry(v, process.argv[3] === 'wait'));
  } else await verify(v);
}
