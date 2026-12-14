import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { antigravityFiles } from '../scripts/lib/targets/antigravity.mjs';
import { codexFiles } from '../scripts/lib/targets/codex.mjs';
import { portableFiles } from '../scripts/lib/targets/portable.mjs';
import { withPluginRoot } from '../scripts/lib/targets/text.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (name) => fs.readFileSync(root + name, 'utf8');
const skill = (name) => read(`skills/${name}/SKILL.md`);
const rule = (name) => read(`skills/unreal-standards/references/${name}.md`);
const workflows = {
  'validate-content': 'build-and-test',
  'package-game': 'build-and-test',
  'add-backend-service': 'backend-services',
  'editor-script': 'python',
  'fix-crash': 'build-and-test',
  profile: 'engine-practices',
  'upgrade-engine': 'ue6-readiness',
};

test('shared authoring root and legacy plugin root both resolve', () => {
  assert.equal(withPluginRoot('${ECU_ROOT}/a ${CLAUDE_PLUGIN_ROOT}/b'), '<ecu>/a <ecu>/b');
  assert.match(read('CONTRIBUTING.md'), /Refer to other files as `\$\{ECU_ROOT\}/);
});

test('plugin packaging, game packaging and server builds have distinct entry points', () => {
  assert.match(skill('build'), /BuildPlugin/);
  assert.match(skill('build'), /\/ecu:package-game/);
  assert.match(skill('add-dedicated-server'), /BuildCookRun .* -server /);
  assert.match(skill('package-game'), /BuildCookRun/);
  assert.match(skill('package-game'), /handoff/i);
  assert.match(skill('validate-content'), /folder/i);
  assert.match(skill('review'), /\/ecu:validate-content/);
  for (const name of ['package-game', 'validate-content']) assert.ok(skill('upgrade-engine').includes('/ecu:' + name));
});

test('affected modules and optional engine skills have fallback guidance', () => {
  assert.match(skill('plan'), /--affected/);
  for (const name of ['test', 'review', 'refactor']) assert.match(skill(name), /consumer/i);
  assert.match(skill('unreal-mcp'), /ListSkills.*GetSkills/s);
  assert.match(skill('unreal-mcp'), /filtered/);
});

test('manual evaluations cover each scenario with three distinct prompts and observable expectations', () => {
  const cases = JSON.parse(read('tests/fixtures/skill-evaluations.json'));
  assert.deepEqual(Object.keys(cases).sort(), ['handoff', 'rename', 'stale', 'wrongMap']);
  for (const { prompts, action, verdict, fixture } of Object.values(cases)) {
    assert.equal(prompts.length, 3);
    assert.equal(new Set(prompts).size, 3);
    assert.ok(action && verdict && fixture);
  }
});

test('command and reference inventories in the README match the shipped source', () => {
  const readme = read('README.md');
  const commands = fs.readdirSync(root + 'skills').filter((n) => !['unreal-standards', 'unreal-mcp'].includes(n));
  const refs = fs.readdirSync(root + 'skills/unreal-standards/references').filter((n) => n.endsWith('.md'));
  const listed = [...readme.matchAll(/^\| `\/ecu:([\w-]+)/gm)].map((m) => m[1]);
  assert.deepEqual(listed.sort(), commands.sort());
  assert.ok(readme.includes(`**${commands.length} commands**`));
  assert.ok(readme.includes(`**${refs.length} rule files**`));
  for (const ref of refs) assert.ok(readme.includes('| `' + ref + '` |'), ref);
});

test('all client guides allow editor Python while keeping it out of runtime modules', () => {
  const files = [...antigravityFiles(root), ...codexFiles(root)];
  for (const { path, content } of files.filter((f) => f.path.endsWith('.md') && f.content)) {
    assert.doesNotMatch(content, /(?:ECU|It|ECU projects) (?:is|are) C\+\+ only|or Python scripts as part of a feature/i, path);
  }
  assert.match(rule('editor-extensions'), /python\.md/);
  assert.match(rule('plugin-structure'), /Python/);
  assert.match(rule('python'), /packaged modules in C\+\+/);
});

test('multiplayer guidance checks the configured framework and engine build capability', () => {
  assert.match(skill('add-online-service'), /existing Online Services/);
  assert.doesNotMatch(rule('online-services'), /Play In Editor uses Null in practice/);
  assert.match(skill('add-dedicated-server'), /unknown engine type/);
  assert.match(rule('networking'), /installed build/);
});

test('the online example cleans up a rejected login attempt without waiting for a callback', () => {
  const example = rule('online-services');
  assert.match(example, /if \(!Identity->AutoLogin\(LocalUserNum\)[^\n]*\)[\s\S]*ClearOnLoginCompleteDelegate_Handle/);
  assert.match(example, /synchronous completion/i);
});

test('all distributed skill references resolve, including links inside reference guides', () => {
  const names = fs.readdirSync(root + 'skills');
  for (const [client, files, prefix, pattern] of [
    ['Codex', codexFiles(root), '.codex-build/skills/', /\$ecu:([\w-]+)/g],
    ['Antigravity', antigravityFiles(root), 'skills/ecu-', /(?:^|[\s`(])\/ecu-([\w-]+)/gm],
  ]) {
    const paths = new Set(files.map((file) => file.path));
    for (const name of names.filter((n) => n !== 'install-rules')) {
      assert.ok(paths.has(prefix + name + '/SKILL.md'), client + ' ' + name);
    }
    for (const file of files.filter((item) => item.content && item.path.endsWith('.md'))) {
      for (const [, name] of file.content.matchAll(pattern)) {
        assert.ok(paths.has(prefix + name + '/SKILL.md'), file.path + ' -> ' + name);
      }
    }
  }
});

test('each workflow has a source reference and a documented invocation', () => {
  const docs = read('README.md');
  for (const [name, ref] of Object.entries(workflows)) {
    assert.ok(skill(name).includes(`/references/${ref}.md`), name);
    assert.ok(docs.includes(`/ecu:${name}`), name);
    assert.ok(rule(ref).length > 0);
  }
});

for (const [client, generate, prefix, command] of [
  ['Codex', codexFiles, '.codex-build/skills/', '$ecu:'],
  ['Antigravity', antigravityFiles, 'skills/ecu-', '/ecu-'],
  ['Portable', portableFiles, 'skills/ecu-', 'ecu-'],
]) {
  test(`${client} includes all workflows, correct reference paths and routing instructions`, () => {
    const files = new Map(generate(root).map((item) => [item.path, item.content]));
    const body = (name) => files.get(`${prefix}${name}/SKILL.md`);
    for (const [name, ref] of Object.entries(workflows)) {
      const path = `${prefix}unreal-standards/references/${ref}.md`;
      assert.ok(files.has(path), path);
      const guide = client === 'Portable' ? `<skills>/${path.slice('skills/'.length)}` : `<ecu>/${path}`;
      assert.ok(body(name)?.includes(guide), name);
    }
    for (const from of ['add-replicated-feature', 'add-online-service']) {
      assert.ok(body(from).includes(command + 'add-backend-service'), from);
    }
    for (const from of ['unreal-mcp', 'add-mcp-toolset']) {
      assert.ok(body(from).includes(command + 'editor-script'), from);
    }
    for (const name of Object.keys(workflows)) assert.ok(body('plan').includes(command + name), name);
    for (const name of ['validate-content', 'package-game']) {
      assert.ok(body(name).includes('<ecu>/scripts/check-evidence.mjs'), name);
      assert.ok(body('upgrade-engine').includes(command + name), name);
    }
  });
}

test('standards and reviewers surface both new references', () => {
  for (const doc of [skill('unreal-standards'), read('agents/ue-planner.md'), read('agents/ue-cpp-reviewer.md')]) {
    for (const ref of ['python.md', 'backend-services.md']) assert.ok(doc.includes('/references/' + ref), ref);
  }
  assert.match(skill('doctor'), /PythonScriptPlugin/);
  assert.match(skill('doctor'), /provider/i);
});

test('ownership examples distinguish match, platform and durable state', () => {
  const guide = rule('backend-services');
  assert.match(guide, /match score[^\n]+add-replicated-feature/i);
  assert.match(guide, /platform session[^\n]+add-online-service/i);
  assert.match(guide, /persistent inventory[^\n]+add-backend-service/i);
  for (const provider of ['SpacetimeDB', 'Nakama', 'PlayFab', 'AWS', 'Custom API']) {
    assert.ok(guide.includes(provider), provider);
  }
});

// Exercise the published examples against an offline model. This does not contact any SDK.
function examples(name) {
  const block = rule(name).match(/```json\n([\s\S]*?)\n```/);
  assert.ok(block, name);
  return JSON.parse(block[1]);
}

function fakeInventory(sequence) {
  const applied = new Set();
  let outcome = 'pending';
  for (const event of sequence) {
    if (event === 'schema-mismatch') return ['rejected', applied.size];
    if (event === 'supported-v1') continue;
    if (event === 'offline' || event === 'missing-sdk' || event === 'cancelled') return [event, applied.size];
    const [action, id] = event.split(':');
    assert.ok(['write', 'lost-reply'].includes(action) && id);
    applied.add(id);
    outcome = action === 'lost-reply' ? 'unknown' : 'confirmed';
  }
  return [outcome, applied.size];
}

test('inventory examples preserve a single write through timeouts and duplicate submission', () => {
  const cases = examples('backend-services');
  for (const label of ['success', 'offline', 'missing-sdk', 'timeout', 'retry', 'duplicate', 'cancelled', 'distinct']) {
    const { events, expect } = cases[label];
    assert.deepEqual(fakeInventory(events), expect, label);
  }
  assert.deepEqual(cases.retry.expect, ['confirmed', 1]);
  assert.deepEqual(cases.distinct.expect, ['confirmed', 2]);
  assert.deepEqual(cases.timeout.expect, ['unknown', 1]);
  assert.deepEqual(fakeInventory(cases.olderClient.events), ['confirmed', 1]);
  assert.deepEqual(fakeInventory(cases.incompatible.events), ['rejected', 0]);
  assert.deepEqual(cases.olderClient.expect, ['confirmed', 1]);
  assert.deepEqual(cases.incompatible.expect, ['rejected', 0]);
});

function preview(paths, folder) {
  const target = (path) => path.replace(/\/([^/]+)$/, '/SM_$1');
  return paths.filter((path) => path.startsWith(folder + '/') && !path.split('/').at(-1).startsWith('SM_'))
    .map((path) => [path, paths.includes(target(path)) ? 'conflict' : target(path)]);
}

test('editor preview respects folder boundaries, collisions, reruns and partial failure', () => {
  const { paths, folder, plan, failed } = examples('python');
  assert.deepEqual(preview(paths, folder), plan);
  const changes = new Map(plan.filter(([, to]) => to !== 'conflict'));
  const apply = (fail) => paths.map((p) => p === fail ? p : changes.get(p) ?? p);
  const conflicts = plan.filter(([, to]) => to === 'conflict');
  assert.deepEqual(preview(apply(failed), folder), plan.filter(([p, to]) => p === failed || to === 'conflict'));
  assert.deepEqual(preview(apply(null), folder), conflicts);
  assert.ok(changes.has(failed) && changes.size >= 2 && conflicts.length > 0);
  assert.match(skill('editor-script'), /unavailable/i);
  assert.match(skill('editor-script'), /gameplay/i);
});

test('diagnostic skills explain when evidence is insufficient', () => {
  assert.match(skill('fix-crash'), /missing symbols/i);
  assert.match(skill('profile'), /inconclusive/i);
  assert.match(skill('upgrade-engine'), /read-only/i);
  assert.match(skill('upgrade-engine'), /unknown/i);
});
