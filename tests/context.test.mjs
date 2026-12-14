import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { auditContext } from '../quality/context.mjs';
import { codexBuild } from '../scripts/lib/targets/codex.mjs';
import { antigravityFiles } from '../scripts/lib/targets/antigravity.mjs';
import { portableFiles } from '../scripts/lib/targets/portable.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const files = codexBuild(root);

test('workflow estimates include skill text even when the required reference list is unchanged', () => {
  const extra = 'x'.repeat(5000);
  const changed = files.map((file) =>
    file.path.endsWith('/add-editor-tab/SKILL.md') ? { ...file, content: file.content + extra } : file,
  );
  const before = auditContext(files);
  const after = auditContext(changed);
  assert.equal(after.current.tabSkillCharacters, before.current.tabSkillCharacters + extra.length);
  assert.equal(after.current.bugSkillCharacters, before.current.bugSkillCharacters);
  assert.equal(after.current.coreCharacters, before.current.coreCharacters);
  assert.ok(after.warnings.some((message) => message.includes('tab')));
});

test('audit follows the generated catalog and detects missing required references', () => {
  const filtered = files.filter((f) => !f.path.endsWith('/modularity.md'));
  assert.throws(() => auditContext(filtered), /modularity.md/);
  const report = auditContext(files);
  assert.deepEqual(report.skills['new-editor-plugin'].agents, ['ue_planner', 'ue_test_writer']);
  assert.ok(report.skills['new-editor-plugin'].skills.includes('add-editor-tab'));
  assert.ok(report.skills['new-editor-plugin'].guides.includes('editor-extensions.md'));
  for (const [name, skill] of Object.entries(report.skills)) {
    assert.ok(!skill.skills.includes(name), name + ' includes its own usage line');
    for (const other of skill.skills) assert.ok(report.skills[other], name + ' references ' + other);
  }
  assert.ok(report.hooks.PreToolUse.includes('mcp-health.mjs'));
  assert.ok(report.hooks.Stop.includes('check-debug.mjs'));
});

test('audit counts the generated catalog and attributes shared reads once per reader', () => {
  const { skills, agents, guides, current, perReader } = auditContext(files);
  assert.equal(Object.keys(skills).length, files.filter((f) => f.path.endsWith('/SKILL.md')).length);
  assert.equal(Object.keys(agents).length, 4);
  assert.equal(Object.keys(guides).length, 16);
  assert.ok(skills.build.guides.includes('plugin-packaging.md'));
  assert.ok(skills['new-editor-plugin'].skills.includes('plan'));
  assert.ok(agents['agents/ue-planner.md'].scripts.includes('module-graph.mjs'));
  assert.ok(current.coreCharacters > current.repeatedCoreCharacters);
  assert.equal(Object.keys(perReader).length, 3);
  const extra = 'x'.repeat(30000);
  const bigger = files.map((file) => {
    if (file.path.endsWith('/unreal-standards/SKILL.md')) return { ...file, content: file.content + extra };
    if (file.path.endsWith('/doctor/SKILL.md'))
      return { ...file, content: file.content.replace('description: ', 'description: ' + extra) };
    return file;
  });
  const result = auditContext(bigger);
  assert.equal(result.current.coreCharacters - current.coreCharacters, 3 * extra.length);
  assert.equal(result.current.repeatedCoreCharacters - current.repeatedCoreCharacters, 2 * extra.length);
  assert.equal(result.current.metadataTokens - current.metadataTokens, extra.length / 4);
  for (const subject of ['Discovery', 'Core reading', 'Editor tab', 'Bug fix']) {
    assert.ok(result.warnings.some((message) => message.startsWith(subject)), subject);
  }
});

test('Codex agent guidance follows direct delegation, never the generated footer itself', () => {
  for (const file of files.filter((f) => f.path.endsWith('/SKILL.md') && !f.path.includes('/install-agents/'))) {
    const [body, footer] = file.content.split('**Using ECU in Codex:**');
    assert.match(footer, /<ecu>/, file.path);
    const delegates = /\bue_(?:planner|test_writer|cpp_reviewer|build_resolver)\b/.test(body);
    assert.equal(footer.includes('$ecu:install-agents'), delegates, file.path);
    if (delegates) assert.match(footer, /separate pass/, file.path);
    for (const agent of files.filter((f) => f.path.startsWith('.codex-build/agents/'))) {
      const role = agent.path.split('/').at(-1).slice(0, -3).replaceAll('-', '_');
      assert.equal(footer.includes('<ecu>/' + agent.path), body.includes(role), file.path + ' ' + role);
    }
  }
});

for (const [target, generate, prefix] of [
  ['Codex', codexBuild, '.codex-build/skills/'],
  ['Antigravity', antigravityFiles, 'skills/ecu-'],
  ['portable', portableFiles, 'skills/ecu-'],
]) {
  test(target + ' preserves verification boundaries and selective MCP discovery', () => {
    const docs = new Map(generate(root).map((f) => [f.path, f.content]));
    const skill = (name) => docs.get(prefix + name + '/SKILL.md');
    assert.match(skill('plan'), /return the plan to the caller/i);
    assert.match(skill('build'), /build-project\.mjs/);
    assert.match(skill('build'), /--prepare/);
    assert.match(skill('build'), /--status/);
    assert.match(skill('build'), /plugin-packaging\.md/);
    assert.match(skill('test'), /--expected/);
    assert.match(skill('doctor'), /--mode query/);
    const ref = docs.get(prefix + 'unreal-standards/references/build-and-test.md');
    assert.match(ref, /Plugins\/MyTool\/Intermediate\/Build\/Win64\/x64/);
    assert.match(ref, /--mode preview-clean/);
    assert.match(ref, /package-plugin\.mjs/);
    assert.match(skill('review'), /uncommitted|working tree/i);
    assert.match(skill('review'), /missing or stale/i);
    assert.match(skill('review'), /caller owns the handoff/i);
    assert.match(skill('new-editor-plugin'), /pending verification/i);
    assert.match(skill('new-editor-plugin'), /more than a single menu action/i);
    assert.match(skill('fix-bug'), /see it fail/i);
    assert.match(skill('fix-bug'), /exact regression/i);
    const mcp = skill('unreal-mcp');
    assert.match(mcp, /native Unreal MCP/i);
    assert.match(mcp, /once per connection/i);
    assert.match(mcp, /avoid.*readiness/i);
    assert.match(mcp, /temporary.*Saved/i);
    assert.match(mcp, /ListSkills.*GetSkills/);
    for (const key of [
      'toolset_names',
      'tool_names',
      'include_schemas',
      'reconnect',
      'never from subagents',
      'timeout',
    ]) {
      assert.ok(mcp.includes(key), key);
    }
    assert.match(skill('build'), /Never close, restart or exit/);
  });
}
