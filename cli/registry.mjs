import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readJson, snapshot, sourceVersion } from './files.mjs';
import { PACKAGE, version } from './version.mjs';
import { findOnPath } from '../scripts/lib/which.mjs';
import { registry } from '../hooks/scripts/lib/update-check.mjs';
export { lookup, notice, releaseInfo, settings } from '../hooks/scripts/lib/update-check.mjs';

export function npmCommand() {
  const bundled = path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');
  const cli = process.env.npm_execpath;
  if (cli && path.isAbsolute(cli) && path.basename(cli) === 'npm-cli.js') return [process.execPath, cli];
  if (fs.existsSync(bundled)) return [process.execPath, bundled];
  const npm = findOnPath('npm');
  if (!npm) throw new Error('npm CLI unavailable. Run a pinned npx version with --offline.');
  return [npm];
}

// Unpack a verified, dependency-free tarball with npm lifecycle scripts disabled.
export function fromArchive(bytes, integrity, v, selected, native) {
  const hash = 'sha512-' + createHash('sha512').update(bytes).digest('base64');
  if (integrity !== hash) throw new Error('Package integrity mismatch');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ecu unpack '));
  try {
    fs.writeFileSync(path.join(tmp, 'ecu.tgz'), bytes);
    fs.writeFileSync(path.join(tmp, 'package.json'), '{"private":true}');
    const [node, ...args] = npmCommand();
    const result = spawnSync(
      node,
      [
        ...args,
        'install',
        './ecu.tgz',
        '--offline',
        '--ignore-scripts',
        '--no-audit',
        '--no-fund',
        '--no-bin-links',
        '--no-save',
        '--no-package-lock',
        '--prefix',
        tmp,
      ],
      {
        cwd: tmp,
        env: { ...process.env, npm_config_cache: path.join(tmp, 'npm-cache') },
        timeout: 60000,
        windowsHide: true,
        encoding: 'utf8',
      },
    );
    if (result.status !== 0) throw new Error('Could not unpack verified ECU archive. Check npm and disk space.');
    const root = path.join(tmp, 'node_modules', PACKAGE);
    if (readJson(path.join(root, 'package.json')).name !== PACKAGE || sourceVersion(root) !== v) {
      throw new Error('Wrong package version');
    }
    return snapshot(root, selected, native);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 4 });
  }
}
export async function download(v, selected, fetcher = fetch, native) {
  const url = registry + '/' + version(v);
  const res = await fetcher(url, { signal: AbortSignal.timeout(5000), redirect: 'error' });
  if (!res.ok) throw new Error('Registry version unavailable');
  const meta = await res.json();
  const expected = 'https://registry.npmjs.org/' + PACKAGE + '/-/ecu-' + v + '.tgz';
  if (meta.version !== v || meta.name !== PACKAGE || meta.dist?.tarball !== expected)
    throw new Error('Invalid release metadata');
  const archive = await fetcher(expected, { signal: AbortSignal.timeout(20000), redirect: 'error' });
  if (!archive.ok) throw new Error('Download failed');
  return fromArchive(Buffer.from(await archive.arrayBuffer()), meta.dist.integrity, v, selected, native);
}
