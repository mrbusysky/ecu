import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseBuildCs, isEditorCondition } from '../scripts/lib/build-cs.mjs';
import { checkModules } from '../scripts/lib/module-checks.mjs';
import { newModuleProblems, isModuleFile } from '../hooks/scripts/lib/module-changes.mjs';
import { makeTempDir, removeDir } from './helpers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (script, args = [], { input, env = {} } = {}) =>
  spawnSync(process.execPath, [path.join(ROOT, script), ...args], { input, encoding: 'utf8', env: { ...process.env, ...env } });

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

function buildCs(name, { pub = [], priv = [], extra = '' } = {}) {
  const list = (names) => names.map((n) => `"${n}"`).join(', ');
  return `using UnrealBuildTool;\n\npublic class ${name} : ModuleRules\n{\n\tpublic ${name}(ReadOnlyTargetRules Target) : base(Target)\n\t{\n`
    + `\t\tPublicDependencyModuleNames.AddRange(new string[] { ${list(pub)} });\n`
    + `\t\tPrivateDependencyModuleNames.AddRange(new string[] { ${list(priv)} });\n${extra}\t}\n}\n`;
}

/** A project folder with a .uproject and plugins. `plugins`: { Name: { modules: [[Name, Type]], plugins: [names] } }. */
function makeProject(t, { modules = [], plugins = {} } = {}) {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const toModules = (list) => list.map(([Name, Type]) => ({ Name, Type, LoadingPhase: 'Default' }));
  write(path.join(root, 'Game.uproject'), JSON.stringify({ FileVersion: 3, Modules: toModules(modules) }));
  for (const [name, plugin] of Object.entries(plugins)) {
    const descriptor = { FileVersion: 3, Modules: toModules(plugin.modules), Plugins: (plugin.plugins ?? []).map((Name) => ({ Name, Enabled: true })) };
    write(path.join(root, 'Plugins', name, `${name}.uplugin`), JSON.stringify(descriptor));
  }
  return root;
}

function addModule(root, owner, name, deps) {
  const base = owner ? path.join(root, 'Plugins', owner) : root;
  const file = path.join(base, 'Source', name, `${name}.Build.cs`);
  write(file, buildCs(name, deps));
  return file;
}

test('Game Feature graph exposes a private core consumer separately from engine framework use', (t) => {
  const root = makeProject(t, {
    modules: [['GameCore', 'Runtime'], ['Control', 'Runtime']],
    plugins: { Beacon: { modules: [['BeaconRuntime', 'Runtime']] } },
  });
  const features = path.join(root, 'Plugins', 'GameFeatures');
  fs.mkdirSync(features);
  fs.renameSync(path.join(root, 'Plugins', 'Beacon'), path.join(features, 'Beacon'));
  addModule(root, 'GameFeatures/Beacon', 'BeaconRuntime', { priv: ['GameFeatures'] });
  addModule(root, null, 'GameCore', { priv: ['BeaconRuntime', 'ModularGameplay'] });
  addModule(root, null, 'Control', { priv: ['GameFeatures', 'ModularGameplay'] });
  const result = run('scripts/module-graph.mjs', ['--path', root, '--affected', 'BeaconRuntime', '--strict']);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.deepEqual(report.problems, []);
  assert.deepEqual(report.impact.consumers, [{ name: 'GameCore', via: 'BeaconRuntime' }]);
});

test('impact query reports each downstream module once, with a reason even across cycles', (t) => {
  const deps = { Data: ['View'], UI: ['Data'], Editor: ['Data'], View: ['UI', 'Editor'], Other: [] };
  const root = makeProject(t, { modules: Object.keys(deps).map((name) => [name, 'Runtime']) });
  for (const [name, pub] of Object.entries(deps)) addModule(root, null, name, { pub });
  const query = (...args) => run('scripts/module-graph.mjs', ['--path', root, ...args]);
  const original = JSON.parse(query().stdout);
  assert.equal('impact' in original, false);
  const result = query('--affected', 'Data');
  assert.equal(result.status, 0, result.stderr);
  const { impact, ...rest } = JSON.parse(result.stdout);
  assert.deepEqual(rest, original);
  assert.deepEqual(impact, {
    changed: 'Data',
    consumers: [
      { name: 'Editor', via: 'Data' },
      { name: 'UI', via: 'Data' },
      { name: 'View', via: 'Editor' },
    ],
  });
  assert.deepEqual(JSON.parse(query('--affected', 'Other').stdout).impact.consumers, []);
  assert.equal(query('--affected', 'Missing').status, 1);
  assert.equal(query('--affected').status, 1);
  assert.equal(query('--affected', 'Data', '--strict').status, 2);
});

test('a required direct link cannot be inferred from a transitive path or include access', (t) => {
  const root = makeProject(t, { modules: [['Host', 'Runtime'], ['Bridge', 'Runtime'], ['Reader', 'Runtime']],
    plugins: { Span: { modules: [['SpanRuntime', 'Runtime'], ['SpanEditor', 'Editor']] } } });
  addModule(root, 'Span', 'SpanRuntime', {});
  addModule(root, 'Span', 'SpanEditor', { priv: ['SpanRuntime'] });
  addModule(root, null, 'Bridge', { pub: ['SpanRuntime'] });
  addModule(root, null, 'Host', { priv: ['Bridge'] });
  addModule(root, null, 'Reader', { extra: 'PrivateIncludePathModuleNames.Add("SpanRuntime");' });
  const query = (dir, names) => run('scripts/module-graph.mjs',
    ['--path', dir, '--affected', 'SpanRuntime', '--require-direct', names]);
  const good = query(root, 'SpanEditor,Bridge');
  assert.equal(good.status, 0, good.stderr);
  assert.deepEqual(JSON.parse(good.stdout).direct.missing, []);
  const incomplete = query(root, 'Host,Reader,Unknown,Bridge');
  assert.equal(incomplete.status, 2);
  const { impact, direct } = JSON.parse(incomplete.stdout);
  assert.deepEqual(direct.missing, ['Host', 'Reader', 'Unknown']);
  assert.deepEqual(direct.required, ['Host', 'Reader', 'Unknown', 'Bridge']);
  assert.ok(impact.consumers.some(({ name }) => name === 'Host'));
  assert.equal(query(path.join(root, 'Plugins', 'Span'), 'Bridge').status, 2);
  addModule(root, null, 'Host', { priv: ['SpanRuntime'] });
  assert.equal(query(root, 'Host').status, 0);
});

test('required consumers reject ambiguous input and leave default graph output untouched', (t) => {
  const root = makeProject(t, { modules: [['Provider', 'Runtime'], ['Client', 'Runtime']] });
  addModule(root, null, 'Provider', {});
  addModule(root, null, 'Client', { priv: ['Provider'] });
  const query = (...args) => run('scripts/module-graph.mjs', ['--path', root, ...args]);
  const affected = ['--affected', 'Provider'];
  assert.equal('direct' in JSON.parse(query(...affected).stdout), false);
  assert.equal(query('--require-direct', 'Client').status, 1);
  for (const list of ['Client,', 'Client,Client', 'Provider', 'Client/Other', ',']) {
    assert.equal(query(...affected, '--require-direct', list).status, 1, list);
  }
  assert.equal(query(...affected, '--require-direct').status, 1);
  assert.equal(query(...affected, '--require-direct', 'Missing', '--require-direct', 'Client').status, 1);
  assert.equal(query(...affected, '--require-direct=Missing').status, 1);
  assert.equal(query(...affected, '--require-direct', 'Client', '--path', root).status, 1);
  addModule(root, null, 'Client', { extra: 'if (Target.bBuildEditor) PrivateDependencyModuleNames.Add("Provider");' });
  const conditional = query(...affected, '--require-direct', 'Client');
  assert.equal(conditional.status, 0);
  assert.deepEqual(JSON.parse(conditional.stdout).direct.editorOnly, ['Client']);
  addModule(root, null, 'Client', { pub: ['Provider'], extra: 'if (Target.bBuildEditor) PrivateDependencyModuleNames.Add("Provider");' });
  assert.deepEqual(JSON.parse(query(...affected, '--require-direct', 'Client').stdout).direct.editorOnly, []);
});

test('parseBuildCs reads public, private and include-path dependencies with their lines', () => {
  const deps = parseBuildCs(buildCs('A', { pub: ['Core'], priv: ['Engine', 'Slate'], extra: '\t\tPrivateIncludePathModuleNames.Add("AssetTools");\n' }));
  assert.deepEqual(deps.map((d) => [d.name, d.scope, d.kind, d.editorOnly, d.line]), [
    ['Core', 'public', 'link', false, 7],
    ['Engine', 'private', 'link', false, 8],
    ['Slate', 'private', 'link', false, 8],
    ['AssetTools', 'private', 'include', false, 9],
  ]);
});

test('parseBuildCs ignores comments and marks editor-only conditions', () => {
  const text = [
    '// PrivateDependencyModuleNames.Add("Commented");',
    '/* PublicDependencyModuleNames.Add("Blocked"); */',
    'if (Target.bBuildEditor)',
    '{',
    '\tPrivateDependencyModuleNames.AddRange(new[] { "UnrealEd", "ToolMenus" });',
    '}',
    'if (Target.bBuildEditor) PrivateDependencyModuleNames.Add("PropertyEditor");',
    'else PrivateDependencyModuleNames.Add("NotEditorA");',
    'if (!Target.bBuildEditor) { PrivateDependencyModuleNames.Add("NotEditorB"); }',
    'if (Target.bBuildEditor || bAlways) { PrivateDependencyModuleNames.Add("NotEditorC"); }',
    'if (Target.Type == TargetType.Editor) { PrivateDependencyModuleNames.Add("LevelEditor"); }',
    'foreach (var x in y) { PrivateDependencyModuleNames.Add("InLoop"); }',
  ].join('\n');
  const result = Object.fromEntries(parseBuildCs(text).map((d) => [d.name, d.editorOnly]));
  assert.deepEqual(result, {
    UnrealEd: true, ToolMenus: true, PropertyEditor: true, NotEditorA: false, NotEditorB: false,
    NotEditorC: false, LevelEditor: true, InLoop: false,
  });
});

test('isEditorCondition accepts only editor-only tests', () => {
  assert.equal(isEditorCondition('Target.bBuildEditor'), true);
  assert.equal(isEditorCondition('Target.bBuildEditor && bWithTools'), true);
  assert.equal(isEditorCondition('Target.bBuildEditor == false'), false);
  assert.equal(isEditorCondition('Target.Type != TargetType.Editor'), false);
  assert.equal(isEditorCondition('Target.Platform == UnrealTargetPlatform.Win64'), false);
});

test('a Runtime module depending on an Editor module is CRITICAL, unless the dependency is editor-only', (t) => {
  const root = makeProject(t, { plugins: { MyTool: { modules: [['MyToolCore', 'Runtime'], ['MyToolEditor', 'Editor'], ['MyToolSafe', 'Runtime']] } } });
  const core = addModule(root, 'MyTool', 'MyToolCore', { priv: ['Core', 'MyToolEditor', 'UnrealEd'] });
  addModule(root, 'MyTool', 'MyToolEditor', { priv: ['Core', 'UnrealEd', 'MyToolCore'] });
  addModule(root, 'MyTool', 'MyToolSafe', { priv: ['Core'], extra: '\t\tif (Target.bBuildEditor)\n\t\t{\n\t\t\tPrivateDependencyModuleNames.Add("UnrealEd");\n\t\t}\n' });
  const { problems, modules } = checkModules(root);
  const critical = problems.filter((p) => p.kind === 'runtime-depends-on-editor');
  assert.deepEqual(critical.map((p) => p.modules), [['MyToolCore', 'MyToolEditor'], ['MyToolCore', 'UnrealEd']]);
  assert.equal(critical[0].severity, 'CRITICAL');
  assert.equal(critical[0].file, core);
  assert.equal(critical[0].line, 8);
  assert.match(critical[0].message, /fail to package/);
  assert.deepEqual(modules.find((m) => m.name === 'MyToolEditor').dependsOn, ['MyToolCore']);
  assert.deepEqual(modules.find((m) => m.name === 'MyToolEditor').engineDependencies, ['Core', 'UnrealEd']);
});

test('Geometry Scripting permits runtime core and isolates editor dependencies', (t) => {
  const root = makeProject(t, { modules: [['Cuts', 'Runtime'], ['CutsEditor', 'Editor'], ['Guarded', 'Runtime']] });
  const editor = ['GeometryScriptingEditor', 'ModelingComponentsEditorOnly'];
  addModule(root, null, 'Cuts', { priv: ['GeometryScriptingCore', ...editor] });
  addModule(root, null, 'CutsEditor', { priv: editor });
  addModule(root, null, 'Guarded', {
    extra: 'if (Target.bBuildEditor) { PrivateDependencyModuleNames.Add("GeometryScriptingEditor"); }\n',
  });
  const { problems } = checkModules(root);
  assert.deepEqual(problems.map((p) => [p.severity, p.kind, ...p.modules]),
    editor.map((name) => ['CRITICAL', 'runtime-depends-on-editor', 'Cuts', name]));
});

test('module cycles are HIGH and show the loop', (t) => {
  const root = makeProject(t, { modules: [['GameA', 'Runtime'], ['GameB', 'Runtime'], ['GameC', 'Runtime'], ['GameD', 'Runtime']] });
  addModule(root, null, 'GameA', { priv: ['Core', 'GameB'] });
  addModule(root, null, 'GameB', { pub: ['GameC'] });
  addModule(root, null, 'GameC', { priv: ['GameA', 'GameD'] });
  addModule(root, null, 'GameD', { priv: ['Core'] });
  const cycles = checkModules(root).problems.filter((p) => p.kind === 'module-cycle');
  assert.equal(cycles.length, 1);
  assert.equal(cycles[0].severity, 'HIGH');
  assert.deepEqual(cycles[0].modules, ['GameA', 'GameB', 'GameC']);
  assert.match(cycles[0].message, /GameA → GameB → GameC → GameA/);
});

test('plugin checks: unlisted plugin dependencies, plugin cycles and plugins depending on the game', (t) => {
  const root = makeProject(t, {
    modules: [['Game', 'Runtime']],
    plugins: {
      Alpha: { modules: [['AlphaCore', 'Runtime']], plugins: ['Beta'] },
      Beta: { modules: [['BetaCore', 'Runtime']] },
      Gamma: { modules: [['GammaCore', 'Runtime']], plugins: ['Alpha'] },
    },
  });
  addModule(root, null, 'Game', { priv: ['AlphaCore'] });
  addModule(root, 'Alpha', 'AlphaCore', { priv: ['BetaCore'] });
  addModule(root, 'Beta', 'BetaCore', { priv: ['AlphaCore'] });
  addModule(root, 'Gamma', 'GammaCore', { priv: ['AlphaCore', 'Game'] });
  const problems = checkModules(root).problems;
  const kinds = problems.map((p) => `${p.kind}:${p.modules.join(',')}`).sort();
  assert.deepEqual(kinds, [
    'module-cycle:AlphaCore,BetaCore',
    'plugin-cycle:Alpha,Beta',
    'plugin-depends-on-game:GammaCore,Game',
    'plugin-not-listed:BetaCore,AlphaCore',
  ]);
  assert.match(problems.find((p) => p.kind === 'plugin-not-listed').message, /Beta\.uplugin doesn't list Alpha/);
});

test('descriptor checks: missing Build.cs, unlisted modules, bad JSON; external and ThirdParty modules are ignored', (t) => {
  const root = makeProject(t, { modules: [['Listed', 'Runtime']], plugins: { Broken: { modules: [] } } });
  write(path.join(root, 'Plugins', 'Broken', 'Broken.uplugin'), '{ not json');
  addModule(root, null, 'Stray', { priv: ['Core'] });
  write(path.join(root, 'Source', 'Lib', 'Lib.Build.cs'), 'public class Lib : ModuleRules { public Lib(ReadOnlyTargetRules T) : base(T) { Type = ModuleType.External; } }');
  write(path.join(root, 'Source', 'ThirdParty', 'Vendor', 'Vendor.Build.cs'), buildCs('Vendor'));
  const problems = checkModules(root).problems;
  assert.deepEqual(problems.map((p) => [p.severity, p.kind, p.modules.join()]), [
    ['HIGH', 'bad-descriptor', 'Broken'],
    ['HIGH', 'missing-build-file', 'Listed'],
    ['MEDIUM', 'module-not-listed', 'Stray'],
  ]);
});

test('module-graph script: plugin scope, --strict exit code, and no descriptor', (t) => {
  const root = makeProject(t, { plugins: { MyTool: { modules: [['MyToolCore', 'Runtime']] }, Other: { modules: [['OtherCore', 'Runtime']] } } });
  addModule(root, 'MyTool', 'MyToolCore', { priv: ['Core', 'UnrealEd'] });
  addModule(root, 'Other', 'OtherCore', { priv: ['Core'] });
  const inside = path.join(root, 'Plugins', 'MyTool', 'Source', 'MyToolCore');
  const scoped = run('scripts/module-graph.mjs', ['--path', inside]);
  assert.equal(scoped.status, 0, scoped.stderr);
  const output = JSON.parse(scoped.stdout);
  assert.equal(output.root, path.join(root, 'Plugins', 'MyTool'));
  assert.deepEqual(output.modules.map((m) => m.name), ['MyToolCore']);
  assert.equal(output.problems[0].key, undefined);
  assert.equal(run('scripts/module-graph.mjs', ['--path', root, '--strict']).status, 2);
  const none = makeTempDir();
  t.after(() => removeDir(none));
  const missing = run('scripts/module-graph.mjs', ['--path', none]);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /No \.uproject or \.uplugin/);
});

test('newModuleProblems reports only problems the session added, matching paths without case on Windows', (t) => {
  const root = makeProject(t, { modules: [['Game', 'Runtime'], ['Old', 'Runtime']] });
  const game = addModule(root, null, 'Game', { priv: ['Core'] });
  const old = addModule(root, null, 'Old', { priv: ['UnrealEd'] });
  const before = fs.readFileSync(game, 'utf8');
  fs.writeFileSync(game, buildCs('Game', { priv: ['Core', 'UnrealEd'] }));
  fs.appendFileSync(old, '\n');
  const files = [
    { file: game, before },
    { file: old, before: fs.readFileSync(old, 'utf8') },
    { file: path.join(root, 'Source', 'Game', 'Game.cpp'), before: '' },
  ];
  const added = newModuleProblems(root, files);
  assert.deepEqual(added.map((p) => p.modules), [['Game', 'UnrealEd']]);
  const otherCase = [{ file: game.replace('Game.Build.cs', 'GAME.build.cs'), before }];
  assert.equal(newModuleProblems(root, otherCase, { platform: 'win32' }).length, 1);
  assert.equal(newModuleProblems(root, otherCase, { platform: 'linux' }).length, 0);
  assert.equal(isModuleFile('X/MyTool.uplugin'), true);
  assert.equal(isModuleFile('X/MyTool.cs'), false);
});

test('the Stop hook blocks module problems added this session and ignores old ones', (t) => {
  const root = makeProject(t, { modules: [['Game', 'Runtime'], ['Legacy', 'Runtime']] });
  const dataDir = makeTempDir('data-');
  t.after(() => removeDir(dataDir));
  const env = { CLAUDE_PROJECT_DIR: root, CLAUDE_PLUGIN_DATA: dataDir };
  const game = addModule(root, null, 'Game', { priv: ['Core'] });
  const legacy = addModule(root, null, 'Legacy', { priv: ['UnrealEd'] });
  const edit = (file) => JSON.stringify({ session_id: 'mods', tool_name: 'Edit', tool_input: { file_path: file, old_string: 'x', new_string: 'y' } });
  for (const file of [game, legacy]) assert.equal(run('hooks/scripts/guard-paths.mjs', [], { input: edit(file), env }).status, 0);
  fs.writeFileSync(game, buildCs('Game', { priv: ['Core', 'LevelEditor'] }));
  fs.writeFileSync(legacy, buildCs('Legacy', { priv: ['UnrealEd', 'Engine'] }));

  const output = JSON.parse(run('hooks/scripts/check-debug.mjs', [], { input: '{"session_id":"mods"}', env }).stdout);
  assert.equal(output.decision, 'block');
  assert.match(output.reason, /Game \(Runtime\) depends on the editor module LevelEditor/);
  assert.match(output.reason, /Source\/Game\/Game\.Build\.cs:8/);
  assert.doesNotMatch(output.reason, /Legacy/);
});

test('the Stop hook only warns about MEDIUM module problems', (t) => {
  const root = makeProject(t, { modules: [['Game', 'Runtime']] });
  const dataDir = makeTempDir('data-');
  t.after(() => removeDir(dataDir));
  const env = { CLAUDE_PROJECT_DIR: root, CLAUDE_PLUGIN_DATA: dataDir };
  addModule(root, null, 'Game', { priv: ['Core'] });
  const stray = path.join(root, 'Source', 'Extra', 'Extra.Build.cs');
  const write1 = JSON.stringify({ session_id: 'med', tool_name: 'Write', tool_input: { file_path: stray, content: '' } });
  assert.equal(run('hooks/scripts/guard-paths.mjs', [], { input: write1, env }).status, 0);
  write(stray, buildCs('Extra', { priv: ['Core'] }));
  const output = JSON.parse(run('hooks/scripts/check-debug.mjs', [], { input: '{"session_id":"med"}', env }).stdout);
  assert.equal(output.decision, undefined);
  assert.match(output.hookSpecificOutput.additionalContext, /MEDIUM: Extra\.Build\.cs exists, but Game's descriptor doesn't list the module/);
});
