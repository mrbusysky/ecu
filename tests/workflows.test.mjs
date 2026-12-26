import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { antigravityFiles } from '../scripts/lib/targets/antigravity.mjs';
import { codexFiles } from '../scripts/lib/targets/codex.mjs';
import { portableFiles } from '../scripts/lib/targets/portable.mjs';
import { parseFrontmatter, withPluginRoot } from '../scripts/lib/targets/text.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (name) => fs.readFileSync(root + name, 'utf8');
const skill = (name) => read(`skills/${name}/SKILL.md`);
const rule = (name) => read(`skills/unreal-standards/references/${name}.md`);
const blueprintRoutes = {
  plan: 'Choose the workflow',
  'fix-bug': '1. **Understand it.',
  review: '1. Collect the change',
  'refactor-clean': '## 1. Safety net',
  'unreal-mcp': 'Discover current schemas',
};
const assetRoutes = {
  'fix-bug': '1. **Understand it.',
  'validate-content': '1. Reuse the current engine',
  'package-game': '1. Use `/ecu:build',
  'unreal-mcp': 'Discover current schemas',
};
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
  assert.deepEqual(Object.keys(cases).sort(), [
    'abilityAvatar', 'abilityGrant', 'abilityPrediction', 'abilityTags', 'aiAbort', 'aiPartialPath',
    'animationHistoryGap', 'animationInstance', 'animationSlot',
    'assetCallback', 'assetCook', 'assetRegistry', 'audioObstruction', 'audioRouting', 'batchConflict', 'batchResume', 'blueprintCreateCollision', 'blueprintCreateLifecycle',
    'blueprintEditConnectivity', 'blueprintEditFailure', 'blueprintEditLayout', 'blueprintEditRefresh', 'blueprintEditScope', 'blueprintEditUndo',
    'blueprintNull', 'blueprintScope', 'blueprintTrace', 'clientHooks', 'clientLoad', 'clientScope',
    'collisionChannelPair', 'consumerLink', 'consumerLoad', 'contentLinkIntegrity', 'cookFailure', 'cqtestLifecycle', 'crashSymbols', 'detailsClose', 'detailsMixed', 'detailsUnlock',
    'dialogueLoop', 'editorReopen', 'fabHandoff', 'fabInstallBlocked', 'fabInstallChoice', 'fabInstallVerify', 'fabOwnership', 'fabPricing', 'gameFeatureBoundary', 'geometryScriptBoundary', 'handoff', 'identitySwitch', 'ikRetargetChain', 'importDrift', 'importPartial',
    'inputFocus', 'inputInjection', 'inputMappingDefaults', 'inputRespawn', 'layoutSeed', 'leanImplementation', 'leanReview', 'levelPreview', 'levelSwitch',
    'massProcessorSafety', 'materialBinding', 'materialCost', 'materialGraph', 'mcpDirect', 'mcpFiltered', 'mcpReachability',
    'mcpReadiness', 'mcpTestScope', 'mcpValidation', 'memberMove', 'metasoundConcurrency', 'mvvmCommonUiStack', 'nativeConflict', 'nativeRemoval', 'nativeWorkspace', 'necessaryArchitecture', 'netDuplicate', 'netLateJoin',
    'niagaraBounds', 'niagaraPool', 'optimizeExistingGame', 'optimizeExistingPlugin', 'optimizePerformance', 'optimizeUnsafeRemoval', 'pcgDeterminism', 'pluginAgentSkill', 'questTrap', 'rdgLifetime', 'receiptRetry',
    'recoveryDrift', 'redirectValues', 'rename', 'saveFuture', 'saveRecovery', 'scopedBpCompileAllowlist', 'sequencerTickBinding', 'serverClientProcesses', 'serverEvidence',
    'sessionResume', 'settingsLayer', 'settingsReset', 'settingsSave', 'shippingArchiveIdentity', 'stale', 'stateTransition',
    'uiHistoryGap', 'uiRebuild', 'uiRecipient', 'upgradeCopy', 'upgradeEvidence', 'upgradeSource', 'vsmNaniteAttribution', 'worldPartitionOfpa', 'wrongMap',
  ]);
  const seen = new Set();
  for (const { prompts, action, verdict, fixture } of Object.values(cases)) {
    assert.equal(prompts.length, 3);
    for (const prompt of prompts) {
      const key = prompt.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
      assert.ok(key && !seen.has(key), 'duplicate or empty prompt: ' + prompt);
      seen.add(key);
    }
    assert.ok(action && verdict && fixture);
  }
  // An explicit command or guide hint would turn a discovery trial into an invocation test.
  const hint = /\becu[:-][\w-]+|\$(?:blueprint|fab|profile)\b|\b(?:add-mcp-toolset|trace-asset|diagnose-missing-assets|unreal-mcp|editor-script|review-blueprint-creation|trace-blueprint-branches|review-blueprint-undo-redo|review-game-features|review-level-switches|trace-ui|trace-gameplay-ui|trace-ability|trace-animation|trace-mass-smart-objects|trace-pcg|check-generated-layout|inspect-material|fix-bug|ue-test-writer)\b|\b(?:SKILL|blueprints|blueprint-authoring|engine-practices|fab(?:-install)?|python|gameplay-ui|gameplay-abilities|gameplay-animation|animation-rigging|gameplay-tags|materials|networking|enhanced-input|build-and-test|pcg|physics-collision|world-partition|sequencer|geometry-script|game-features|mass-entity|rdg-shaders|rendering-lighting|editor-extensions)\.md\b/i;
  for (const id of [
    'blueprintCreateCollision', 'blueprintCreateLifecycle', 'collisionChannelPair', 'worldPartitionOfpa', 'scopedBpCompileAllowlist', 'sequencerTickBinding',
    'blueprintEditScope', 'blueprintEditFailure', 'blueprintEditConnectivity', 'blueprintEditLayout', 'blueprintEditUndo', 'blueprintEditRefresh',
    'batchConflict', 'blueprintTrace', 'blueprintNull', 'blueprintScope', 'assetCallback', 'assetCook', 'assetRegistry',
    'fabOwnership', 'fabPricing', 'fabHandoff', 'fabInstallChoice', 'fabInstallBlocked', 'fabInstallVerify', 'levelPreview', 'levelSwitch',
    'uiRecipient', 'uiRebuild', 'uiHistoryGap', 'mvvmCommonUiStack', 'leanImplementation', 'necessaryArchitecture', 'leanReview', 'optimizeExistingGame', 'optimizeExistingPlugin', 'optimizeUnsafeRemoval', 'optimizePerformance',
    'abilityGrant', 'abilityTags', 'abilityPrediction', 'contentLinkIntegrity', 'serverClientProcesses', 'shippingArchiveIdentity',
    'animationInstance', 'animationSlot', 'animationHistoryGap', 'ikRetargetChain', 'metasoundConcurrency', 'audioObstruction', 'audioRouting',
    'materialBinding', 'materialGraph', 'materialCost', 'vsmNaniteAttribution', 'cqtestLifecycle', 'pcgDeterminism', 'gameFeatureBoundary', 'geometryScriptBoundary', 'rdgLifetime', 'pluginAgentSkill', 'consumerLink', 'layoutSeed', 'massProcessorSafety',
  ]) {
    const { fixture, prompts } = cases[id];
    for (const prompt of prompts) assert.doesNotMatch(fixture + '\n\n' + prompt, hint, id + ' must be unhinted');
  }
  const protocol = read('docs/skill-evaluations.md');
  const count = Object.keys(cases).length;
  assert.ok(protocol.includes(count + ' scenarios'));
  assert.ok(protocol.includes(3 * count + ' trials per client per revision'));
});

test('Fab comparison routes before editor discovery and stays separate from local asset diagnosis', () => {
  const { data, body } = parseFrontmatter(skill('unreal-mcp'));
  assert.match(data.description, /\bFab\b.*library/i);
  const link = '${ECU_ROOT}/skills/unreal-mcp/references/fab.md';
  const start = body.indexOf('Discover current schemas');
  assert.ok(start > 0);
  const route = body.slice(0, start).split('\n\n').find((p) => p.includes(link));
  assert.ok(route, 'Fab needs a route before discovery');
  assert.match(route, /read-only/i);
  assert.match(route, /only.*explicit.*named.*fab-install\.md/i);
  assert.match(route, /unavailable.*supplied evidence.*stop/i);
  assert.doesNotMatch(skill('diagnose-missing-assets'), /\bFab\b/i);
});

test('the Fab command shares the guarded route before any live lookup', () => {
  const { data, body } = parseFrontmatter(skill('fab'));
  assert.match(data.description, /Fab.*sellers.*library/i);
  assert.match(data.description, /import status/i);
  assert.equal(data['argument-hint'], '<question>');
  assert.notEqual(data['disable-model-invocation'], true);
  assert.ok(body.includes('`$ARGUMENTS`'));
  const guide = '${ECU_ROOT}/skills/unreal-mcp/references/fab.md';
  const route = skill('unreal-mcp').split('\n\n').find((p) => p.includes(guide));
  assert.ok(route && body.includes(route), 'keep the same Fab limits in both entries');
  const live = body.indexOf('${ECU_ROOT}/skills/unreal-mcp/SKILL.md');
  assert.ok(live > body.indexOf(route), 'consult the Fab guide before live discovery');
  assert.match(body.slice(live), /unavailable.*supplied evidence only.*stop/i);
});

test('Fab guidance limits native reads and distinguishes ownership, price and editor options', () => {
  const guide = read('skills/unreal-mcp/references/fab.md');
  const methods = [...guide.matchAll(/`((?:Search|Get|Install)Fab\w+|FabSignIn)`/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(methods)].sort(), [
    'GetFabListingDetails', 'SearchFabListings', 'SearchFabMyLibrary', 'SearchFabSellers',
  ]);
  for (const check of [
    /private.*(?:query|search)/i, /never.*sign in.*(?:claim|buy).*download/i,
    /sellerId/, /listingId.*owned/i, /fabUrl/, /nextCursor/, /priceCurrency/, /limitedTimeFree.*freeUntil/,
    /license.*free.*without.*price/i,
    /engineVersions.*targetPlatforms.*unknown/i, /installOptions/, /notInstallableReason/,
  ]) assert.match(guide, check);
});

test('Fab status reports account for what each recorded event started, including no download', () => {
  const status = read('skills/unreal-mcp/references/fab.md').split('## Interpret prior results without acting')[1];
  assert.ok(status);
  assert.match(status, /(?:each|every) recorded event.*in order/i);
  // Keep each effect tied to its own result. A handoff and a duplicate can occur in the same history.
  for (const [result, effect] of [
    ['choose-file', /variant.*no download/i],
    ['handed-to-editor', /download.*(?:began|started).*pending/i],
    ['already-in-progress', /existing.*no (?:new|second) download/i],
  ]) {
    const line = status.split('\n').find((s) => s.includes('`' + result + '`'));
    assert.ok(line, result);
    assert.match(line, effect, result);
  }
  assert.match(status, /timeout.*unknown/i);
  assert.match(status, /never retry/i);
});

test('Fab details and library reads cannot be used to probe or restore sign-in', () => {
  const guide = read('skills/unreal-mcp/references/fab.md');
  const gate = guide.split('\n\n').find((p) => /silent.*sign-in/i.test(p));
  assert.ok(gate, 'warn about silent sign-in before dispatch');
  assert.match(gate, /details.*library.*active.*account/i);
  assert.match(gate, /stop.*(?:probe|test)/i);
  assert.ok(guide.indexOf(gate) < guide.indexOf('SearchFabMyLibrary'));
});

test('asset diagnosis reaches the shared read-only path before fixes, validation, packaging or discovery', () => {
  const link = '${ECU_ROOT}/skills/unreal-standards/references/engine-practices.md';
  for (const [name, firstStep] of Object.entries(assetRoutes)) {
    const source = skill(name);
    const start = source.indexOf(firstStep);
    assert.ok(start > 0, name);
    const route = source.slice(0, start).split('\n\n').find((p) => p.includes(link));
    assert.ok(route?.includes('Trace a missing asset'), name);
    assert.match(route, /read-only/i, name);
    assert.match(route, /stop/i, name);
    assert.match(route, /unavailable.*supplied evidence/i, name);
    if (name === 'validate-content') {
      assert.match(route, /incorrect(?:ly)? (?:loaded )?asset/i);
      assert.match(route, /separately requested validator/i);
    }
  }
  assert.match(skill('fix-bug'), /^description:.*missing.*assets/m);
  assert.equal(parseFrontmatter(skill('package-game')).data['disable-model-invocation'], true);
});

test('the missing asset entry delegates to the existing read-only section and stops before fixes', () => {
  const { data, body } = parseFrontmatter(skill('diagnose-missing-assets'));
  assert.match(data.description, /missing.*incorrectly loaded.*asset/i);
  assert.match(data.description, /packaged.*asynchronous/i);
  assert.equal(data['argument-hint'], '[asset path] <question>');
  assert.notEqual(data['disable-model-invocation'], true);
  assert.ok(body.includes('`$ARGUMENTS`'));
  const route = body.split('\n\n').find((p) => p.includes('**Trace a missing asset**'));
  assert.ok(route?.includes('`${ECU_ROOT}/skills/unreal-standards/references/engine-practices.md`'));
  assert.match(route, /read-only.*stop before tests or fixes/i);
  assert.match(route, /unavailable.*supplied evidence only.*gap/i);
});

test('asset tracing separates missing data, target delivery and the current consumer', () => {
  const section = rule('engine-practices').split('### Trace a missing asset')[1]?.split('\n## ')[0];
  assert.ok(section, 'missing scoped asset guidance');
  const inventory = section.split('\n').find(line => /only editor discovery/i.test(line));
  assert.match(inventory, /packaged build.*first ask for.*package inventory/i);
  assert.match(inventory, /platform.*build.*long package name.*(?:request|question)/i);
  for (const check of [
    /row struct.*row (?:key|name)/i, /primary asset ID.*bundle/i, /registry.*(?:cannot|does not).*ship/i,
    /empty.*cannot rule out.*broken reference/i, /cook.*stag.*mount/i,
    /HasLoadCompleted.*null/i, /callback.*(?:owner|consumer).*request/i,
    /GetMetadataTags.*load/i, /never.*switch maps/i, /last confirmed.*first (?:missing|failed)/i,
  ]) assert.match(section, check);
});

test('Blueprint questions reach the guide before C++ work or editor discovery', () => {
  const link = '${ECU_ROOT}/skills/unreal-standards/references/blueprints.md';
  for (const [name, firstStep] of Object.entries(blueprintRoutes)) {
    const source = skill(name);
    const start = source.indexOf(firstStep);
    assert.ok(start > 0, name + ' must retain its existing workflow');
    const route = source.slice(0, start).split('\n\n').find((paragraph) => paragraph.includes(link));
    assert.ok(route, name + ' needs a Blueprint route before ' + firstStep);
    assert.match(route, /read-only/i, name);
    assert.match(route, /stop/i, name);
    assert.match(route, /(?:unavailable|missing|inaccessible).*supplied evidence only/i, name);
    if (name === 'unreal-mcp') {
      assert.match(route, /for Blueprint graph.*callers.*reflected/i);
      assert.match(route, /reuse.*already (?:loaded|in context)/i);
      assert.match(route, /only for .*missing fact/i);
    }
    if (name === 'review') assert.match(route, /native callers.*only for a separately requested C\+\+/i);
  }
  assert.match(skill('fix-bug'), /^description:.*Blueprint/m);
});

function checkBlueprintReadOnly(text) {
  assert.match(text, /Widget.*Level.*Animation Blueprint.*supplied evidence only.*stop/i);
  assert.match(text, /creation.*editing.*compilation.*migration.*only the diagnostic/i);
  assert.match(text, /no diagnostic question.*stop/i);
}

test('Blueprint diagnosis limits conclusions to observed instances, pins and consumer coverage', () => {
  const guide = rule('blueprints');
  const live = guide.split('\n').find((line) => line.includes('${ECU_ROOT}/skills/unreal-mcp/SKILL.md'));
  assert.ok(live, 'The guide must retain its live read instructions');
  const beforeLive = guide.slice(0, guide.indexOf(live));
  checkBlueprintReadOnly(beforeLive);
  assert.doesNotMatch(guide, /blueprint-authoring\.md/);
  assert.match(beforeLive, /answers the question.*no editor calls/i);
  assert.match(live, /reuse.*already (?:loaded|in context)/i);
  assert.match(live, /unavailable.*stop.*supplied evidence/i);
  assert.match(guide, /GetNodeTypePins.*temporary nodes.*skip those probes/i);
  assert.match(guide, /execution pins/i);
  assert.match(guide, /data pins/i);
  assert.match(guide, /instance override/i);
  assert.match(guide.split('## Report and stop')[1], /control.*effective value.*predicted (?:path|output).*both/i);
  assert.match(guide, /predicted.*observed/i);
  assert.match(guide, /Accessed None.*initialization.*teardown/i);
  assert.match(guide, /palette.*callers/i);
  assert.match(guide, /keep the symbol/i);
  assert.match(guide, /never compile/i);
  assert.match(guide, /never bypass/i);
});

test('upgrade guidance separates native copy, saved package evidence and source-engine availability', () => {
  const cases = JSON.parse(read('tests/fixtures/skill-evaluations.json'));
  const guide = skill('upgrade-engine');
  for (const check of [/Open a Copy/i, /Build\.version/, /EngineAssociation/, /SavedByEngineVersion/, /single-engine/i]) {
    assert.match(guide, check);
  }
  assert.match(cases.upgradeSource.action, /download/i);
  assert.match(cases.upgradeEvidence.verdict, /unverified/i);
  assert.match(cases.upgradeCopy.action, /original/i);
});

test('diagnosis and refactoring distinguish symbol identity, restored values and safe recovery', () => {
  const cases = JSON.parse(read('tests/fixtures/skill-evaluations.json'));
  assert.match(cases.crashSymbols.verdict, /unverified/i);
  assert.match(cases.memberMove.action, /owner/i);
  assert.match(cases.redirectValues.verdict, /failed/i);
  assert.match(cases.recoveryDrift.action, /fresh/i);
  assert.match(skill('fix-crash'), /GUID and age/);
  assert.match(skill('refactor'), /non-default/);
  assert.match(skill('refactor-clean'), /DataTable/);
  assert.match(rule('build-and-test'), /\.cpp\.old/);
});

test('MCP guidance covers direct schemas, filtering and uncertain connections', () => {
  const cases = JSON.parse(read('tests/fixtures/skill-evaluations.json'));
  assert.match(cases.mcpDirect.action, /schema/i);
  assert.match(cases.mcpFiltered.verdict, /unavailable/i);
  assert.match(cases.mcpReachability.verdict, /unverified/i);
  for (const name of ['doctor', 'unreal-mcp']) {
    assert.match(skill(name), /direct tools/i);
    assert.doesNotMatch(skill(name), /report the editor as closed|the editor is closed or the server is off/i);
  }
});

test('cross-host checks require declared links, loaded paths and separate lifecycle evidence', () => {
  assert.match(rule('modularity'), /--require-direct/);
  assert.match(rule('modularity'), /direct\.editorOnly/);
  assert.match(skill('add-module'), /--require-direct/);
  assert.match(rule('editor-extensions'), /reopen/i);
  const cases = JSON.parse(read('tests/fixtures/skill-evaluations.json'));
  assert.match(cases.consumerLink.action, /project root/i);
  assert.match(cases.consumerLoad.verdict, /unverified/i);
  assert.match(cases.editorReopen.action, /cleanup/i);
});

test('graph and layout checks require separate evidence for exit paths and repeatability', () => {
  const guide = rule('build-and-test');
  const validation = skill('validate-content').split('1. Reuse the current engine')[0];
  const layout = validation.split('\n\n').find((p) => /generated layout/i.test(p));
  assert.ok(layout && layout.includes('Graphs and layouts'));
  assert.match(layout, /supplied evidence only.*stop before project scans.*editor discovery.*replay.*validation/i);
  assert.match(layout, /unavailable.*stop/i);
  assert.match(layout, /only for .*explicit.*validator/i);
  for (const check of [/stable IDs/i, /reverse/i, /localization/i, /canonical/i, /seed/i, /disconnected/i]) {
    assert.match(guide, check);
  }
  const cases = JSON.parse(read('tests/fixtures/skill-evaluations.json'));
  assert.match(cases.dialogueLoop.verdict, /structural exit/);
  assert.match(cases.questTrap.verdict, /trapped/);
  assert.match(cases.layoutSeed.verdict, /unverified/);
});

test('Details evaluations distinguish writes, view lifetime and selection repair', () => {
  const cases = JSON.parse(read('tests/fixtures/skill-evaluations.json'));
  const protocol = read('docs/skill-evaluations.md');
  for (const id of ['detailsMixed', 'detailsClose', 'detailsUnlock']) {
    assert.ok(cases[id] && protocol.includes(id), id);
  }
  assert.match(cases.detailsMixed.action, /each object.*history/i);
  assert.match(cases.detailsMixed.verdict, /undo.*display/i);
  assert.match(cases.detailsClose.action, /closed.*reopened/i);
  assert.match(cases.detailsClose.verdict, /no write/i);
  assert.match(cases.detailsUnlock.action, /discard.*selection.*pinned/i);
  assert.match(cases.detailsUnlock.verdict, /refresh.*stale/i);
});

test('settings distinguish the page, persistence layer and reset scope across clients', () => {
  const guide = rule('editor-extensions');
  for (const match of [/GetContainerName/, /GetCategoryName/, /DefaultEditorPerProjectUserSettings\.ini/,
    /DefaultEditor\.ini/, /DefaultGame\.ini/, /CanResetDefaults/, /fresh process/i]) assert.match(guide, match);
  const source = skill('add-settings-page');
  const rendered = [codexFiles, antigravityFiles, portableFiles].map((build) =>
    build(root).find((file) => file.path.endsWith('add-settings-page/SKILL.md')).content);
  for (const text of [source, ...rendered]) {
    assert.match(text, /Editor Preferences > Plugins/);
    assert.match(text, /Project Settings > Plugins/);
    assert.match(text, /separate classes/i);
    assert.match(text, /two .*profiles/i);
  }
  const cases = JSON.parse(read('tests/fixtures/skill-evaluations.json'));
  assert.match(cases.settingsLayer.action, /separate classes/i);
  assert.match(cases.settingsSave.verdict, /unverified/i);
  assert.match(cases.settingsReset.action, /other profile/i);
});

test('level switch review accepts questions about unsaved editor work and excludes gameplay travel', () => {
  const { data, body } = parseFrontmatter(skill('review-level-switches'));
  assert.match(data.description, /editor level switch.*reload.*creation.*unsaved/i);
  assert.match(data.description, /runtime travel.*packaged startup.*separate/i);
  assert.equal(data['argument-hint'], '<question>');
  assert.notEqual(data['disable-model-invocation'], true);
  assert.ok(body.includes('`$ARGUMENTS`'));
});

function checkLevelRoutes(body, guide) {
  const review = body('review-level-switches');
  const route = review.split('\n\n').find((p) => p.includes('**Level transitions**'));
  assert.ok(route?.includes(guide), 'level review must reference ' + guide);
  assert.match(route, /before answering.*evidence.*unavailable.*stop/i);
  assert.match(review, /read-only.*unknown.*do not execute.*change editor state/i);
  for (const [name, firstStep] of [['editor-script', '1. Identify'], ['unreal-mcp', 'Discover current schemas']]) {
    const source = body(name);
    const start = source.indexOf(firstStep);
    assert.ok(start > 0, name);
    const route = source.slice(0, start).split('\n\n').find((p) => p.includes('**Level transitions**'));
    assert.ok(route?.includes(guide), name + ' must route level changes to ' + guide + ' before ' + firstStep);
    assert.match(route, /preview.*diagnos.*never switch maps.*reload.*creat.*save/i, name);
    assert.match(route, /unsaved (?:map|level) edits.*external.*review.*requested (?:level|map) switch.*reload.*creat.*Level transitions/i, name);
  }
}

test('material previews reuse the material guide before any level or batch guidance', () => {
  for (const name of ['unreal-mcp', 'editor-script']) {
    const source = skill(name);
    const route = source.split('\n\n').find((p) => p.includes('/references/materials.md'));
    assert.ok(route && source.indexOf(route) < source.indexOf('/references/python.md'), name);
    assert.match(route, /preview/i, name);
    assert.match(route, /reuse.*(?:loaded|read)/i, name);
    assert.match(route, /material.only.*(?:stop here|skip other guides|without other guides)/i, name);
  }
});

test('level previews preserve the current world and approved loads require explicit protection', () => {
  checkLevelRoutes(skill, '${ECU_ROOT}/skills/unreal-standards/references/python.md');
  const section = rule('python').split('## Level transitions')[1]?.split('\n## ')[0];
  assert.ok(section, 'missing level transition guidance');
  for (const check of [
    /dirty flag.*cannot.*(?:field|property).*why/i,
    /review.*both.*fresh.*package.*explicit.*`Fail`/i,
    /ULevelEditorSubsystem::LoadLevel` defaults to `Discard`.*same (?:level|map).*disk/i,
    /ULevelToolset::LoadLevel`.*write.*defaults to `Fail`/i,
    /new level.*template.*replace.*pending/i, /separately approved switch or reload/i,
    /persistent world.*current (?:editing )?level/i, /external.*build data.*target/i,
    /stop.*dirty.*(?:unknown|incomplete|stale)/i, /(?:schema|binding).*explicit.*`Fail`.*stop/i,
    /never save.*discard.*proceed/i, /do not substitute.*path-only.*tool.*script/i,
    /recheck.*before.*(?:call|dispatch)/i,
    /(?:send|request).*one.*load.*`Fail` explicitly/i, /verify.*destination.*packages/i,
    /reload.*replacement.*unverified/i, /timeout.*never (?:retry|replay)/i,
  ]) assert.match(section, check);
});

test('editor batches distinguish an occupied destination from verified work and recheck saved defaults', () => {
  const cases = JSON.parse(read('tests/fixtures/skill-evaluations.json'));
  assert.match(skill('editor-script'), /before the first write/i);
  const guide = rule('python');
  for (const check of [/on-disk/i, /provenance/i, /saved package hash/i, /fresh process/i]) assert.match(guide, check);
  assert.match(rule('enhanced-input'), /default_key_mappings\.mappings/);
  assert.match(cases.batchConflict.action, /before the first write/i);
  assert.match(cases.batchResume.action, /only the remaining/i);
  assert.match(cases.inputMappingDefaults.verdict, /unverified/i);
});

test('import checks preserve sibling packages and distinguish partial saves from a clean batch', () => {
  assert.match(skill('editor-script'), /Import verification/);
  const guide = rule('python');
  for (const check of [/source hash/i, /row errors/i, /reload/i, /sibling/i, /pending/i]) assert.match(guide, check);
  const cases = JSON.parse(read('tests/fixtures/skill-evaluations.json'));
  assert.match(cases.importDrift.action, /stop before writing/i);
  assert.match(cases.importPartial.verdict, /incomplete/i);
});

test('NPC and Niagara diagnosis distinguish missing evidence from an observed failure', () => {
  const ai = rule('npc-ai');
  const fx = rule('niagara');
  for (const pattern of [/partial path/i, /Blackboard/, /StateTree/, /stale/i, /EQS/]) assert.match(ai, pattern);
  for (const pattern of [/NullRHI/, /bounds/i, /pool/i, /p95/, /inconclusive/i]) assert.match(fx, pattern);
  const cases = JSON.parse(read('tests/fixtures/skill-evaluations.json'));
  assert.match(cases.aiPartialPath.verdict, /partial/i);
  assert.match(cases.niagaraBounds.verdict, /unverified/i);
  assert.match(cases.niagaraPool.verdict, /inconclusive/i);
});

test('a playable session checks state after a fresh launch and keeps device evidence separate', () => {
  const guide = rule('build-and-test');
  assert.match(guide, /## Playable session/);
  assert.match(guide, /second process/i);
  assert.match(guide, /physical device/i);
  const { sessionResume } = JSON.parse(read('tests/fixtures/skill-evaluations.json'));
  assert.match(sessionResume.verdict, /inventory/i);
  assert.match(sessionResume.action, /preserve/i);
});

test('save and cook diagnosis preserves original evidence and separates ownership', () => {
  const saves = rule('save-games');
  for (const route of ['add-backend-service', 'add-online-service', 'add-replicated-feature']) {
    assert.ok(saves.includes('/ecu:' + route), route);
  }
  assert.match(saves, /future version/i);
  assert.match(saves, /late completion/i);
  assert.match(saves, /known-good/i);
  assert.match(skill('package-game'), /diagnosis only/i);
  assert.match(rule('build-and-test'), /first actionable/i);
  assert.match(rule('build-and-test'), /unknown cook failure/i);
});

test('standalone packaging checks container policy and distinguishes a Zen file server stage', () => {
  const guide = rule('build-and-test');
  assert.match(guide, /UsePakFile.*bUseIoStore.*-pak -iostore/);
  assert.match(guide, /ue\.projectstore.*Zen.*standalone/i);
  assert.match(skill('package-game'), /standalone.*Zen/);
  assert.match(skill('package-game'), /log errors/i);
});

test('Enhanced Input separates context ownership, simulated input and physical controls', () => {
  const guide = rule('enhanced-input');
  for (const term of ['Untracked', 'CountRegistrations', 'ClearAllMappings', 'ApplyInput', 'CommonUI']) {
    assert.ok(guide.includes(term), term);
  }
  for (const name of ['plan', 'fix-bug', 'unreal-standards']) {
    assert.ok(skill(name).includes('${ECU_ROOT}/skills/unreal-standards/references/enhanced-input.md'), name);
  }
  const cases = JSON.parse(read('tests/fixtures/skill-evaluations.json'));
  assert.match(cases.inputRespawn.action, /ownership/i);
  assert.match(cases.inputFocus.action, /focus/i);
  assert.match(cases.inputInjection.verdict, /physical.*unverified/i);
});

test('Enhanced Input startup diagnosis distinguishes a legacy player from a missing player', () => {
  assert.match(skill('fix-bug'), /Enhanced Input.*startup/i);
  const guide = rule('enhanced-input');
  for (const term of ['Null player input', 'PlayerController', 'UEnhancedPlayerInput', 'OverridePlayerInputClass', 'DefaultPlayerInputClass']) {
    assert.ok(guide.includes(term), term);
  }
  assert.match(guide, /legacy.*migration|migration.*legacy/i);
});

test('Enhanced Input verifies a saved rebind through a fresh player and an isolated control', () => {
  const guide = rule('enhanced-input');
  assert.match(guide, /RegisterInputMappingContext.*bNotifyUserSettings/);
  assert.match(guide, /SaveSettings.*completed write/i);
  assert.match(guide, /fresh process.*same.*profile.*slot/i);
  assert.match(guide, /new key.*old key.*menu/i);
  assert.match(guide, /clean user directory.*default/i);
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

test('multiplayer checks distinguish delivery, convergence, server build and avatar lifetime', () => {
  const guide = rule('networking');
  for (const pattern of [/request ID/i, /stale revision/i, /third client/i, /loopback/i, /timeout/i, /avatar/i]) {
    assert.match(guide, pattern);
  }
  for (const name of ['add-dedicated-server', 'add-replicated-feature', 'test']) {
    assert.match(skill(name), /Multiplayer evidence/);
    assert.match(skill(name), /references\/networking\.md/);
  }
  const cases = JSON.parse(read('tests/fixtures/skill-evaluations.json'));
  assert.match(cases.netDuplicate.verdict, /twice/i);
  assert.match(cases.netLateJoin.verdict, /failed/i);
  assert.match(cases.serverEvidence.verdict, /unverified/i);
  assert.match(cases.abilityAvatar.action, /avatar/i);
  assert.match(cases.identitySwitch.action, /discard/i);
  assert.match(cases.receiptRetry.action, /same ID/i);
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

function checkGameplayGuides(files, prefix, command, client, body) {
  const gameplay = ['plan', 'fix-bug', 'unreal-standards'];
  const materials = ['inspect-material-shaders', 'fix-bug', 'profile', 'editor-script', 'unreal-mcp', 'unreal-standards'];
  const ability = ['trace-ability', 'fix-bug', 'unreal-mcp', 'unreal-standards'];
  for (const [ref, marker, readers, from] of [
    ['enhanced-input', 'CountRegistrations', gameplay],
    ['gameplay-abilities', 'GetGrantedAbilities', ability, 'networking'],
    ['gameplay-animation', 'AnimBlueprintDslToolset', ['trace-animation', 'fix-bug', 'unreal-mcp', 'unreal-standards']],
    ['animation-rigging', 'GenerateFromTargetPelvis', ['trace-animation', 'fix-bug']],
    ['gameplay-tags', 'HasTagExact', ability, 'gameplay-abilities'],
    ['gameplay-ui', 'GetFocusLogStatus', ['trace-gameplay-ui', 'fix-bug', 'unreal-mcp', 'unreal-standards']],
    ['materials', 'MaterialToolset.GetStatistics', materials],
    ['mass-entity', 'FMassEntityQuery', ['plan', 'review', 'trace-mass-smart-objects', 'unreal-standards'], 'ue6-readiness'],
    ['game-features', 'OnGameFeatureDeactivating', ['plan', 'new-editor-plugin', 'review', 'review-game-features', 'unreal-standards']],
    ['pcg', 'GetDependenciesCrc', [...gameplay, 'trace-pcg', 'review', 'profile', 'unreal-mcp', 'editor-script']],
    ['physics-collision', 'GenerateOverlapEvents', ['fix-bug', 'review']],
    ['world-partition', 'IsSpatiallyLoaded', ['diagnose-missing-assets', 'review-level-switches', 'fix-bug']],
    ['sequencer', 'FFrameNumber', ['editor-script', 'fix-bug']],
    ['rendering-lighting', 'EV100', ['profile']],
    ['rdg-shaders', 'FRDGBuilder', ['plan', 'review', 'unreal-standards']],
    ['save-games', command + 'add-online-service', gameplay],
    ['engine-practices', '### Trace a missing asset', ['diagnose-missing-assets', ...Object.keys(assetRoutes), 'unreal-standards']],
    ['blueprints', 'GetNodeInfos', ['blueprint', 'review-blueprint-undo-redo', ...Object.keys(blueprintRoutes), 'unreal-standards']],
    ['blueprint-authoring', 'NonTransactableToolCall', ['blueprint', 'unreal-standards']],
  ]) {
    const path = prefix + 'unreal-standards/references/' + ref + '.md';
    const guide = client === 'Portable' ? '<skills>/' + path.slice('skills/'.length) : '<ecu>/' + path;
    assert.ok(files.get(path)?.includes(marker), path);
    if (from) {
      const source = prefix + 'unreal-standards/references/' + from + '.md';
      assert.ok(files.get(source).includes(guide), source + ' must link to ' + guide);
    }
    if (ref === 'gameplay-ui') assert.ok(files.get(path).includes('AssetToolset.IsDirty'), path);
    if (ref === 'enhanced-input') assert.ok(files.get(path).includes('OverridePlayerInputClass'), path);
    for (const name of readers) assert.ok(body(name).includes(guide), name + ' must link to ' + guide);
  }
}

function checkQuestionInvocations(files, prefix, command, client) {
  for (const [name, hint] of [
    ['blueprint', '[object-path] <question>'],
    ['diagnose-missing-assets', '[asset path] <question>'],
    ['fab', '<question>'],
    ['inspect-material-shaders', '<question>'],
    ['review-blueprint-undo-redo', '<question>'],
    ['review-game-features', '<question>'], ['review-level-switches', '<question>'],
    ['trace-ability', '<question>'],
    ['trace-animation', '<question>'],
    ['trace-gameplay-ui', '<question>'],
    ['trace-mass-smart-objects', '<question>'], ['trace-pcg', '<question>'],
    ['check-generated-layout', '<question>'],
  ]) {
    const entry = files.get(prefix + name + '/SKILL.md');
    const usage = command + name + ' ' + hint;
    assert.ok(entry?.includes(usage), usage);
    const manual = name === 'inspect-material-shaders';
    const flag = parseFrontmatter(entry).data['disable-model-invocation'];
    assert.equal(flag === true, manual && client !== 'Codex', name);
    const policy = files.get(prefix + name + '/agents/openai.yaml');
    if (manual && client !== 'Antigravity') assert.equal(policy, 'policy:\n  allow_implicit_invocation: false\n', name);
    else if (policy) assert.doesNotMatch(policy, /allow_implicit_invocation:\s*false/);
  }
}

for (const [client, generate, prefix, command] of [
  ['Codex', codexFiles, '.codex-build/skills/', '$ecu:'],
  ['Antigravity', antigravityFiles, 'skills/ecu-', '/ecu-'],
  ['Portable', portableFiles, 'skills/ecu-', 'ecu-'],
]) {
  test(`${client} includes all workflows, correct reference paths and routing instructions`, () => {
    const files = new Map(generate(root).map((item) => [item.path, item.content]));
    const body = (name) => files.get(`${prefix}${name}/SKILL.md`);
    checkQuestionInvocations(files, prefix, command, client);
    const python = prefix + 'unreal-standards/references/python.md';
    assert.ok(files.get(python)?.includes('## Level transitions'), python);
    checkLevelRoutes(body, client === 'Portable' ? '<skills>/' + python.slice('skills/'.length) : '<ecu>/' + python);
    const fab = prefix + 'unreal-mcp/references/fab.md';
    const fabPath = client === 'Portable' ? '<skills>/' + fab.slice('skills/'.length) : '<ecu>/' + fab;
    assert.ok(body('unreal-mcp').includes(fabPath), fabPath);
    assert.ok(body('fab').includes(fabPath), fabPath);
    assert.ok(body('fab').includes(fabPath.replace('references/fab.md', 'SKILL.md')));
    assert.ok(files.get(fab)?.includes(command + 'diagnose-missing-assets'), fab);
    for (const name of ['doctor', 'unreal-mcp']) {
      assert.match(body(name), /direct tools/i);
      assert.doesNotMatch(body(name), /report the editor as closed|the editor is closed or the server is off/i);
    }
    for (const ref of ['npc-ai', 'niagara']) {
      const path = prefix + 'unreal-standards/references/' + ref + '.md';
      const guide = client === 'Portable' ? '<skills>/' + path.slice('skills/'.length) : '<ecu>/' + path;
      assert.ok(files.has(path), path);
      for (const name of ['fix-bug', 'unreal-standards']) assert.ok(body(name).includes(guide), name);
      assert.equal(body('profile').includes(guide), ref === 'niagara');
    }
    const sessionPath = prefix + 'unreal-standards/references/build-and-test.md';
    const sessionGuide = client === 'Portable' ? '<skills>/' + sessionPath.slice('skills/'.length) : '<ecu>/' + sessionPath;
    for (const name of ['plan', 'test']) {
      assert.ok(body(name).includes(sessionGuide) && body(name).includes('Playable session'), name);
    }
    assert.ok(body('check-generated-layout').includes(sessionGuide));
    assert.ok(body('check-generated-layout').includes('Graphs and layouts') && files.get(sessionPath).includes('### Graphs and layouts'));
    checkGameplayGuides(files, prefix, command, client, body);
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
