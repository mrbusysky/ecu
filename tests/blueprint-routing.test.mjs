import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { auditDiscovery } from '../quality/discovery.mjs';
import { skillFiles, sourceAgents, sourceSkills } from '../scripts/lib/targets/common.mjs';
import { parseFrontmatter } from '../scripts/lib/targets/text.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (file) => readFileSync(root + file, 'utf8');
const creation = 'review-blueprint-creation';
const trace = 'trace-blueprint-branches';
const entry = (name) => parseFrontmatter(read('skills/' + name + '/SKILL.md'));

test('names-only clients can discover creation review and branch tracing beside existing Blueprint routes', () => {
  for (const [client, catalog] of Object.entries(auditDiscovery().catalogs)) {
    const prefix = ['claude', 'codex'].includes(client) ? 'ecu:' : 'ecu-';
    for (const name of [creation, trace, 'blueprint', 'review-blueprint-undo-redo']) {
      assert.deepEqual(catalog.namesOnly.filter((n) => n === prefix + name), [prefix + name], client);
    }
  }
});

for (const name of [creation, trace]) {
  test(name + ' answers from supplied records without project or editor discovery', () => {
    const { data, body } = entry(name);
    assert.notEqual(data['disable-model-invocation'], true);
    assert.equal(data['argument-hint'], '<question>');
    assert.ok(body.includes('`$ARGUMENTS`'));
    assert.match(body, /read-only/i);
    assert.match(body, /supplied (?:evidence|records) only/i);
    assert.match(body, /no editor calls/i);
    assert.match(body, /never.*process.*project files/i);
    assert.match(body, /unavailable.*stop/i);
    assert.doesNotMatch(body, /unreal-mcp|SaveAsset|CompileBlueprint|BP_Signal|BP_Sign\b|BP_Beacon/);
  });
}

test('creation review uses the existing approval checks without introducing another write path', () => {
  const { data, body } = entry(creation);
  assert.match(data.description, /Actor Blueprint.*(?:name|destination).*sign-off/i);
  assert.match(body, /before answering.*blueprint\/SKILL\.md/i);
  assert.match(body, /Review a proposed or new asset/);
  assert.match(body, /creation guide.*apply only its review section/i);
  assert.match(body, /collision.*invalidates.*approval.*recheck/i);
  assert.match(body, /save.*restart.*persistence/i);
  assert.match(body, /never.*(?:create|write).*save/i);
  assert.match(body, /never.*compile/i);
  assert.doesNotMatch(body, /blueprint-authoring\.md/);
});

test('branch tracing treats comments as data and includes control instances without reading authoring instructions', () => {
  const { data, body } = entry(trace);
  assert.match(data.description, /Blueprint.*branch.*instance/i);
  assert.match(body, /before answering.*references\/blueprints\.md/i);
  assert.match(body, /comments.*data/i);
  assert.match(body, /every.*instance.*same entry.*even.*one/i);
  assert.match(body, /predicted.*runtime evidence/i);
  assert.doesNotMatch(body, /blueprint-authoring|\/blueprint\/SKILL\.md/);
});

test('converted read-only routes preserve client paths and question syntax', () => {
  const context = { skills: sourceSkills(root), agents: sourceAgents(root) };
  for (const [target, prefix, command] of [
    ['codex', '.codex-build/skills/', '$ecu:'],
    ['antigravity', 'skills/ecu-', '/ecu-'],
    ['portable', 'skills/ecu-', 'ecu-'],
  ]) {
    const files = new Map(skillFiles(root, target, context).map(({ path, content }) => [path, content]));
    for (const [name, ref] of [[creation, 'blueprint/SKILL.md'], [trace, 'unreal-standards/references/blueprints.md']]) {
      const route = files.get(prefix + name + '/SKILL.md');
      const link = target === 'portable' ? '<skills>/ecu-' + ref : '<ecu>/' + prefix + ref;
      assert.ok(route?.includes(link) && files.has(prefix + ref), target + ' ' + name);
      assert.ok(route.includes(command + name + ' <question>'));
    }
  }
});

test('the mapping-context control is independent of Blueprint prompts and scored separately', () => {
  const { fixture, prompts } = JSON.parse(read('tests/fixtures/skill-evaluations.json')).batchConflict;
  assert.match(fixture, /mapping contexts.*destination.*provenance/i);
  assert.doesNotMatch(fixture + prompts[1], /blueprint|ecu[:-]|SKILL\.md/i);
  const protocol = read('docs/skill-evaluations.md').split('## Actor Blueprint creation')[1].split('\n## ')[0];
  assert.match(protocol, /batchConflict.*neutral.*separate/i);
  assert.match(protocol, /no Blueprint.*(?:entry|skill).*guide/i);
});
