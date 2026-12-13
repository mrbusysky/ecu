import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../.tools/', import.meta.url));
const pins = JSON.parse(fs.readFileSync(new URL('tools.json', import.meta.url), 'utf8'));
const platform = process.platform + '-' + process.arch;
const tar =
  process.platform === 'win32' ? path.join(process.env.SystemRoot, 'System32', 'tar.exe') : '/usr/bin/tar';

// Fetch only the checksummed official releases. No global installs or profile changes.
async function install(name, { base, files }) {
  const pin = files.all ?? files[platform];
  if (!pin) throw new Error('No ' + name + ' pin for ' + platform);
  const [file, sha] = pin;
  if (!/^[a-f0-9]{64}$/.test(sha) || path.basename(file) !== file) throw new Error('Invalid pin for ' + name);
  const res = await fetch(base + file, { signal: AbortSignal.timeout(120000) });
  if (!res.ok) throw new Error(name + ' download failed ' + res.status);
  const bytes = Buffer.from(await res.arrayBuffer());
  if (createHash('sha256').update(bytes).digest('hex') !== sha) throw new Error(name + ' checksum mismatch');
  const tmp = fs.mkdtempSync(path.join(dir, 'setup-'));
  const target = path.join(dir, name + '-' + sha);
  try {
    if (name === 'shfmt')
      fs.writeFileSync(path.join(tmp, process.platform === 'win32' ? 'shfmt.exe' : 'shfmt'), bytes, {
        mode: 0o755,
      });
    else {
      const archive = path.join(tmp, file);
      fs.writeFileSync(archive, bytes);
      const zip = process.platform !== 'win32' && /\.(?:zip|nupkg)$/.test(file);
      const out = spawnSync(
        zip ? '/usr/bin/unzip' : tar,
        zip ? ['-q', archive, '-d', tmp] : ['-xf', archive, '-C', tmp],
        { windowsHide: true, encoding: 'utf8' },
      );
      if (out.status !== 0)
        throw new Error(
          'Cannot extract ' + file + ' with ' + (zip ? 'unzip' : tar) + ' ' + (out.stderr ?? out.error),
        );
      fs.unlinkSync(archive);
    }
    if (!fs.existsSync(target)) fs.renameSync(tmp, target);
    process.stdout.write(name + ' verified\n');
  } finally {
    fs.rmSync(tmp, { force: true, recursive: true });
  }
}
const requested = process.argv.slice(2);
const tools = requested.length ? [...new Set(requested)] : Object.keys(pins);
for (const name of tools) {
  if (!Object.hasOwn(pins, name)) throw new Error('Unknown quality tool ' + name);
}
fs.mkdirSync(dir, { recursive: true });
for (const name of tools) await install(name, pins[name]);
