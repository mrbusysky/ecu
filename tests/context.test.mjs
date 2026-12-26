import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { snapshot } from '../cli/files.mjs';
import { nativeTargets, targets } from '../cli/targets.mjs';
import { auditContext } from '../quality/context.mjs';
import { auditDiscovery } from '../quality/discovery.mjs';
import { codexBuild } from '../scripts/lib/targets/codex.mjs';
import { antigravityFiles } from '../scripts/lib/targets/antigravity.mjs';
import { portableFiles } from '../scripts/lib/targets/portable.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const files = codexBuild(root);

test('discovery is opt-in and compares literal names with descriptions before skill selection', () => {
  const run = (...args) =>
    JSON.parse(execFileSync(process.execPath, ['quality/context.mjs', ...args], { cwd: root }));
  const { skills, agents, guides, hooks, ...summary } = auditContext(files);
  assert.deepEqual(run(), summary);
  assert.deepEqual(run('--details'), { ...summary, skills, agents, guides, hooks });
  const { discovery, ...unchanged } = run('--discovery', 'AsSeT');
  assert.deepEqual(unchanged, summary);
  assert.ok(discovery, 'missing cross-client discovery report');
  const { codex, portable } = discovery.catalogs;
  assert.ok(codex.namesOnly.includes('ecu:add-asset-type'));
  assert.ok(!codex.namesOnly.includes('ecu:fix-bug'));
  const bug = portable.withDescriptions.find((entry) => entry.name === 'ecu-fix-bug');
  assert.equal(bug.file, 'ecu-fix-bug/SKILL.md');
  assert.match(bug.description, /assets/i);
  assert.ok(!portable.namesOnly.includes(bug.name));
  assert.ok(!portable.withDescriptions.some((entry) => entry.name === 'ecu-package-game'));
});

test('discovery covers every layout and separates setup and explicit actions from eligible skills', () => {
  const { catalogs } = auditDiscovery();
  const { claude, codex, antigravity, portable } = catalogs;
  const roots = Object.values(catalogs).flatMap((catalog) => Object.keys(catalog.roots));
  assert.deepEqual(roots.sort(), [...targets, 'unreal', ...nativeTargets.map((id) => id + ':native')].sort());
  assert.equal(portable.roots.unreal, 'Skills/ECU/');
  assert.equal(portable.roots['gemini:native'], 'gemini/bundle/');
  assert.equal(portable.roots.gemini, 'gemini/skills/');
  assert.equal(codex.roots.codex, 'current/.codex-build/skills/');
  assert.deepEqual(claude.manualOnly, ['ecu:build', 'ecu:inspect-material-shaders', 'ecu:install-rules', 'ecu:package-game']);
  assert.deepEqual(codex.manualOnly, ['ecu:build', 'ecu:inspect-material-shaders', 'ecu:install-agents', 'ecu:package-game']);
  assert.deepEqual(portable.manualOnly, ['ecu-build', 'ecu-inspect-material-shaders', 'ecu-package-game']);
  assert.deepEqual(antigravity.manualOnly, portable.manualOnly);
  const eligible = Object.keys(auditContext(files).skills)
    .map((name) => 'ecu:' + name)
    .filter((name) => !codex.manualOnly.includes(name))
    .sort();
  for (const catalog of Object.values(catalogs)) {
    assert.deepEqual(
      catalog.namesOnly.map((n) => n.replace(/^ecu-/, 'ecu:')),
      eligible,
    );
    assert.deepEqual(
      catalog.withDescriptions.map((entry) => entry.name),
      catalog.namesOnly,
    );
    assert.equal(catalog.eligible, eligible.length);
    const descriptions = new Map(catalog.withDescriptions.map(({ name, description }) =>
      [name.replace(/^ecu[:-]/, ''), description]));
    assert.match(descriptions.get('fix-bug'), /material/i);
    const mass = descriptions.get('trace-mass-smart-objects');
    assert.ok(mass, 'Mass and Smart Object diagnosis must be eligible for discovery');
    assert.match(mass, /Mass Entity.*Mass-to-Actor.*Smart Object.*supplied records/i);
    assert.match(descriptions.get('profile'), /material.*shader|shader.*material/i);
  }
});

test('Blueprint Undo and Redo are discoverable by name alongside the original Blueprint command', () => {
  const { catalogs } = auditDiscovery();
  for (const [client, { namesOnly }] of Object.entries(catalogs)) {
    const prefix = ['claude', 'codex'].includes(client) ? 'ecu:' : 'ecu-';
    assert.ok(namesOnly.includes(prefix + 'blueprint'), client);
    const history = namesOnly.filter((name) => /blueprint.*(?:undo|redo)/.test(name));
    assert.deepEqual(history, [prefix + 'review-blueprint-undo-redo'], client);
  }
});

test('discovery checks the whole snapshot even when a query matches nothing', () => {
  const standard = snapshot(root, [...targets, 'unreal']).files;
  const native = snapshot(root, nativeTargets, nativeTargets).files;
  const audit = () => auditDiscovery({ term: '.*', standard, native });
  const { portable } = audit().catalogs;
  assert.deepEqual(portable.namesOnly, []);
  assert.deepEqual(portable.withDescriptions, []);

  function rejects(files, key, value) {
    const original = files[key];
    if (value === undefined) delete files[key];
    else files[key] = value;
    assert.throws(audit, (error) => error.message.includes(key), key);
    if (original === undefined) delete files[key];
    else files[key] = original;
  }
  const changed = (key, before, after) => {
    const text = Buffer.from(standard[key], 'base64').toString();
    assert.ok(text.includes(before));
    rejects(standard, key, Buffer.from(text.replace(before, after)).toString('base64'));
  };
  rejects(standard, 'current/skills/plan/SKILL.md');
  rejects(standard, 'current/skills/extra/SKILL.md', standard['current/skills/plan/SKILL.md']);
  rejects(native, 'gemini/bundle/ecu-package-game/agents/openai.yaml');
  rejects(native, 'gemini/skills/ecu-plan/SKILL.md', native['gemini/bundle/ecu-plan/SKILL.md']);
  rejects(native, 'pi/skills/ecu-plan/agents/openai.yaml', native['pi/skills/ecu-build/agents/openai.yaml']);
  const codex = 'current/.codex-build/skills/';
  changed(codex + 'plan/SKILL.md', 'name: plan', 'name: review');
  changed(codex + 'build/agents/openai.yaml', 'false', 'true');
  changed('agy/skills/ecu-plan/SKILL.md', 'description: "', 'description: "Stale ');
  changed('Skills/ECU/ecu-build/SKILL.md', 'disable-model-invocation: true', 'disable-model-invocation: false');
  changed('Skills/ECU/ecu-fix-bug/SKILL.md', 'engine-practices.md', 'blueprints.md');
  rejects(standard, 'Skills/ECU/ecu-unreal-standards/references/engine-practices.md');
  changed('Skills/ECU/ecu-unreal-mcp/SKILL.md', 'gameplay-animation.md', 'blueprints.md');
  rejects(standard, 'Skills/ECU/ecu-unreal-standards/references/gameplay-animation.md');
  rejects(standard, 'Skills/ECU/ecu-inspect-material-shaders/agents/openai.yaml');
  changed('Skills/ECU/ecu-inspect-material-shaders/SKILL.md', 'materials.md', 'niagara.md');
  changed('Skills/ECU/ecu-profile/SKILL.md', 'materials.md', 'niagara.md');
  rejects(standard, 'Skills/ECU/ecu-unreal-standards/references/materials.md');
  changed('zed/skills/ecu-fix-bug/SKILL.md', 'engine-practices.md', 'engine-practices.md.bak');
  changed('current/skills/package-game/SKILL.md', 'build-and-test.md', 'engine-practices.md');
  changed('current/.codex-plugin/plugin.json', '.codex-build/skills/', 'skills/');
});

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
  assert.equal(Object.keys(guides).length, 39);
  const readsRendering = (reader) => reader.guides.includes('rendering-lighting.md');
  assert.deepEqual(Object.keys(skills).filter((name) => readsRendering(skills[name])), ['profile']);
  assert.ok(!Object.values(agents).some(readsRendering));
  const readsGeometry = (reader) => reader.guides.includes('geometry-script.md');
  assert.deepEqual(Object.keys(skills).filter((name) => readsGeometry(skills[name])).sort(), [
    'editor-script', 'plan', 'review',
  ]);
  assert.ok(!Object.values(agents).some(readsGeometry));
  const readsRigging = (reader) => reader.guides.includes('animation-rigging.md');
  assert.deepEqual(Object.keys(skills).filter((name) => readsRigging(skills[name])).sort(), [
    'fix-bug', 'trace-animation',
  ]);
  assert.ok(!Object.values(agents).some(readsRigging));
  const readsPartition = (reader) => reader.guides.includes('world-partition.md');
  assert.deepEqual(Object.keys(skills).filter((name) => readsPartition(skills[name])).sort(), [
    'diagnose-missing-assets', 'fix-bug', 'review-level-switches',
  ]);
  assert.ok(!Object.values(agents).some(readsPartition));
  const readsSequencer = (reader) => reader.guides.includes('sequencer.md');
  assert.deepEqual(Object.keys(skills).filter((name) => readsSequencer(skills[name])).sort(), [
    'editor-script', 'fix-bug',
  ]);
  assert.ok(!Object.values(agents).some(readsSequencer));
  const readsPhysics = (reader) => reader.guides.includes('physics-collision.md');
  assert.deepEqual(Object.keys(skills).filter((name) => readsPhysics(skills[name])).sort(), [
    'fix-bug', 'review',
  ]);
  assert.ok(!Object.values(agents).some(readsPhysics));
  const readsRdg = (reader) => reader.guides.includes('rdg-shaders.md');
  assert.deepEqual(Object.keys(skills).filter((name) => readsRdg(skills[name])).sort(), [
    'plan', 'review', 'unreal-standards',
  ]);
  assert.ok(!Object.values(agents).some(readsRdg));
  const readsMass = (reader) => reader.guides.includes('mass-entity.md');
  assert.deepEqual(Object.keys(skills).filter((name) => readsMass(skills[name])).sort(), [
    'plan', 'review', 'trace-mass-smart-objects', 'unreal-standards',
  ]);
  const mass = skills['trace-mass-smart-objects'];
  assert.deepEqual(mass.guides, ['mass-entity.md']);
  assert.deepEqual(mass.skills, []);
  assert.deepEqual(mass.agents, []);
  assert.deepEqual(mass.scripts, []);
  assert.ok(!Object.values(agents).some(readsMass));
  const readsFeatures = (reader) => reader.guides.includes('game-features.md');
  assert.deepEqual(Object.keys(skills).filter((name) => readsFeatures(skills[name])).sort(), [
    'new-editor-plugin', 'plan', 'review', 'review-game-features', 'unreal-standards',
  ]);
  assert.deepEqual(skills['review-game-features'].guides, ['game-features.md']);
  assert.ok(!Object.values(agents).some(readsFeatures));
  const pcgReaders = Object.keys(skills).filter((name) => skills[name].guides.includes('pcg.md'));
  assert.deepEqual(pcgReaders.sort(), [
    'editor-script', 'fix-bug', 'plan', 'profile', 'review', 'trace-pcg', 'unreal-mcp', 'unreal-standards',
  ]);
  assert.deepEqual(skills['trace-pcg'].guides, ['pcg.md']);
  assert.deepEqual(skills['check-generated-layout'].guides, ['build-and-test.md']);
  assert.ok(Object.values(agents).every((agent) => !agent.guides.includes('pcg.md')));
  const blueprintEditReaders = Object.keys(skills).filter((name) => skills[name].guides.includes('blueprint-authoring.md'));
  assert.deepEqual(blueprintEditReaders.sort(), ['blueprint', 'unreal-standards']);
  for (const agent of Object.values(agents)) {
    assert.ok(!agent.guides.includes('blueprint-authoring.md'), 'C++ agents must not preload blueprint-authoring.md');
  }
  const animationReaders = Object.keys(skills).filter((name) => skills[name].guides.includes('gameplay-animation.md'));
  assert.deepEqual(animationReaders.sort(), ['fix-bug', 'trace-animation', 'unreal-mcp', 'unreal-standards']);
  const materialReaders = Object.keys(skills).filter((name) => skills[name].guides.includes('materials.md'));
  assert.deepEqual(materialReaders.sort(), [
    'editor-script', 'fix-bug', 'inspect-material-shaders', 'profile', 'unreal-mcp', 'unreal-standards',
  ]);
  for (const name of ['trace-ability', 'fix-bug', 'unreal-mcp', 'unreal-standards']) {
    for (const ref of ['gameplay-abilities.md', 'gameplay-tags.md']) {
      assert.ok(skills[name]?.guides.includes(ref), name + ' needs a direct link to ' + ref);
    }
  }
  for (const name of ['trace-animation', 'trace-gameplay-ui', 'blueprint', 'add-replicated-feature']) {
    assert.ok(!skills[name].guides.some((ref) => /^gameplay-(abilities|tags)\.md$/.test(ref)), name);
  }
  for (const name of ['trace-gameplay-ui', 'fix-bug', 'unreal-mcp', 'unreal-standards', 'plan', 'review']) {
    assert.ok(skills[name]?.guides.includes('gameplay-ui.md'), name);
  }
  assert.ok(skills['unreal-mcp'].guides.includes('fab.md'));
  assert.ok(!skills['unreal-standards'].guides.includes('fab.md'));
  const readsInstall = (reader) => reader.guides.includes('fab-install.md');
  assert.deepEqual(Object.keys(skills).filter((name) => readsInstall(skills[name])).sort(), ['fab', 'unreal-mcp']);
  assert.ok(!Object.values(agents).some(readsInstall));
  assert.ok(skills['fix-bug'].guides.includes('npc-ai.md'));
  assert.ok(skills.profile.guides.includes('niagara.md'));
  assert.ok(skills.plan.guides.includes('save-games.md'));
  assert.ok(skills['fix-bug'].guides.includes('enhanced-input.md'));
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
  test(target + ' separates gameplay focus at the press from eligibility and dispatch', () => {
    const path = prefix + 'unreal-standards/references/gameplay-ui.md';
    const docs = new Map(generate(root).map((file) => [file.path, file.content]));
    const guide = docs.get(path);
    const link = target === 'portable' ? '<skills>/' + path.slice('skills/'.length) : '<ecu>/' + path;
    for (const name of ['trace-gameplay-ui', 'plan', 'review']) {
      assert.ok(docs.get(prefix + name + '/SKILL.md')?.includes(link), name);
    }
    assert.match(guide, /UE_MVVM_SET_PROPERTY_VALUE/);
    const input = guide?.split('## Follow one input')[1]?.split('## ')[0];
    assert.ok(input, 'The generated gameplay UI guide must include the input trace');
    assert.match(input, /focus at the press.*unknown/i);
    assert.match(input, /both.*persistent.*action bar.*reachability/i);
    assert.match(input, /dispatch record.*event.*binding.*receiver/i);
    assert.match(input, /replay.*cannot.*earlier/i);
    assert.match(input, /decline.*refocus.*replay.*bindings untouched/i);
    assert.match(input, /do not recommend.*binding.*new input/i);
  });

  test(target + ' preserves Details edit, history and inspector safeguards', () => {
    const docs = new Map(generate(root).map((f) => [f.path, f.content]));
    const details = docs.get(prefix + 'add-details-customization/SKILL.md');
    const guide = docs.get(prefix + 'unreal-standards/references/editor-extensions.md');
    assert.match(details, /multiple values.*escape/i);
    assert.match(details, /each object/i);
    assert.match(guide, /escape.*commit/i);
    assert.match(guide, /undo.*redo.*each object/i);
    assert.match(guide, /refresh.*reacquire/i);
    assert.match(guide, /unselected.*unchanged/i);
    assert.match(details, /locked.*unlocked/i);
    const inspector = details.split('## Inspector targets')[1]?.split('## ')[0];
    assert.ok(inspector, 'The generated Details workflow must include the inspector checks');
    assert.match(inspector, /locked.*pinned/i);
    assert.match(inspector, /unlocked.*editor selection/i);
    assert.match(inspector, /lock changes.*discard/i);
    assert.match(inspector, /BroadcastElementSelectionChanged/);
    assert.match(inspector, /other.*draft/i);
    assert.match(details, /Shift\+Tab.*OnUserMovedFocus/);
    assert.match(details, /OnCleared.*second/i);
  });

  test(target + ' routes plugin skills before tool creation or editor discovery', () => {
    const docs = new Map(generate(root).map((f) => [f.path, f.content]));
    const path = prefix + 'unreal-standards/references/editor-extensions.md';
    const link = target === 'portable' ? '<skills>/' + path.slice('skills/'.length) : '<ecu>/' + path;
    for (const [name, boundary] of [['add-mcp-toolset', '1. Read'], ['unreal-mcp', 'Discover current schemas']]) {
      const text = docs.get(prefix + name + '/SKILL.md');
      const start = text.indexOf(boundary);
      assert.ok(start > 0, name);
      const route = text.slice(0, start).split('\n\n').find((p) => p.includes(link));
      assert.match(route ?? '', /Plugin agent skills/i, name);
      assert.match(route, /supplied.*stop/i);
      assert.match(route, /(?:unavailable|missing).*stop/i);
    }
    assert.match(docs.get(path), /## Plugin agent skills/);
  });

  test(target + ' distinguishes native reads from compiling, starting tests and editing assets', () => {
    const docs = new Map(generate(root).map((f) => [f.path, f.content]));
    const skill = (name) => docs.get(prefix + name + '/SKILL.md');
    assert.match(skill('build'), /IsLiveCodingReady.*readiness.only/i);
    assert.doesNotMatch(skill('build'), /enable the \*\*All Toolsets/i);
    assert.match(skill('test'), /DiscoverTests.*write/i);
    assert.match(skill('test'), /ListTests.*substring.*returned.*total/i);
    assert.match(skill('test'), /GetTestStatus.*Running.*RunTests/i);
    assert.match(skill('validate-content'), /GetSelectedAssets.*ValidateAssets.*assetPaths/);
    assert.match(skill('validate-content'), /assetLimitReached.*coverage/i);
    assert.match(skill('unreal-mcp'), /filtered.*Python/i);
    assert.match(skill('add-mcp-toolset'), /unavailable.*gap/i);
  });

  test(target + ' preserves verification boundaries and selective MCP discovery', () => {
    const docs = new Map(generate(root).map((f) => [f.path, f.content]));
    const skill = (name) => docs.get(prefix + name + '/SKILL.md');
    const poseGuide = docs.get(prefix + 'unreal-standards/references/gameplay-animation.md');
    assert.match(poseGuide, /supplied evidence only.*no editor calls/i);
    assert.doesNotMatch(poseGuide, /unreal-mcp/);
    const routeFor = (text, guide) => text.split('\n\n').find((p) => p.includes('/references/' + guide + '.md'));
    function materialRoute(name, stop) {
      const route = routeFor(skill(name), 'materials');
      assert.ok(route, name + ' needs a material diagnosis route');
      assert.match(route, /supplied evidence only/i, name);
      assert.match(route, /(?:unavailable|missing).*stop/i, name);
      assert.match(route, stop, name);
      assert.doesNotMatch(route, /authorized read|first missing fact/i, name);
      return route;
    }
    for (const [name, step] of [['fix-bug', '1. **Understand it.'], ['unreal-mcp', 'Discover current schemas']]) {
      const text = skill(name);
      const route = routeFor(text, 'gameplay-ui');
      assert.ok(route && text.indexOf(route) < text.indexOf(step), name + ' needs early gameplay UI routing');
      assert.match(route, /read-only.*unavailable.*stop/i);
      const ability = routeFor(text, 'gameplay-abilities');
      assert.ok(ability && text.indexOf(route) < text.indexOf(ability) && text.indexOf(ability) < text.indexOf(step),
        name + ' must keep UI delivery separate and route GAS before fixes or discovery');
      assert.match(ability, /read-only.*unavailable.*supplied evidence only.*stop/i);
      assert.match(ability, /only (?:when|for|if).*tag.*gameplay-tags\.md/i);
      const animation = routeFor(text, 'gameplay-animation');
      const material = materialRoute(name, name === 'fix-bug' ? /stop before.*(?:tests|fixes)/i : /stop before.*discovery/i);
      assert.match(material, /material (?:instance|parameter|graph)/i, name);
      for (const neighbor of ['asset', 'Niagara', 'Blueprint']) {
        assert.ok(material.includes(neighbor), name + ' must distinguish ' + neighbor + ' questions');
      }
      const blueprint = routeFor(text, 'blueprints');
      assert.ok(animation && blueprint && text.indexOf(ability) < text.indexOf(animation) &&
        text.indexOf(animation) < text.indexOf(material) && text.indexOf(material) < text.indexOf(blueprint) &&
        text.indexOf(blueprint) < text.indexOf(step),
        name + ' must route animation then materials after GAS and before generic Blueprint diagnosis');
      assert.match(animation, /read-only.*supplied evidence only.*stop before editor discovery/i);
      assert.match(animation, /unavailable.*stop/i);
      assert.doesNotMatch(animation, /authorized read|first missing fact/i);
    }
    const profile = materialRoute('profile', /stop before.*capture/i);
    const editor = materialRoute('editor-script', /stop before.*(?:preview|batch|Python)/i);
    assert.match(profile, /material shader|shader.*(?:of|for) (?:a |the )?material/i);
    assert.ok(skill('profile').indexOf(profile) < skill('profile').indexOf('/references/engine-practices.md'));
    assert.ok(skill('editor-script').indexOf(editor) < skill('editor-script').indexOf('Start in **preview**'));
    for (const name of ['add-details-customization', 'add-editor-tab', 'blueprint']) {
      assert.doesNotMatch(skill(name), /gameplay-ui\.md/, name);
    }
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
    assert.match(mcp, /approved plugin skill check.*ListSkills.*once.*GetSkills.*one/i);
    const example = mcp.match(/`(\{[^\n`]*"toolset_name"[^\n`]*\})`/);
    assert.ok(example, 'show the UE search-mode call arguments');
    assert.deepEqual(JSON.parse(example[1]), {
      toolset_name: 'EditorToolset.LevelToolset',
      tool_name: 'GetCurrentLevel',
      arguments: {},
    });
    assert.match(mcp, /top-level.*omit `toolset_name`/i);
    assert.match(mcp, /Skill file:.*source/i);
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
