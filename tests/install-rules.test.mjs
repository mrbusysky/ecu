import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeTempDir, makeUnrealProject, removeDir } from './helpers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const expectedFiles = [
  'README.md', 'SOURCE.txt', 'animation-rigging.md', 'asset-naming.md', 'backend-services.md', 'blueprint-authoring.md', 'blueprints.md', 'build-and-test.md', 'coding-standard.md', 'editor-extensions.md', 'engine-practices.md',
  'enhanced-input.md', 'game-features.md', 'gameplay-abilities.md', 'gameplay-animation.md', 'gameplay-tags.md', 'gameplay-ui.md', 'geometry-script.md', 'git-workflow.md', 'mass-entity.md', 'materials.md', 'modularity.md', 'networking.md', 'niagara.md', 'npc-ai.md', 'online-services.md', 'pcg.md', 'physics-collision.md', 'platforms.md',
  'plugin-packaging.md', 'plugin-structure.md', 'python.md', 'rdg-shaders.md', 'rendering-lighting.md', 'save-games.md', 'security.md', 'sequencer.md', 'ue6-readiness.md', 'world-partition.md',
];
const install = (args) =>
  spawnSync(process.execPath, [path.join(ROOT, 'scripts/install-rules.mjs'), ...args], { encoding: 'utf8' });

function project(t) {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  makeUnrealProject(root);
  return root;
}

test('installs path-scoped rules with working links and no plugin variables', (t) => {
  const root = project(t);
  const result = install(['--project', root]);
  assert.equal(result.status, 0, result.stderr);
  const dir = path.join(root, '.claude', 'rules', 'ecu');
  const names = fs.readdirSync(dir).sort();
  assert.deepEqual(names, expectedFiles);
  for (const name of names.filter((n) => n.endsWith('.md'))) {
    const text = fs.readFileSync(path.join(dir, name), 'utf8');
    assert.match(text, /^---\npaths:\n/, `${name} is path-scoped`);
    assert.doesNotMatch(text, /\$\{(?:CLAUDE_PLUGIN_ROOT|ECU_ROOT)\}/, `${name} has no plugin variable`);
    assert.doesNotMatch(text, /\/home\/|[A-Z]:\\Users/, `${name} has no machine-specific path`);
    for (const [, link] of text.matchAll(/`\.\/([\w.-]+\.md)`/g)) {
      assert.ok(fs.existsSync(path.join(dir, link)), `${name} links to missing ${link}`);
    }
  }
  assert.match(fs.readFileSync(path.join(dir, 'python.md'), 'utf8'), /Content\/Python\/\*\*\/\*\.py/);
  assert.doesNotMatch(fs.readFileSync(path.join(dir, 'networking.md'), 'utf8'), /Content\/Python\/\*\*\/\*\.py/);
  assert.doesNotMatch(fs.readFileSync(path.join(dir, 'README.md'), 'utf8'), /^description:/m);
  assert.match(fs.readFileSync(path.join(dir, 'SOURCE.txt'), 'utf8'), /ECU \d+\.\d+\.\d+/);
});

test('installed Sequencer restrictions apply only to diagnosis and proposed fix reviews', (t) => {
  const root = project(t);
  const result = install(['--project', root]);
  assert.equal(result.status, 0, result.stderr);
  const rule = fs.readFileSync(path.join(root, '.claude', 'rules', 'ecu', 'sequencer.md'), 'utf8');
  const start = rule.indexOf('Use supplied records only.');
  assert.ok(start > 0);
  const scope = rule.slice(0, start);
  assert.match(scope, /only for Sequencer or Movie Render Graph diagnosis.*review.*proposed fix/i);
  assert.match(scope, /implementation.*(?:skip|ignore).*entire guide.*read-only.*table/i);
  assert.match(rule.slice(start), /no discovery.*edits.*exactly one Markdown table/is);
});

test('a second install with the same rules reports up to date', (t) => {
  const root = project(t);
  install(['--project', root]);
  const again = install(['--project', root]);
  assert.equal(again.status, 0, again.stderr);
  assert.equal(JSON.parse(again.stdout).upToDate, true);
});

test('refuses to overwrite changed rules unless --force', (t) => {
  const root = project(t);
  install(['--project', root]);
  const file = path.join(root, '.claude', 'rules', 'ecu', 'security.md');
  fs.writeFileSync(file, 'my own edits');
  const refused = install(['--project', root]);
  assert.notEqual(refused.status, 0);
  assert.match(refused.stderr, /security\.md/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'my own edits');

  const forced = install(['--project', root, '--force']);
  assert.equal(forced.status, 0, forced.stderr);
  assert.notEqual(fs.readFileSync(file, 'utf8'), 'my own edits');
});

test('--dry-run lists the files without writing', (t) => {
  const root = project(t);
  const result = install(['--project', root, '--dry-run']);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).files.sort(), expectedFiles);
  assert.equal(fs.existsSync(path.join(root, '.claude')), false);
});

test('ordinary C++ keeps core and security guidance without loading specialty guides', (t) => {
  const root = project(t);
  assert.equal(install(['--project', root]).status, 0);
  const dir = path.join(root, '.claude', 'rules', 'ecu');
  const read = (name) => fs.readFileSync(path.join(dir, name + '.md'), 'utf8');
  const paths = (name) => read(name).split('---')[1];
  for (const name of ['README', 'security', 'coding-standard']) assert.match(paths(name), /"\*\*\/\*\.\{h,hpp,cpp,inl/);
  for (const name of ['backend-services', 'blueprint-authoring', 'blueprints', 'networking', 'online-services', 'editor-extensions', 'enhanced-input', 'game-features', 'gameplay-abilities', 'gameplay-animation', 'gameplay-tags', 'gameplay-ui', 'mass-entity', 'materials', 'save-games', 'npc-ai', 'niagara', 'pcg', 'python', 'rdg-shaders']) {
    assert.doesNotMatch(paths(name), /"\*\*\/\*\.\{h,hpp,cpp,inl/);
    assert.ok(read('README').includes('./' + name + '.md'));
  }
  // The two diagnosis workflows link to Sequencer directly, outside the general standards index.
  assert.doesNotMatch(paths('sequencer'), /"\*\*\/\*\.\{h,hpp,cpp,inl/);
  assert.doesNotMatch(read('README'), /\.\/sequencer\.md/);
  assert.match(read('networking'), /`\.\/gameplay-abilities\.md`/);
  assert.match(read('gameplay-abilities'), /`\.\/gameplay-tags\.md`/);
  assert.match(read('gameplay-animation'), /supplied evidence only.*no editor calls/i);
  assert.doesNotMatch(read('gameplay-animation'), /unreal-mcp|<ecu>\/skills\//);
  const materials = read('materials');
  assert.match(materials, /supplied evidence only/i);
  assert.match(materials, /(?:never|do not|no)\b[^.\n]*editor calls/i);
  assert.match(materials, /(?:never|do not|no)\b[^.\n]*Python/i);
  assert.match(materials, /(?:never|do not|no)\b[^.\n]*capture/i);
  assert.doesNotMatch(materials, /ecu:(?:unreal-mcp|editor-script|profile)|<ecu>\/skills\//);
  assert.match(paths('plugin-structure'), /uplugin,uproject/);
  assert.match(paths('plugin-structure'), /Build\.cs/);
  assert.match(paths('build-and-test'), /Tests/);
  assert.match(paths('editor-extensions'), /Editor/);
  assert.match(paths('security'), /Content\/Python/);
  assert.match(paths('python'), /Content\/Python/);
});

test('specialty paths match common project layouts', { skip: !path.matchesGlob }, (t) => {
  const root = project(t);
  assert.equal(install(['--project', root]).status, 0);
  const dir = path.join(root, '.claude', 'rules', 'ecu');
  const rulesFor = (file) => fs.readdirSync(dir).filter((name) => {
    if (!name.endsWith('.md')) return false;
    const header = fs.readFileSync(path.join(dir, name), 'utf8').split('---')[1];
    return [...header.matchAll(/^ {2}- "(.+)"/gm)].some(([, glob]) => path.posix.matchesGlob(file, glob));
  });
  for (const [file, expected] of [
    ['Source/Game/Player.cpp', ['README.md', 'security.md', 'coding-standard.md']],
    ['Source/Game/Networking/State.cpp', ['networking.md']],
    ['Source/Game/Private/AI/SignalTask.cpp', ['npc-ai.md']],
    ['Source/Game/StateTree/Decision.h', ['npc-ai.md']],
    ['Source/Crowd/MassEntity/Movement.cpp', ['mass-entity.md']],
    ['Plugins/City/Source/City/Private/MassSmartObjects/Queue.h', ['mass-entity.md']],
    ['Source/City/Private/MassTrafficProcessor.cpp', ['mass-entity.md']],
    ['Source/City/SmartObjects/Seat.cpp', ['mass-entity.md']],
    ['Source/City/Private/SmartObjectSeat.cpp', ['mass-entity.md']],
    ['Source/Physics/MassProperties.cpp', []],
    ['Source/Assets/ImportProcessor.cpp', []],
    ['Source/MassEntity/Notes.md', []],
    ['Plugins/GameFeatures/Beacon/Beacon.uplugin', ['game-features.md']],
    ['Plugins/GameFeatures/Beacon/Source/BeaconRuntime/BeaconRuntime.Build.cs', ['game-features.md']],
    ['Demo/Plugins/GameFeatures/Beacon/Source/BeaconRuntime/Private/Beacon.cpp', ['game-features.md']],
    ['Plugins/GameFeatures/Beacon/Content/GameFeatureData.uasset', ['game-features.md']],
    ['Plugins/GameFeatures/Beacon/Notes.md', []],
    ['Plugins/Tools/Source/Tools/Tools.Build.cs', []],
    ['Source/Game/Private/PCG/Scatter.cpp', ['pcg.md']],
    ['Plugins/Trees/Source/Trees/Public/PCGCanopySettings.h', ['pcg.md']],
    ['Source/Game/Private/PCGCanopyElement.cpp', ['pcg.md']],
    ['Source/Game/Private/PCGameMode.cpp', ['coding-standard.md']],
    ['Content/Forest/PCG_Canopy.uasset', ['pcg.md']],
    ['Content/Forest/PCG_Canopy.umap', ['asset-naming.md']],
    ['Source/Game/Private/PCG/Notes.md', []],
    ['Source/Game/Private/VFX/Trail.cpp', ['niagara.md']],
    ['Plugins/Tools/Source/Tools/Private/Niagara/Trail.h', ['niagara.md']],
    ['Source/Game/Private/Input/Actions.cpp', ['enhanced-input.md']],
    ['Source/Game/Private/SaveGames/Checkpoint.cpp', ['save-games.md']],
    ['Source/Game/Public/GameSaveGame.h', ['save-games.md']],
    ['Plugins/Game/Source/Game/Public/EnhancedInput/Bindings.h', ['enhanced-input.md']],
    ['Plugins/Tools/Source/ToolsEditor/Tab.cpp', ['editor-extensions.md']],
    ['Source/Game/Game.Build.cs', ['plugin-structure.md', 'modularity.md']],
    ['Demo.uproject', ['plugin-structure.md', 'security.md']],
    ['Plugins/Tools/Tools.uplugin', ['plugin-packaging.md']],
    ['Source/Game/Private/Tests/Name.cpp', ['build-and-test.md']],
    ['Content/Python/check.py', ['python.md', 'security.md']],
    ['Content/Lab/BP_Sign.uasset', ['blueprints.md', 'blueprint-authoring.md']],
    ['Content/HUD/WBP_Pause.uasset', ['gameplay-ui.md']],
    ['Source/Game/Private/GameplayUI/PausePanel.cpp', ['gameplay-ui.md']],
    ['Plugins/Game/Source/Game/Public/GameplayUI/HUD/Score.h', ['gameplay-ui.md']],
    ['Source/Game/AbilitySystem/Relay.cpp', ['gameplay-abilities.md']],
    ['Plugins/R/Source/P/Public/GameplayAbilities/Use.h', ['gameplay-abilities.md']],
    ['Source/GAS/Internal/Stats.inl', ['gameplay-abilities.md']],
    ['Content/GA_Use.uasset', ['gameplay-abilities.md']],
    ['Plugins/R/Content/Effects/GE_Cost.uasset', ['gameplay-abilities.md']],
    ['Content/Rigs/CR_Rider.uasset', ['animation-rigging.md']],
    ['Plugins/Town/Content/RTG_Rider.uasset', ['animation-rigging.md']],
    ['Content/IK_Rider.uasset', ['animation-rigging.md']],
    ['Source/Game/ControlRig/Foot.cpp', ['animation-rigging.md']],
    ['Source/Game/IKRig/Chain.h', ['animation-rigging.md']],
    ['Source/Game/UAF/Layer.cpp', ['animation-rigging.md']],
    ['Content/ABP_Rider.uasset', ['gameplay-animation.md']],
    ['Plugins/Town/Content/Gestures/AM_Wave.uasset', ['gameplay-animation.md']],
    ['Source/Town/Private/RiderAnimInstance.cpp', ['gameplay-animation.md']],
    ['Plugins/B/Source/B/Public/AnimNotify_Step.h', ['gameplay-animation.md']],
    ['Source/Town/AnimNotifyState_Window.inl', ['gameplay-animation.md']],
    ['Source/Game/Private/Animation/Player.cpp', ['coding-standard.md']],
    ['Source/UI/Slot.cpp', ['coding-standard.md']],
    ['Source/Inventory/SaveSlot.h', ['coding-standard.md']],
    ['Source/Animation/Tools.cs', []],
    ['Content/AS_Wave.uasset', ['asset-naming.md']],
    ['Content/BS_Move.uasset', ['asset-naming.md']],
    ['Content/SK_Body.uasset', ['asset-naming.md']],
    ['Content/SKEL_Body.uasset', ['asset-naming.md']],
    ['Content/LS_Idle.uasset', ['asset-naming.md', 'sequencer.md']],
    ['Plugins/Demo/Content/Cinematics/LS_Shot.uasset', ['sequencer.md']],
    ['Content/Cinematics/LS_Shot.umap', []],
    ['Cinematics/LS_Outside.uasset', []],
    ['Source/Game/Sequencer/Cut.cpp', ['sequencer.md']],
    ['Source/Game/LevelSequence/Binding.h', ['sequencer.md']],
    ['Source/Game/MovieScene/Track.cpp', ['sequencer.md']],
    ['Plugins/Demo/Source/MovieRenderPipeline/Job.h', ['sequencer.md']],
    ['Source/Game/MovieRenderGraph/Output.cpp', ['sequencer.md']],
    ['Source/Game/Sequencer/Notes.md', []],
    ['Content/M_Glass.uasset', ['materials.md', 'asset-naming.md']],
    ['Content/Displays/MI_Sign.uasset', ['materials.md']],
    ['Plugins/Arc/Content/M_Ribbon.uasset', ['materials.md']],
    ['Plugins/Shop/Content/Signs/MI_Halo.uasset', ['materials.md']],
    ['Content/PM_Rock.uasset', ['asset-naming.md']],
    ['Content/PPM_Blur.uasset', ['asset-naming.md']],
    ['Content/MPC_Style.uasset', ['asset-naming.md']],
    ['Content/MF_Glow.uasset', ['asset-naming.md']],
    ['Content/T_Logo.uasset', ['asset-naming.md']],
    ['Content/SM_Board.uasset', ['asset-naming.md']],
    ['Content/MI_Glass.umap', ['asset-naming.md']],
    ['Materials/MI_Outside.uasset', ['asset-naming.md']],
    ['Source/Materials/MaterialTest.h', ['coding-standard.md']],
    ['Source/Game/Lighting/Bounce.cpp', ['rendering-lighting.md']],
    ['Plugins/Town/Source/Town/Rendering/Shadow.h', ['rendering-lighting.md']],
    ['Shaders/Water.usf', ['rdg-shaders.md']],
    ['Source/Game/Physics/ProjectileCollision.cpp', ['physics-collision.md']],
    ['Source/Game/Collision/Filter.h', ['physics-collision.md']],
    ['Source/Game/GeometryScripting/Cut.cpp', ['geometry-script.md']],
    ['Plugins/Tools/Source/Tools/DynamicMesh/Cut.h', ['geometry-script.md']],
    ['Plugins/Lab/Source/Lab/Chaos/Contact.cpp', ['physics-collision.md']],
    ['Source/Game/WorldPartition/Streaming.cpp', ['world-partition.md']],
    ['Plugins/Lab/Source/Lab/DataLayers/State.h', ['world-partition.md']],
    ['Source/Game/HLOD/Builder.cpp', ['world-partition.md']],
    ['Content/__ExternalActors__/Maps/Island/A/BC/Test.uasset', ['world-partition.md']],
    ['Content/__ExternalObjects__/Maps/Island/B/DE/Test.uasset', ['world-partition.md']],
    ['Content/Maps/Island.umap', []],
    ['Shaders/Common.ush', ['rdg-shaders.md']],
    ['Plugins/City/Shaders/Private/Sim.usf', ['rdg-shaders.md']],
    ['Source/Foo/Private/RDG/Draw.cpp', ['rdg-shaders.md']],
    ['Source/Sea/Private/WaveComputeShader.cpp', ['rdg-shaders.md']],
    ['Source/Foo/Private/RDG/Notes.md', []],
    ['Shaders/Notes.md', []],
    ['Saved/Content/Readme.txt', []],
    ['Config/DefaultGameplayTags.ini', ['gameplay-tags.md']],
    ['Plugins/P/Config/Tags/Town/Access.ini', ['gameplay-tags.md']],
    ['Config/Tags/Area.ini', ['gameplay-tags.md']],
    ['Source/Game/GameplayTags/World.h', ['gameplay-tags.md']],
    ['Source/Game/Private/GameGameplayTags.cpp', ['gameplay-tags.md']],
    ['Source/Game/GAS/MyGameplayTags.h', ['gameplay-abilities.md', 'gameplay-tags.md']],
    ['Source/Networking/Server.cpp', ['networking.md']],
    ['Source/Tags/Local.h', ['coding-standard.md']],
    ['Source/UI/AbilityButton.cpp', ['coding-standard.md']],
    ['Content/WBP_AbilityMenu.uasset', ['gameplay-ui.md']],
    ['Content/BP_AbilityPawn.uasset', ['blueprints.md', 'blueprint-authoring.md']],
    ['Config/DefaultInput.ini', []],
    ['Config/DefaultGame.ini', []],
    ['Source/Game.Build.cs', ['plugin-structure.md']],
    ['Game.uproject', ['plugin-structure.md']],
    ['Plugins/P/P.uplugin', ['plugin-packaging.md']],
  ]) {
    const rules = rulesFor(file);
    for (const name of expected) assert.ok(rules.includes(name), file + ' needs ' + name);
    for (const name of ['animation-rigging.md', 'game-features.md', 'gameplay-abilities.md', 'gameplay-animation.md', 'gameplay-tags.md', 'geometry-script.md', 'mass-entity.md', 'materials.md', 'pcg.md', 'physics-collision.md', 'rdg-shaders.md', 'rendering-lighting.md', 'sequencer.md', 'world-partition.md']) {
      if (!expected.includes(name)) assert.ok(!rules.includes(name), file + ' should skip ' + name);
    }
  }
  assert.deepEqual(rulesFor('Docs/Overview.md'), []);
  for (const file of [
    'Content/Lab/BP_Sign.uasset', 'Content/HUD/EUW_Tools.uasset', 'Source/Game/GameplayUI/Notes.md',
    'Source/Game/Player.cpp', 'Source/Game/Slate/Panel.cpp', 'Source/GameEditor/Details.cpp',
    'Plugins/Tools/Source/ToolsEditor/Tab.cpp', 'Source/Game/Game.Build.cs', 'Demo.uproject', 'Plugins/Tools/Tools.uplugin',
  ]) {
    assert.ok(!rulesFor(file).includes('gameplay-ui.md'), file);
  }
  for (const file of ['Source/Game/Player.cpp', 'Demo.uproject', 'Content/Lab/SM_Sign.uasset']) {
    assert.ok(!rulesFor(file).includes('blueprints.md'), file);
    assert.ok(!rulesFor(file).includes('blueprint-authoring.md'), file);
  }
  for (const file of ['Content/HUD/WBP_Pause.uasset', 'Content/ABP_Rider.uasset']) {
    assert.ok(!rulesFor(file).includes('blueprint-authoring.md'), file);
  }
  assert.ok(!rulesFor('Source/Game/Player.cpp').includes('enhanced-input.md'));
  assert.ok(!rulesFor('Source/Game/Input/Notes.md').includes('enhanced-input.md'));
  assert.ok(!rulesFor('Source/Game/SaveGames/README.md').includes('save-games.md'));
  assert.ok(!rulesFor('Source/Game/Backend/Profile.cpp').includes('save-games.md'));
  for (const file of ['Source/Game/AI/Readme.md', 'Source/Game/Player.cpp', 'Content/VFX/Trail.uasset']) {
    assert.ok(!rulesFor(file).some((name) => ['npc-ai.md', 'niagara.md'].includes(name)), file);
  }
});
