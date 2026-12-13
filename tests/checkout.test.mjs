import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeTempDir, removeDir } from './helpers.mjs';
import { portable, skillDir } from '../cli/targets.mjs';
import { distribution, payload, snapshot } from '../cli/files.mjs';
import { checkoutFiles } from '../scripts/lib/targets/checkout.mjs';
import { parseFrontmatter } from '../scripts/lib/targets/text.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const build = (dir) =>
  spawnSync(process.execPath, [path.join(root, 'scripts/build-targets.mjs'), '--out', dir], { encoding: 'utf8' });
function fixture(t) {
  const dir = makeTempDir('ecu checkout ');
  t.after(() => removeDir(dir));
  return dir;
}

test('every portable target has a setup skill with a dry run and no active hooks in Git', () => {
  const files = checkoutFiles();
  const skills = files.filter((f) => f.path.endsWith('/SKILL.md'));
  const targets = [];
  assert.equal(new Set(files.map((f) => f.path)).size, files.length);
  for (const file of skills) {
    const { data, body } = parseFrontmatter(file.content);
    assert.equal(data.name, file.path.split('/').at(-2));
    assert.ok(data.description);
    assert.ok(!file.path.startsWith('skills/'));
    for (const [, id] of body.matchAll(
      /node cli\/ecu\.mjs install --target ([\w-]+) --project "path\/to\/project" --offline --dry-run/g,
    )) {
      targets.push(id);
      const dir = id === 'openclaw' ? '.agents/skills' : skillDir(id, true);
      assert.ok(file.path.startsWith(dir + '/'), id);
    }
  }
  assert.deepEqual(targets.sort(), [...portable].sort());
  for (const file of files.filter((f) => f.path.endsWith('.json'))) {
    const manifest = JSON.parse(file.content);
    assert.equal(manifest.name, 'ecu-checkout');
    assert.doesNotMatch(file.content, /"command"/);
    const folder = file.path.replace(/(?:\.[\w-]+-plugin\/)?[\w.]+\.json$/, '');
    assert.ok(
      skills.some((f) => f.path.startsWith(path.posix.join(folder, manifest.skills))),
      file.path,
    );
  }
  const shipped = new Set(payload(root, true));
  assert.deepEqual(
    files.filter((f) => shipped.has(f.path)),
    [],
  );
});

test('rebuilding is idempotent and respects unrelated files and unmanaged setup paths', (t) => {
  const dir = fixture(t);
  const skill = checkoutFiles().find((f) => f.path.endsWith('/SKILL.md'));
  const file = path.join(dir, skill.path);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, 'mine');
  const refused = build(dir);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /Refusing unmanaged file/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'mine');
  assert.ok(!fs.existsSync(path.join(dir, '.codex-build')));
  fs.unlinkSync(file);
  const first = build(dir);
  assert.equal(first.status, 0, first.stderr);
  const keep = path.join(dir, '.codex-plugin/notes.md');
  fs.writeFileSync(keep, 'mine');
  const second = build(dir);
  assert.equal(second.status, 0, second.stderr);
  assert.equal(JSON.parse(second.stdout).checkout.changed, 0);
  assert.equal(fs.readFileSync(keep, 'utf8'), 'mine');
});

test('clean checkout installs and packaging ignore stale local Codex output', (t) => {
  const dir = fixture(t);
  for (const name of payload(root, true)) fs.cpSync(path.join(root, name), path.join(dir, name));
  const buildDir = path.join(dir, '.codex-build');
  const files = snapshot(dir, ['codex']).files;
  const doctor = '.codex-build/skills/doctor/SKILL.md';
  assert.ok(files['current/' + doctor]);
  assert.ok(!fs.existsSync(buildDir));
  fs.mkdirSync(path.dirname(path.join(dir, doctor)), { recursive: true });
  fs.writeFileSync(path.join(dir, doctor), 'stale');
  fs.writeFileSync(path.join(buildDir, 'extra.md'), 'local');
  const packed = new Map(distribution(dir, payload(dir, true)));
  assert.equal(packed.get(doctor).toString('base64'), files['current/' + doctor]);
  assert.ok(!packed.has('.codex-build/extra.md'));
  assert.deepEqual(snapshot(dir, ['codex']).files, files);
  assert.equal(fs.readFileSync(path.join(dir, doctor), 'utf8'), 'stale');
});
