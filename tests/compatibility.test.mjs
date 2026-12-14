import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { antigravityFiles } from '../scripts/lib/targets/antigravity.mjs';
import { codexBuild } from '../scripts/lib/targets/codex.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (name) => fs.readFileSync(root + name, 'utf8');

test('the compatibility matrix covers every distributed skill and each client-specific exception', () => {
  const source = fs.readdirSync(root + 'skills');
  const codex = codexBuild(root).filter((f) => f.path.endsWith('/SKILL.md')).map((f) => f.path.split('/').at(-2));
  const agy = antigravityFiles(root).flatMap(({ path }) => {
    const match = /^skills\/ecu-([^/]+)\/SKILL.md$/.exec(path);
    return match ? [match[1]] : [];
  });
  const rows = read('COMPATIBILITY.md').split('\n').filter((line) => line.startsWith('| ['))
    .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));
  const expected = [...new Set([...source, ...codex, ...agy])].sort();
  const names = rows.map(([link]) => /^\[([\w-]+)\]\(/.exec(link)?.[1]);
  assert.deepEqual(names, expected, 'one row per skill, sorted by name');
  for (const [i, [link, claude, cx, ag, win, linux, mac, ue]] of rows.entries()) {
    const name = names[i];
    const file = name === 'install-agents' ? 'scripts/install-codex-agents.mjs' : 'skills/' + name + '/SKILL.md';
    assert.equal(link, '[' + name + '](' + file + ')');
    assert.ok(fs.existsSync(root + file), file);
    assert.deepEqual([claude, cx, ag], [source, codex, agy].map((list) => list.includes(name) ? 'Yes' : '—'), name);
    for (const status of [win, linux, mac, ue]) {
      assert.ok(['Pending', 'Helper', 'Build', 'Headless', 'Preview', 'Fixture', 'N/A'].includes(status), name);
    }
  }
});

test('CI covers both Node versions and the installed archive with one macOS allocation', () => {
  const ci = read('.github/workflows/ci.yml');
  const pkg = read('.github/workflows/package.yml');
  const mac = pkg.split('\n  macos:')[1].split('\n  lifecycle:')[0];
  for (const workflow of [ci, pkg]) {
    assert.match(workflow, /os: \[ubuntu-latest, windows-latest\]/);
    assert.doesNotMatch(workflow, /os: \[.*macos/);
  }
  assert.match(ci, /node: \[22, 24\]/);
  assert.match(ci, /macos-tests: .*needs.sync.outputs.reuse != 'true'/);
  assert.match(mac, /name: lifecycle \(macos-latest\)/);
  assert.match(mac, /runs-on: .*inputs.reuse && 'ubuntu-slim' \|\| 'macos-latest'/);
  assert.match(mac, /ARCHIVE_SHA: .*needs.pack.outputs.sha/);
  assert.match(mac, /run: node release\/lifecycle.mjs/);
  for (const version of [22, 24]) {
    const suite = mac.split('id: node' + version + '\n')[1].split('\n      - ')[0];
    assert.ok(mac.includes("node-version: '" + version + "'"));
    assert.match(suite, /inputs.macos-tests/);
    assert.match(suite, /git rev-parse HEAD.*GITHUB_SHA/);
    assert.match(suite, /node release\/metadata.mjs\s+node --test\s+echo "sha=\$GITHUB_SHA" >> "\$GITHUB_OUTPUT"/);
    assert.ok(mac.includes('steps.node' + version + '.outputs.sha'));
    assert.ok(pkg.includes('jobs.macos.outputs.node' + version));
  }
});
