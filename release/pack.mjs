import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { atomic, digest, distribution, json, payload, readJson, safe } from '../cli/files.mjs';
import { PACKAGE, REPO } from '../cli/version.mjs';
import { npmCommand } from '../cli/registry.mjs';
import { antigravityFiles } from '../scripts/lib/targets/antigravity.mjs';
import { archiveName, check } from './metadata.mjs';

export function releaseManifest(root) {
  const { version, license } = readJson(path.join(root, 'package.json'));
  return {
    name: PACKAGE,
    version,
    license,
    type: 'module',
    description:
      'Unreal Engine 5.9 C++ workflows for coding agents with managed plugins, portable Agent Skills and optional project hooks.',
    engines: { node: '>=22' },
    repository: { type: 'git', url: 'git+https://github.com/' + REPO + '.git' },
    bin: { ecu: 'cli/ecu.mjs' },
    publishConfig: { access: 'public' },
  };
}

// The archive omits translated guides, artwork and contributor instructions.
// Keep checkout links local and pin only these archive references to the release.
export function releaseReadme(text, v) {
  const base = `https://github.com/${REPO}/blob/v${v}/`;
  return text
    .replace(/href="(docs\/[a-zA-Z-]+\/README\.md)"/g, `href="${base}$1"`)
    .replaceAll('](CONTRIBUTING.md', `](${base}CONTRIBUTING.md`)
    .replaceAll(
      'src="docs/ecu-overview.svg"',
      `src="https://raw.githubusercontent.com/${REPO}/v${v}/docs/ecu-overview.svg"`,
    );
}

function packFiles(dir, dest, expected) {
  const [cmd, ...args] = npmCommand();
  const r = spawnSync(cmd, [...args, 'pack', '--json', '--ignore-scripts', '--pack-destination', dest], {
    cwd: dir,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 60000,
  });
  if (r.status !== 0) throw new Error(r.stderr || 'npm pack failed');
  const response = JSON.parse(r.stdout);
  const item = Array.isArray(response) ? response[0] : response.filename ? response : Object.values(response)[0];
  const names = item.files.map((f) => f.path).sort();
  if (!names.includes('cli/ecu.mjs') || json(names) !== json(expected))
    throw new Error('Unexpected packed inventory');
  return item.filename;
}

export function pack(root, out) {
  const v = check(root);
  const agy = antigravityFiles(root).find((f) => f.path === 'plugin.json');
  if (JSON.parse(agy.content).version !== v) throw new Error('Antigravity version drift');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ecu pack '));
  const dir = path.join(temp, 'package');
  const dest = path.resolve(out);
  try {
    const files = [];
    for (const [name, bytes] of distribution(root, payload(root, true))) {
      const file = safe(dir, name);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const data = name === 'README.md' ? releaseReadme(bytes.toString('utf8'), v) : bytes;
      fs.writeFileSync(file, data, { flag: 'wx' });
      files.push(name);
    }
    files.sort();
    if (files.some((f) => /(^|\/)(?:tests|quality|release|\.github|\.tools|node_modules|coverage)\//.test(f)))
      throw new Error('Development files in archive');
    fs.writeFileSync(path.join(dir, 'package.json'), json(releaseManifest(root)));
    for (const name of ['cli/ecu.mjs', 'install.sh']) fs.chmodSync(path.join(dir, name), 0o755);
    if (!files.includes('install.ps1')) throw new Error('Missing PowerShell installer');
    // npm derives its filename from the package scope. Only expose the ECU name in dist.
    const packed = packFiles(dir, temp, files);
    const expected = PACKAGE.slice(1).replace('/', '-') + '-' + v + '.tgz';
    if (packed !== expected) throw new Error('Unexpected package name');
    const bytes = fs.readFileSync(path.join(temp, packed));
    const file = archiveName(v);
    const hash = digest(bytes);
    atomic(path.join(dest, file), bytes);
    atomic(path.join(dest, 'SHA256SUMS'), hash + '  ' + file + '\n');
    return { version: v, file, hash, files: files.length };
  } finally {
    fs.rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.stdout.write(json(pack(process.cwd(), process.argv[2] ?? 'dist')));
}
