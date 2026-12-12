import fs from 'node:fs';
import { archiveName } from './metadata.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest, readJson } from '../cli/files.mjs';
import { PACKAGE, REPO, version } from '../cli/version.mjs';

const api = 'https://api.github.com/repos/' + REPO + '/releases';
const registry = 'https://registry.npmjs.org/' + PACKAGE.replace('/', '%2f');
const options = { redirect: 'error' };

async function request(url, method = 'GET', data, optional = false) {
  const headers = { Authorization: 'Bearer ' + process.env.GH_TOKEN, Accept: 'application/vnd.github+json' };
  const binary = Buffer.isBuffer(data);
  if (data) headers['Content-Type'] = binary ? 'application/octet-stream' : 'application/json';
  const res = await fetch(url, {
    ...options,
    method,
    headers,
    body: binary ? data : JSON.stringify(data),
    signal: AbortSignal.timeout(30000),
  });
  if (optional && res.status === 404) return null;
  if (!res.ok) throw new Error('GitHub release operation failed ' + res.status);
  return res.json();
}

function matchesRelease(release, v) {
  return (
    release?.tag_name === 'v' + v &&
    !release.draft &&
    !release.prerelease &&
    release.assets?.some((a) => a.name === archiveName(v)) &&
    release.assets.some((a) => a.name === 'SHA256SUMS')
  );
}

export function consistent(release, meta) {
  if (!release && !meta) return 'No public stable release yet';
  if (!release && meta?.name === PACKAGE && !meta['dist-tags']?.latest) return 'Only prereleases available';
  const v = version(meta?.['dist-tags']?.latest);
  const entry = meta.versions?.[v];
  if (
    v.includes('-') ||
    meta.name !== PACKAGE ||
    !matchesRelease(release, v) ||
    !entry?.dist?.integrity ||
    Object.keys(entry.dependencies ?? {}).length
  )
    throw new Error('Review the published release and npm metadata');
  return v;
}

export function githubHealth(release, sums) {
  const v = version(release.tag_name.slice(1));
  if (v.includes('-') || !matchesRelease(release, v)) throw new Error('Incomplete stable release');
  const name = archiveName(v);
  const hash = release.assets.find((a) => a.name === name).digest;
  const manifest = release.assets.find((a) => a.name === 'SHA256SUMS');
  if (
    !/^sha256:[a-f0-9]{64}$/.test(hash) ||
    manifest.digest !== 'sha256:' + digest(sums) ||
    sums.toString('utf8') !== hash.slice(7) + '  ' + name + '\n'
  )
    throw new Error('Release asset digest mismatch');
  return v;
}

async function monitorGitHub() {
  const release = await request(api + '/latest', 'GET', undefined, true);
  if (!release) return process.stdout.write('No public stable release yet\n');
  const manifest = release.assets.find((a) => a.name === 'SHA256SUMS');
  if (!manifest) throw new Error('Missing checksums');
  const result = await fetch(
    'https://github.com/' + REPO + '/releases/download/' + encodeURIComponent(release.tag_name) + '/SHA256SUMS',
    { signal: AbortSignal.timeout(15000) },
  );
  if (!result.ok) throw new Error('Unable to fetch published checksums');
  process.stdout.write(githubHealth(release, Buffer.from(await result.arrayBuffer())) + '\n');
}

async function monitor() {
  const release = await request(api + '/latest', 'GET', undefined, true);
  const res = await fetch(registry, { ...options, signal: AbortSignal.timeout(15000) });
  if (!res.ok && res.status !== 404) throw new Error('npm unavailable ' + res.status);
  const meta = res.ok ? await res.json() : null;
  const result = consistent(release, meta);
  if (release) {
    const file = archiveName(result);
    const asset = release.assets.find((a) => a.name === file);
    const pkg = await fetch('https://registry.npmjs.org/' + PACKAGE + '/-/' + file, {
      ...options,
      signal: AbortSignal.timeout(30000),
    });
    if (!pkg.ok || asset.digest !== 'sha256:' + digest(Buffer.from(await pkg.arrayBuffer())))
      throw new Error('Published archives differ');
  }
  process.stdout.write(result + '\n');
}

export async function publish(v, send = request, root = process.cwd()) {
  const tag = 'v' + version(v);
  const notes = fs.readFileSync(path.join(root, 'docs/releases', v + '.md'), 'utf8').replaceAll('\r\n', '\n');
  const heading = '# ECU ' + v + '\n\n';
  const body = notes.startsWith(heading) ? notes.slice(heading.length) : notes;
  const published = await send(api + '/tags/' + tag, 'GET', undefined, true);
  const candidate = published ?? (await send(api + '?per_page=100')).find((r) => r.tag_name === tag);
  if (candidate) {
    // Older releases included the standalone Markdown heading in the published body.
    const existing = candidate.body?.replaceAll('\r\n', '\n').trim();
    if (![body.trim(), notes.trim()].includes(existing) || candidate.prerelease !== v.includes('-'))
      throw new Error('Existing release differs from reviewed notes');
  }
  const release =
    candidate ??
    (await send(api, 'POST', { tag_name: tag, name: tag, body, draft: true, prerelease: v.includes('-') }));
  const url = api + '/' + release.id;
  for (const file of [archiveName(v), 'SHA256SUMS']) {
    const bytes = fs.readFileSync(path.join(root, 'dist', file));
    const existing = release.assets.find((a) => a.name === file);
    const hash = 'sha256:' + digest(bytes);
    if (existing) {
      if (existing.digest !== hash) throw new Error('Existing release asset differs ' + file);
      continue;
    }
    if (!release.draft) throw new Error('Published release missing ' + file);
    const upload =
      'https://uploads.github.com/repos/' +
      REPO +
      '/releases/' +
      release.id +
      '/assets?name=' +
      encodeURIComponent(file);
    const saved = await send(upload, 'POST', bytes);
    if (saved.digest !== hash) throw new Error('Uploaded release asset differs ' + file);
  }
  if (release.draft) await send(url, 'PATCH', { draft: false, make_latest: v.includes('-') ? 'false' : 'true' });
}

async function announce(v) {
  const endpoint = process.env.ECU_DISCORD_WEBHOOK;
  if (!endpoint) throw new Error('Configure ECU_DISCORD_WEBHOOK or deselect announcement');
  const link = new URL(endpoint);
  if (link.origin !== 'https://discord.com' || !link.pathname.startsWith('/api/webhooks/'))
    throw new Error('Invalid announcement destination');
  const res = await fetch(link, {
    ...options,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      content: 'ECU ' + v + ' is available at https://github.com/' + REPO + '/releases/tag/v' + v,
      allowed_mentions: { parse: [] },
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error('Announcement failed ' + res.status);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2];
  const v = version(readJson('package.json').version);
  if (mode === 'monitor') await monitor();
  else if (mode === 'monitor-github') await monitorGitHub();
  else {
    if (
      process.env.GITHUB_ACTIONS !== 'true' ||
      process.env.GITHUB_REPOSITORY !== REPO ||
      process.env.GITHUB_REF !== 'refs/heads/main' ||
      process.env.RELEASE_TAG !== 'v' + v
    )
      throw new Error('Use the approved release workflow');
    if (mode === 'announce') await announce(v);
    else if (mode === undefined) await publish(v);
    else throw new Error('Unknown mode');
  }
}
