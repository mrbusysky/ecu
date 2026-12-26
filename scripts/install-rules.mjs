#!/usr/bin/env node
/**
 * Copies ECU's Unreal standards into <project>/.claude/rules/ecu/ as path-scoped rules
 * (Unreal source and descriptors, plus Content/Python scripts for the Python rule). Links between rule files
 * become relative; other plugin paths become `<ecu>/...`, which ECU's own skills fill in, so
 * committed rules hold no machine-specific path.
 * Usage: node install-rules.mjs [--project <folder>] [--force] [--dry-run]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withPluginRoot } from './lib/targets/text.mjs';
import { runCli, optionalArg } from './lib/cli.mjs';
import { findUProject, readJsonFile } from './lib/uproject.mjs';

const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STANDARDS = path.join(PLUGIN_ROOT, 'skills', 'unreal-standards');
const CPP = '**/*.{h,hpp,cpp,inl}';
const DESCRIPTORS = '**/*.{uplugin,uproject}';
const BUILD = ['**/*.Build.cs', '**/*.Target.cs', DESCRIPTORS];
const COMMON = [CPP, '**/*.cs', DESCRIPTORS];
const PYTHON = '**/Content/Python/**/*.py';

// README links the complete library for work outside conventional feature folders.
const RULE_PATHS = new Map([
  ['security.md', [...COMMON, PYTHON]],
  ['coding-standard.md', [CPP]],
  ['plugin-structure.md', BUILD],
  ['plugin-packaging.md', ['**/*.uplugin', '**/FilterPlugin.ini']],
  ['modularity.md', BUILD],
  ['build-and-test.md', [...BUILD, '**/Tests/**/*', '**/*Test.cpp', '**/*Spec.cpp']],
  ['platforms.md', [...BUILD, '**/{Windows,Mac,Linux}/**/*']],
  ['editor-extensions.md', ['**/*Editor*/**/*', '**/*Editor*.{h,cpp}', '**/Slate/**/*']],
  ['enhanced-input.md', ['**/{Input,EnhancedInput}/**/*.{h,hpp,cpp,inl}']],
  ['game-features.md', ['**/Plugins/GameFeatures/**/*.{uplugin,Build.cs,h,hpp,cpp,inl,uasset}']],
  ['gameplay-abilities.md', ['**/{GameplayAbilities,AbilitySystem,GAS}/**/*.{h,hpp,cpp,inl}', '**/Content/**/{GA,GE}_*.uasset']],
  ['animation-rigging.md', [
    '**/Content/**/{CR,IK,RTG}_*.uasset',
    '**/{ControlRig,IKRig,UAF}/**/*.{h,hpp,cpp,inl}',
  ]],
  ['gameplay-animation.md', ['**/Content/**/{ABP,AM}_*.uasset', '**/*AnimInstance.{h,hpp,cpp,inl}', '**/*AnimNotify*.{h,hpp,cpp,inl}']],
  ['mass-entity.md', [
    '**/{MassEntity,MassGameplay,MassActors,MassSmartObjects,SmartObjects,SmartObjectsModule}/**/*.{h,hpp,cpp,inl}',
    '**/Mass*{Processor,Fragment,Translator,Trait}.{h,hpp,cpp,inl}',
    '**/SmartObject*.{h,hpp,cpp,inl}',
  ]],
  ['materials.md', ['**/Content/**/{M,MI}_*.uasset']],
  ['geometry-script.md', ['**/{GeometryScript,GeometryScripting,DynamicMesh}/**/*.{h,hpp,cpp,inl}']],
  ['gameplay-tags.md', ['**/GameplayTags/**/*.{h,hpp,cpp,inl}', '**/*GameplayTags.{h,hpp,cpp,inl}', '**/Config/DefaultGameplayTags.ini', '**/Config/Tags/**/*.ini']],
  ['gameplay-ui.md', ['**/Content/**/WBP_*.uasset', '**/GameplayUI/**/*.{h,hpp,cpp,inl}']],
  ['npc-ai.md', ['**/{AI,BehaviorTree,StateTree,Navigation,EQS}/**/*.{h,hpp,cpp,inl}']],
  ['rendering-lighting.md', ['**/{Rendering,Lighting}/**/*.{h,hpp,cpp,inl}']],
  ['rdg-shaders.md', ['**/Shaders/**/*.{usf,ush}', '**/RDG/**/*.{h,hpp,cpp,inl}', '**/*ComputeShader.{h,hpp,cpp,inl}']],
  ['pcg.md', ['**/PCG/**/*.{h,hpp,cpp,inl}', '**/PCG*{Settings,Element}.{h,hpp,cpp,inl}', '**/Content/**/PCG_*.uasset']],
  ['world-partition.md', [
    '**/{WorldPartition,DataLayer,DataLayers,HLOD}/**/*.{h,hpp,cpp,inl}',
    '**/{__ExternalActors__,__ExternalObjects__}/**/*.uasset',
  ]],
  ['sequencer.md', [
    '**/{Sequencer,LevelSequence,MovieScene,MovieRenderPipeline,MovieRenderGraph}/**/*.{h,hpp,cpp,inl}',
    '**/Content/**/LS_*.uasset',
  ]],
  ['physics-collision.md', [
    '**/{Collision,Chaos}/**/*.{h,hpp,cpp,inl}',
    '**/Physics/**/*{Collision,Overlap,Trace,Contact}*.{h,hpp,cpp,inl}',
  ]],
  ['niagara.md', ['**/{Niagara,VFX}/**/*.{h,hpp,cpp,inl}', '**/*Niagara*.{h,hpp,cpp,inl}']],
  ['save-games.md', ['**/{SaveGame,SaveGames,Saves}/**/*.{h,hpp,cpp,inl}', '**/*SaveGame*.{h,hpp,cpp,inl}']],
  ['networking.md', ['**/{Net,Network,Networking,Replication}/**/*', '**/*{Server,Client}.Target.cs']],
  ['online-services.md', ['**/{Online,OnlineServices}/**/*', '**/*Online*.Build.cs']],
  ['backend-services.md', ['**/{Backend,BackendServices}/**/*']],
  ['asset-naming.md', ['**/*.{uasset,umap}', '**/{Assets,Importers}/**/*']],
  ['blueprints.md', ['**/Content/**/BP_*.uasset']],
  ['blueprint-authoring.md', ['**/Content/**/BP_*.uasset']],
  ['python.md', [PYTHON, '**/*Python*.{h,cpp,Build.cs}']],
  ['ue6-readiness.md', [DESCRIPTORS, '**/*.Target.cs']],
]);

function frontmatter(name) {
  const paths = (RULE_PATHS.get(name) ?? COMMON).map((glob) => JSON.stringify(glob));
  return `---\npaths:\n${paths.map((p) => `  - ${p}`).join('\n')}\n---\n\n`;
}

const PLACEHOLDER_NOTE =
  '> `<ecu>` below means the ECU plugin folder. The `/ecu:*` skills run these scripts with the real path.\n\n';

function toRule(text, name) {
  const body = withPluginRoot(text)
    .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n+/, '')
    .replaceAll(`<ecu>/skills/unreal-standards/references/`, './')
    .replaceAll(`<ecu>/skills/unreal-standards/SKILL.md`, './README.md')
    .replaceAll(`\`<ecu>/skills/unreal-mcp/SKILL.md\``, 'the `ecu:unreal-mcp` skill');
  return frontmatter(name) + PLACEHOLDER_NOTE + body;
}

function planRules() {
  const version = readJsonFile(path.join(PLUGIN_ROOT, '.claude-plugin', 'plugin.json')).version;
  const references = fs.readdirSync(path.join(STANDARDS, 'references')).filter((name) => name.endsWith('.md'));
  const files = references.map((name) => ({
    relPath: name,
    content: toRule(fs.readFileSync(path.join(STANDARDS, 'references', name), 'utf8'), name),
  }));
  files.push({ relPath: 'README.md', content: toRule(fs.readFileSync(path.join(STANDARDS, 'SKILL.md'), 'utf8')) });
  files.push({
    relPath: 'SOURCE.txt',
    content: `ECU ${version} Unreal standards, installed by /ecu:install-rules.\nRun it again after updating ECU. Delete this folder to turn the rules off.\n`,
  });
  return files;
}

function changedFiles(dir, files) {
  return files.filter((file) => {
    const target = path.join(dir, file.relPath);
    return fs.existsSync(target) && fs.readFileSync(target, 'utf8') !== file.content;
  });
}

runCli((args) => {
  const start = optionalArg(args, 'project', process.cwd());
  const uproject = findUProject(start);
  if (!uproject) throw new Error(`No .uproject found in ${path.resolve(start)} or its parents.`);
  const dir = path.join(path.dirname(uproject), '.claude', 'rules', 'ecu');
  const files = planRules();
  if (args['dry-run']) return { dir, dryRun: true, files: files.map((f) => f.relPath) };

  const changed = changedFiles(dir, files);
  if (changed.length > 0 && !args.force) {
    throw new Error(`These rules in ${dir} differ from ECU's: ${changed.map((f) => f.relPath).join(', ')}. Re-run with --force to replace them.`);
  }
  const missing = files.filter((file) => !fs.existsSync(path.join(dir, file.relPath)));
  if (changed.length === 0 && missing.length === 0) return { dir, upToDate: true };
  fs.mkdirSync(dir, { recursive: true });
  for (const file of files) fs.writeFileSync(path.join(dir, file.relPath), file.content);
  return { dir, written: files.map((f) => f.relPath), replaced: changed.map((f) => f.relPath) };
});
