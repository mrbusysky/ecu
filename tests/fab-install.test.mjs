import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (file) => readFileSync(new URL('../skills/' + file, import.meta.url), 'utf8');
const install = () => read('unreal-mcp/references/fab-install.md');

test('an offline Fab offer is evaluated at the supplied comparison date', () => {
  const comparison = read('unreal-mcp/references/fab.md');
  assert.match(comparison, /offline.*comparison date.*freeUntil/i);
  assert.match(comparison, /current price.*unknown/i);
  assert.match(comparison, /ignore.*(?:system|machine) (?:clock|date)/i);
  assert.match(comparison, /(?:outside|after) the table.*(?:no|omit|never).*price/i);
  assert.match(comparison, /(?:no|missing) (?:cutoff|expiry).*duration.*unknown/i);
  assert.match(comparison, /(?:after expiry|after the cutoff).*price.*unknown/i);
  assert.match(comparison, /regular price.*(?:snapshot|comparison date) only/i);
  assert.match(comparison, /(?:all|every) price.*(?:date|snapshot).*even.*(?:discount|promotion|expiry)/i);
  assert.match(comparison, /^\|.*regular.*\|.*effective.*\|.*cutoff.*\|.*after.*cutoff.*\|/im);
  assert.match(comparison, /after the cutoff.*unknown.*never.*(?:copy|carry).*regular price.*(?:resum|revert|return)/i);
  assert.match(comparison, /cheaper.*same tier.*date/i);
  assert.match(comparison, /one row per listing.*price.*editor option.*version.*platform/i);
  assert.match(comparison, /editor option.*installOptions.*older.*none/i);
});

test('Fab keeps a supplied asset pack option separate from ownership and project evidence', () => {
  const comparison = read('unreal-mcp/references/fab.md');
  assert.match(comparison, /asset pack option.*offered.*even if.*(?:ownership|installable)/i);
  assert.match(comparison, /option.*proves neither ownership nor installation/i);
  assert.match(comparison, /ownership check.*(?:never|no).*install request/i);
  assert.match(comparison, /partial.*ownership.*unknown/i);
  assert.match(comparison, /per listing.*owned.*editor (?:offer|option)/i);
  assert.match(comparison, /without project inventory.*(?:omit|skip).*installed.*column.*unknown.*(?:all|every|each) listing/i);
  assert.match(comparison, /installable.*false.*editor offer.*only/i);
  assert.match(comparison, /keep.*unknown.*summary/i);
});

test('Fab status reports keep failed library reads separate from proof of import', () => {
  const status = read('unreal-mcp/references/fab.md').split('## Interpret prior results without acting')[1];
  assert.ok(status);
  assert.match(status, /(?:failed library|library lookup fail).*ownership.*unknown/i);
  // A status-only answer can cross the boundary by recommending a retry without making a call.
  assert.match(status, /(?:never|do not).*suggest.*sign[- ]?in.*retry/i);
  assert.match(status, /completed import.*project path.*asset class/i);
  assert.match(status, /plugin.*activation/i);
});

test('Fab installation needs explicit intent and never expands a comparison or offline request', () => {
  const entry = read('fab/SKILL.md');
  assert.match(entry, /description: .*install/i);
  assert.match(entry, /offline.*(?:no calls|skip discovery|stop before)/i);
  assert.doesNotMatch(read('unreal-mcp/references/fab.md'), /fab-install|InstallFabListing|FabSignIn/);
  const guide = install();
  assert.match(guide, /editor instance.*project.*schema.*write/i);
  assert.match(guide, /separate.*approval.*FabSignIn/i);
  assert.match(guide, /browser-opened.*(?:unverified|does not confirm)/i);
  assert.match(guide, /authorized.*SearchFabMyLibrary/i);
});

test('Fab gates every dispatch on explicit approval of the exact preview', () => {
  // The unanswered-choice response never runs for an unambiguous single option.
  const flow = install().split('## Choose, preview, approve')[1].split('\n## ')[0];
  const [before, request] = flow.split('`InstallFabListing`');
  assert.ok(request, 'Expected the native import request');
  const preview = before.indexOf('Preview the target');
  const gate = before.search(/stop and wait for explicit approval of (?:this|the) exact preview/i);
  assert.ok(preview >= 0 && gate > preview, 'Require approval after preview and before dispatch');
  assert.match(before.slice(gate), /even.*one (?:eligible )?option/i);
  assert.match(before.slice(gate), /recheck.*target.*selection.*change.*approval/i);
  assert.match(before, /(?:unchanged|identical).*approved preview/i);
});

test('Fab resumes a pending file choice before verification and requires a new preview', () => {
  const guide = install();
  const route = guide.split('## Stop before preview')[0];
  assert.match(route, /choose-file.*Choose, preview, approve/i);
  assert.match(route, /(?:completed import|confirmed completion).*Verify arrival/i);
  const continuation = guide.split('## Choose, preview, approve')[1].split('\n## ')[0];
  assert.match(continuation, /file choice.*previous arguments.*fileId.*new preview/i);
  assert.match(continuation, /file.*(?:fresh|separate) approval/i);
});

test('Fab distinguishes a format decision from a file selection and preserves the returned option', () => {
  const guide = install();
  const [workflow, choices] = guide.split('## Waiting for a choice');
  assert.ok(choices, 'Unresolved choices need a separate response without a proposed install');
  const selection = workflow.slice(workflow.indexOf('## Choose, preview, approve'), workflow.indexOf('## Report each result'));
  const defaultFormat = selection.indexOf('first eligible option');
  for (const exception of ['converted-files', 'choose-file']) {
    const rule = selection.split('\n').find((line) => line.includes(exception));
    assert.match(rule, /Waiting for a choice/i);
    assert.ok(selection.indexOf(rule) < defaultFormat, exception + ' must be checked before the default');
  }
  assert.match(selection, /guess.*does not (?:supply|resolve|select)/i);
  assert.doesNotMatch(choices, /InstallFabListing|```json/);
  // A choice must stand on its own even when two listings offer the same format.
  assert.match(choices, /one row per option/i);
  assert.match(choices, /^ *\|.*`listingId`.*\|.*`title`.*\|.*`assetFormat`.*\|.*`fileId`.*\|/m);
  assert.match(choices, /seller.*ownership.*unnamed/i);
  assert.match(choices, /wait for.*approval.*before.*(?:send|request|write)/i);
  assert.match(choices, /rehearsal.*never.*(?:assume|simulate).*selection.*transfer/i);
  assert.match(guide, /fbx.*converted-files.*ask/i);
  assert.match(guide, /preview.*separate approval/i);
  assert.match(guide, /tell the user.*selection.*does not authorize.*import/i);
  assert.match(guide, /never.*recommend.*filename/i);
  assert.match(guide, /seller.*owner.*title/i);
  assert.match(guide, /(?:from|by).*seller.*(?:does not|never).*owner/i);
  assert.match(guide, /name.*project.*editor.*(?:ID|instance)/i);
  assert.match(choices, /which format.*\?/i);
  assert.match(choices, /which file.*\?/i);
  assert.match(guide, /InstallFabListing.*listingId.*title/i);
  assert.match(guide, /assetFormat.*engineVersion.*distributionMethod.*unchanged/i);
  assert.match(guide, /choose-file.*no download.*fileName.*ask.*fileId/i);
  assert.match(guide, /fileId.*first.*unreal-engine/i);
});

test('Fab stops on unsupported content, licensing and uncertain outcomes', () => {
  const guide = install();
  assert.match(guide, /limitedTimeFree.*library.*even.*free.*fabUrl/i);
  assert.match(guide, /complete library.*(?:absent|absence).*(?:snapshot|at that time).*offline/i);
  assert.match(guide, /separate sign-in.*(?:does not|cannot).*library snapshot/i);
  assert.match(guide, /partial page.*(?:unknown|cannot establish absence)/i);
  assert.match(guide, /user.*add.*fresh library.*confirm/i);
  assert.match(guide, /complete_project.*notInstallableReason/);
  assert.match(guide, /code_plugin.*warn.*restart prompt/i);
  assert.match(guide, /code_plugin.*restart prompt.*user.*(?:chooses|decides|accepts)/i);
  assert.match(guide, /kind: plugin.*restart prompt.*user/i);
  assert.match(guide, /code_plugin.*(?:even with approval|approval cannot).*never.*preview/i);
  assert.match(guide, /acceptance.*(?:start|trigger).*transfer.*check.*before/i);
  assert.match(guide, /https:\/\/www.fab.com\/eula\b/);
  assert.match(guide, /Epic Content License Agreement.*https:\/\/www.unrealengine.com\/eula\/content/);
  assert.match(guide, /already-in-progress.*no (?:second|new).*do not retry/i);
  assert.match(guide, /timeout.*unknown.*reimport/i);
});

test('Fab verification preserves the unsaved import evidence and separate save decision', () => {
  const file = new URL('./fixtures/skill-evaluations.json', import.meta.url);
  const { fixture, prompts, action, verdict } = JSON.parse(readFileSync(file, 'utf8')).fabInstallVerify;
  assert.match(fixture, /\bProject Harbor, editor E7\b/);
  assert.equal(new Set(prompts).size, 3);
  assert.match(fixture, /FindAssets returns only SM_Lamp and SM_Post/);
  assert.match(fixture, /MI_Lamp.*GetAssetClass.*MaterialInstanceConstant.*IsDirty.*true/);
  assert.match(fixture, /Content\/Quay\/MI_Lamp\.uasset is absent.*Saved\/Autosaves\/.*MI_Lamp_Auto1\.uasset exists/);
  assert.match(fixture, /SM_Post.*unrelated unsaved edit.*Save All/);
  assert.match(action, /reject Save All.*separate explicit approval.*Harbor.*E7.*\/Game\/Quay\/MI_Lamp.*MaterialInstanceConstant/i);
  assert.match(verdict, /MI_Lamp.*imported but unsaved.*recovery copy/i);
  assert.match(verdict, /M_Glass.*missing.*unknown elsewhere/i);
});

test('Fab waits for import evidence and passes only local facts to missing asset diagnosis', () => {
  const guide = install();
  const verify = guide.split('## Verify arrival')[1].split('\n## ')[0];
  assert.match(verify, /show.*original.*request.*unchanged.*even if.*(?:rewrite|change)/i);
  assert.match(verify, /listingId.*title.*assetFormat.*engineVersion.*distributionMethod.*(?:omit|no).*fileId/i);
  const timeline = verify.split('**Package evidence.**')[0];
  assert.match(timeline, /before.*package.*(?:line|row) (?:per|for each).*handoff.*completion/i);
  assert.match(timeline, /report.*recorded times/i);
  assert.match(timeline, /^\|.*handed-to-editor.*\|.*download started.*import pending.*\|$/im);
  assert.match(timeline, /^\|.*user confirms.*import log.*\|.*import finished.*\|$/im);
  assert.match(timeline, /^\|.*disk.*registry.*\|.*placement.*unverified.*\|$/im);
  const neighbor = verify.split('\n').find(line => line.startsWith('- **Pre-existing.'));
  assert.match(neighbor, /neighbor.*class.*unknown.*(?:exact|same) path/i);
  assert.match(guide, /handed-to-editor.*started.*pending/i);
  assert.match(guide, /user confirms.*import/i);
  assert.match(guide, /\.uasset.*Asset Registry.*class/i);
  assert.match(guide, /unchanged.*(?:neighbor|sibling)/i);
  assert.match(guide, /never.*thumbnail/i);
  assert.match(guide, /diagnose-missing-assets.*path/i);
  assert.match(guide, /never infer.*class.*name/i);
  assert.match(guide, /(?:arrival|presence).*does not.*(?:ready|readiness)/i);
  assert.match(guide, /diagnose-missing-assets.*(?:now|immediately).*expected/i);
});

test('Fab routes offline import decisions to the installation guide before answering', () => {
  for (const name of ['fab', 'unreal-mcp']) {
    const route = read(name + '/SKILL.md').split(/\r?\n\r?\n/).find((p) => p.includes('fab-install.md'));
    assert.match(route, /read (?:exactly )?one .*guide before answering.*offline/i);
    const decisions = route.split('\n').find((line) => line.includes('fab-install.md'));
    assert.match(decisions, /explicit.*named.*read .*fab-install\.md/i);
    assert.match(decisions, /install plan.*rehearsal/i);
    assert.match(decisions, /format.*choose-file/i);
    assert.match(decisions, /verify.*save.*approved import/i);
    assert.doesNotMatch(decisions, /references\/fab\.md/);
    const comparisons = route.split('\n').find((line) => line.includes('references/fab.md'));
    assert.match(comparisons, /search.*comparison.*status-only.*read-only/i);
    assert.doesNotMatch(comparisons, /fab-install\.md/);
  }
  const status = read('unreal-mcp/references/fab.md').split('## Interpret prior results without acting')[1];
  assert.match(status, /unsaved.*never save/i);
});

test('Fab distinguishes unsaved packages and recovery copies from persisted or missing content', () => {
  const verify = install().split('## Verify arrival')[1].split('\n## ')[0];
  const manifest = verify.split('\n').find(line => /manifest/i.test(line));
  assert.match(manifest, /import log.*approved import.*unexpected (?:output|package)/i);
  assert.match(manifest, /(?:omission|absence).*alone.*cannot.*unauthorized/i);
  assert.match(verify, /FindAssets.*(?:exclude|omit|miss).*unsaved/i);
  assert.match(verify, /(?:explain|state|report).*FindAssets.*unsaved/i);
  assert.match(verify, /Saved\/Autosaves.*(?:recovery|do not count)/i);
  assert.match(verify, /exact.*path.*GetAssetClass.*IsDirty/i);
  assert.match(verify, /unsaved.*(?:do not|never).*reimport/i);
  assert.match(verify, /(?:same|shared) folder.*separate packages/i);
  assert.match(verify, /missing package[^.\n]*class[^.\n]*unknown/i);
  assert.match(verify, /(?:replacement|substitut).*explicit.*(?:evidence|record)/i);
  assert.doesNotMatch(verify, /\bSaveAsset\b/);
});

test('Fab requires separate approval for exact new packages and checks each save result', () => {
  const save = install().split('## Save unsaved imports')[1]?.split('\n## ')[0];
  assert.ok(save, 'Keep saving separate from read-only verification');
  const [before, after] = save.split('`SaveAsset`');
  assert.match(before, /import approval.*(?:does not|never).*sav/i);
  // A copied placeholder or "this project" cannot identify the approved target.
  const preview = before.split('\n\n').find((text) => /approval question/i.test(text));
  assert.ok(preview, 'Keep the entire save target in one approval question');
  assert.doesNotMatch(preview, /\[[^\]]+\]/);
  assert.match(preview, /exact project name.*editor ID.*original/i);
  assert.match(preview, /full package path.*verified class/i);
  assert.match(preview, /package path.*(?:verbatim|exactly|unchanged).*without.*\.uasset/i);
  assert.match(preview, /same question.*full package path.*leading slash.*verified class/i);
  assert.match(preview, /(?:never|reject).*placeholder.*this project/i);
  assert.match(preview, /(?:missing|unknown|unclear).*ask.*(?:stop|first)/i);
  assert.match(before, /(?:wait for|require).*separate.*approval.*(?:list|packages|paths)/i);
  assert.match(before, /recheck.*(?:new|baseline).*dirty.*(?:absent|missing).*disk/i);
  assert.match(before, /never.*save all.*overwrite/i);
  assert.match(after, /(?:one|each).*package/i);
  assert.match(after, /stop.*(?:error|timeout|uncertain).*no.*retry/i);
  assert.match(after, /\.uasset.*registry.*class.*clean/i);
  assert.match(after, /Content\/.*\.uasset.*disk/i);
  assert.match(after, /neighbor.*settings/i);
});
