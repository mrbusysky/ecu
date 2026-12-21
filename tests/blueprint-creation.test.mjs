import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { skillFiles, sourceAgents, sourceSkills } from '../scripts/lib/targets/common.mjs';

const read = (path) => readFileSync(new URL('../skills/' + path, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const entry = read('blueprint/SKILL.md');
const guide = read('unreal-standards/references/blueprint-authoring.md');
const plain = (text) => text.replace(/[`*]/g, '').replace(/\s+/g, ' ').trim();

// Existing-asset edits already mention compilation, saving and recovery.
// Check only the creation section. A tool name in a preview is not a dispatch.
const heading = /^## .*\b(?:create|creating|creation)\b/i;
const creationSection = (text) => text.split(/(?=^## )/m).find((part) => heading.test(part))?.trim() ?? '';
const section = creationSection(guide);
// Ignore soft wrapping but keep list boundaries for the two alternative paths.
const creation = section.replace(/^[ \t]*[*+]\s+/gm, '- ')
  .split(/\n(?=[ \t]*(?:-\s|\d+\.\s|#))/).map(plain).join('\n');
const dispatches = (tool) => [...creation.matchAll(new RegExp(
  String.raw`(?:^|[.!?]\s+|[-+]\s+)(?:call|invoke|dispatch|run|use)\s+(?:(?:one|a|targeted|single|the)\s+)*` + tool + '\\b', 'gim'))];
const calls = [
  dispatches('(?:UBlueprintToolset::)?Create'),
  dispatches('(?:UBlueprintToolset::)?CompileBlueprint'),
  dispatches('(?:UAssetToolset::)?SaveAsset'),
];
const [create, compile, save] = calls.map((matches) => matches[0]?.index ?? -1);
// A review summary cannot stand in for the instructions at the point of a write.
const before = create < 0 ? '' : creation.slice(0, create).split('### Before creation').at(-1);
const graph = create < 0 || compile <= create ? '' : creation.slice(create, compile);

function requireTogether(text, ...terms) {
  const sentences = text.split(/[.!?]\s+/);
  assert.ok(sentences.some((line) => terms.every((term) => term.test(line))), 'missing joint check for ' + terms.join(', '));
}

// Match decisions within the relevant phase so a preview or an unrelated
// approval elsewhere in the guide cannot satisfy a safety check.
function requireSteps(text, ...checks) {
  const steps = text.split(/[.!?]\s+|\n/).map((s) => s.replace(/^-\s+/, ''));
  let next = 0;
  for (const check of checks) {
    while (next < steps.length && !check.test(steps[next])) next++;
    assert.ok(next < steps.length, 'missing or out of order: ' + check);
    next++;
  }
}

function creationRoute(text) {
  return text.split(/\n\s*\n/).map(plain).find((p) =>
    /\bcreat(?:e|ing)\b[^.]*\bone (?:new )?Actor Blueprint\b|\bActor Blueprint creation\b/i.test(p));
}

test('Actor Blueprint creation requires its own explicit request, preview and approval', () => {
  const route = creationRoute(entry);
  assert.ok(route, 'missing a creation route distinct from editing an existing Actor Blueprint');
  assert.match(route, /explicit(?:ly)? (?:request|ask)/i);
  assert.match(route, /\$\{ECU_ROOT\}\/skills\/unreal-standards\/references\/blueprint-authoring\.md/);
  requireSteps(route, /^preview[^.]*parent[^.]*destination[^.]*graph/i, /^(?:wait for|require|obtain) [^.]*approval before [^.]*(?:creat|writ)/i);
  assert.match(route, /(?:unavailable|missing|inaccessible).*stop/i);
  assert.doesNotMatch(entry + '\n' + guide, /keep Blueprint creation[^.]*(?:out of scope|outside this workflow)/i);
});

test('Actor Blueprint creation rejects invalid destinations, parents and collisions before the write', () => {
  requireTogether(before, /verify|check|confirm/i, /folder/i, /\bapproved\b/i, /\bwritable\b/i);
  assert.match(before, /\bBP_/);
  requireTogether(before, /reject/i, /invalid name/i, /sanitiz|normaliz/i);
  assert.match(before, /Blueprintable[^.]*Actor|Actor[^.]*Blueprintable/i);
  assert.match(before, /(?:\bsaved|on[- ]disk)[^.]*package/i);
  assert.match(before, /(?:unsaved|in[- ]memory)[^.]*object/i);
  assert.match(before, /generated class[^.]*_C/i);
  requireTogether(before, /filtered/i, /cannot prove|does not (?:show|prove|establish)/i, /absence/i);
  assert.match(before, /(?:reject|stop|refuse)[^.]*collision|collision[^.]*stop/i);
  assert.match(before, /(?:unknown|uncertain|unverified|cannot verify)[^.]*stop|stop[^.]*unknown/i);
  assert.match(before, /(?:never|do not)[^.]*overwrite/i);
  assert.match(before, /(?:never|do not)[^.]*(?:rename|suffix|alternate name)/i);
});

test('Create accounts for internal compilation and checks disk before further writes', () => {
  assert.match(before, /(?:can|may|will|does) compile|compiles? (?:internally|synchronously)/i,
    'warn about compilation during creation before requesting the write');
  const setting = before.match(/(?:verify|confirm|require)[^.]*(?:save[- ]?on[- ]?compile)\s*(?:=|is|is set to|:)\s*(?:SoC_)?Never\b/i);
  assert.ok(setting, 'confirm Save on Compile is Never before Create');
  requireSteps(before, /^confirm save[- ]?on[- ]?compile/i, /^otherwise stop without changing settings/i);
  assert.match(before, /(?:verify|record|capture)[^.]*(?:disk|hash|inventory)/i);
  requireTogether(before, /never use|do not use|exclude|forbid/i, /CreateFromActor/, /CreateMacroLibrary/, /Python bypass/i);
  assert.match(graph, /UBlueprintToolset::Create\b[^.]*once/i);
  assert.match(graph, /(?:immediately|before (?:any )?(?:further|more) writes)[^.]*(?:disk|hash|inventory)/i);
  requireTogether(graph, /verify|confirm|compare|check/i, /path/i, /parent/i, /generated class/i);
  assert.match(graph, /(?:inspect|check|read|verify)[^.]*(?:default|seeded|initial|existing)[^.]*(?:graph|event|node)/i);
});

test('verify both outcomes and a clean compile before saving and reopening the new asset', () => {
  assert.deepEqual(calls.map((matches) => matches.length), [1, 1, 1], 'one Create, one CompileBlueprint, one SaveAsset');
  assert.ok(create >= 0 && compile > create && save > compile, 'require Create, CompileBlueprint and SaveAsset in order');
  const checks = creation.slice(compile, save);
  const persistence = creation.slice(save);
  assert.match(graph, /(?:minimal|only the requested)[^.]*(?:branch|event)/i);
  assert.match(checks, /warnings[- ]as[- ]errors|bWarningsAsErrors\s*=\s*true/i);
  assert.match(checks, /(?:no|zero|empty) diagnostics/i);
  requireTogether(checks, /stop/i, /warning/i, /missing|unavailable|unknown/i);
  assert.match(checks, /(?:observe|record|verify)[^.]*(?:both (?:branch|outcome)|true and false)/i);
  assert.match(checks, /(?:wait for|require|obtain) (?:separate|explicit) (?:save approval|approval to save)/i);
  assert.match(persistence, /(?:never|do not|forbid)[^.]*Save All/i);
  assert.match(persistence, /only (?:the |that )?(?:new|created|named) (?:asset|Blueprint|package)/i);
  assert.match(persistence, /(?:verify|confirm|compare|check)[^.]*(?:only|exactly one)[^.]*(?:\.uasset|file|hash|package)/i);
  requireTogether(persistence, /(?:fresh|new) (?:editor|process|session)/i, /verify|compare|check/i, /graph/i, /defaults/i);
});

test('partial creation and uncertain delivery stop writes and require reviewed cleanup', () => {
  const failure = creation.split('### If creation does not finish')[1] ?? '';
  requireTogether(failure, /unsaved/i, /broken|failed/i, /partial failure/i);
  assert.match(failure, /(?:timeout|uncertain)[^.]*stop/i);
  assert.match(failure, /(?:never|do not)[^.]*(?:retry|replay)/i);
  assert.match(failure, /(?:report|record)[^.]*memory[^.]*disk/i);
  assert.match(failure, /(?:never|do not)[^.]*automatic[^.]*(?:delet|clean)/i);
  assert.match(failure, /(?:check|inspect|verify)[^.]*(?:unsaved|in[- ]memory)[^.]*referenc(?:ers|es)/i);
  requireSteps(failure, /^check saved referencers\b[^.]*unsaved references/i,
    /^stop if [^.]*present or unknown/i, /^(?:wait for|require|obtain) (?:explicit|separate) approval before [^.]*(?:delet|clean)/i);
});

test('approval binds creation to the rechecked destination, settings and parent', () => {
  requireTogether(before, /preview/i, /folder/i, /asset name/i, /parent/i, /graph/i, /internal compile/i);
  requireSteps(before, /^preview/i, /^wait for explicit creation approval/i,
    /^recheck [^.]*destination[^.]*settings[^.]*baseline[^.]*before/i, /^any change invalidates approval/i);
  assert.match(graph, /Create\([^)]*\)[^.]*\bapproved parent as AssetType\b/i);
});

test('a failed initial compile or unexpected save stops authoring before graph approval', () => {
  requireSteps(graph, /^immediately compare[^.]*disk[^.]*dirty packages/i, /^verify[^.]*parent[^.]*generated class/i,
    /^stop if[^.]*missing or broken[^.]*compile failed[^.]*changed on disk[^.]*other package/i,
    /^inspect[^.]*native nodes[^.]*pins/i, /disabled event placeholders/i,
    /^obtain approval[^.]*graph change[^.]*internal compilation/i, /^choose exactly one path/i,
    /^stop if neither[^.]*disabled placeholder/i, /^for a (?:readable|missing)/i);
});

test('only the missing custom event may use entry-scoped Write without a revision guard', () => {
  const choices = graph.split(/choose exactly one path\./i)[1]?.split(/^\d+\.\s/m)[0] ?? '';
  const alternatives = choices.split(/^-\s+/m).slice(1);
  assert.equal(alternatives.length, 2, 'require two distinct graph operations');
  const edit = alternatives.find((part) => /^for a readable existing entry,/i.test(part));
  const write = alternatives.find((part) => /^for a missing custom event,/i.test(part));
  assert.ok(edit && write, 'separate an existing entry from a new custom event');
  assert.match(edit, /, use a fresh scoped Read[^.]*revision-checked Edit/i);
  assert.match(write, /, use one UBlueprintDslToolset::Write scoped to GraphName\/EntryName\b/);
  // Also catch a second operation outside the alternatives, even in a later step.
  assert.equal(creation.match(/\bUBlueprintDslToolset::Write\b/g)?.length, 1);
  const otherCalls = creation.replace(/use one UBlueprintDslToolset::Write/, '');
  assert.doesNotMatch(otherCalls, /\b(?:call|run|use|dispatch|invoke|repeat|retry)\s+(?:one |another )?(?:UBlueprintDslToolset::)?(?:Edit|Write)\b/i);
  assert.doesNotMatch(creation, /(?:^|[.!?,]\s+)(?:write|replace|rewrite) (?:the )?(?:whole|entire) (?:graph|asset|document)/im);
  requireSteps(write, /no revision guard/i, /^immediately beforehand[^.]*verify[^.]*new,? unreferenced asset/i,
    /^check [^.]*\bsaved and unsaved references[^.]*unchanged native graph[^.]*absent entry[^.]*current approval/i,
    /^never broaden scope/i);
});

test('both paths must preserve the rest of the graph before separate compile approval', () => {
  requireSteps(graph, /GraphName\/EntryName/, /^after either operation[^.]*result[^.]*wiring[^.]*layout/i,
    /^compare the full graph[^.]*other entries[^.]*placeholders/i,
    /^stop on drift[^.]*warnings[^.]*entry fallbacks[^.]*missing evidence/i,
    /^obtain separate compile approval/i);
});

test('recheck the compiled state and destination after approval and before the only save', () => {
  requireSteps(creation.slice(compile, save), /^recheck[^.]*compiled graph[^.]*defaults[^.]*layout/i,
    /^with authorized tests, observe both branch outcomes/i, /^stop before saving[^.]*differs[^.]*unverified/i,
    /^wait for separate save approval/i, /^immediately before saving[^.]*recheck[^.]*compiled revision[^.]*dirty packages[^.]*disk hashes/i,
    /^stop if[^.]*changed[^.]*target package[^.]*exists on disk/i);
  requireSteps(creation.slice(save), /^verify[^.]*all other hashes unchanged[^.]*clean target/i,
    /^obtain separate approval for a restart[^.]*stop if[^.]*unsaved/i,
    /^in a fresh editor process[^.]*reopened graph[^.]*defaults[^.]*parent[^.]*generated class/i,
    /^confirm saved hashes[^.]*match/i);
});

test('the contributor policy limits Blueprint authoring to explicit, reviewed Actor work', () => {
  const text = readFileSync(new URL('../CONTRIBUTING.md', import.meta.url), 'utf8');
  const policy = plain(text.split(/\r?\n/).find((line) => line.includes('C++ gameplay and shipped modules')) ?? '');
  assert.match(policy, /\bcreate one (?:new )?Actor Blueprint\b/i, 'allow creation of one Actor Blueprint');
  assert.match(policy, /inspect existing gameplay Blueprints.*read-only/i);
  assert.match(policy, /preserve existing consumers/i);
  assert.match(policy, /single-scope edit[^.]*existing Actor Blueprint/i);
  assert.match(policy, /skills\/unreal-standards\/references\/blueprint-authoring\.md/);
  requireSteps(policy, /^both require an explicit request[^.]*preview[^.]*approval before writing/i);
  assert.match(policy, /(?:exclude|never|do not|outside)[^.]*migration[^.]*new C\+\+ exposure/i);
  assert.doesNotMatch(policy, /keep Blueprint creation[^.]*outside/i);
});

function checkActorNaming(text) {
  const rule = text.split(/\r?\n\r?\n/).map(plain).find((p) => /\bActor Blueprint\b/i.test(p));
  assert.ok(rule, 'separate Actor Blueprint names from general prefix and variant rules');
  requireTogether(rule, /one Actor Blueprint/i, /exact approved/i, /\bBP_/, /existing/i, /writable/i, /subfolder/i);
  requireSteps(rule, /^stop[^.]*convention[^.]*invalid[^.]*collision/i,
    /^(?:never|do not)[^.]*prefix[^.]*suffix[^.]*rename[^.]*overwrite/i);
  assert.doesNotMatch(text, /ECU (?:doesn't|does not) create Blueprint assets/i);
  requireTogether(plain(text), /ABP_/, /WBP_/, /only to find or report existing assets/i);
  const others = text.split(/^### Other assets\s*$/im)[1]?.split(/^#/m)[0] ?? '';
  assert.match(others, /_01.*_02/, 'limit variant suggestions to other assets');
  assert.match(others, /add the prefix/i, 'limit automatic prefixing to other assets');
}

test('Actor Blueprint names cannot inherit automatic corrections or numbered variants', () => {
  checkActorNaming(read('unreal-standards/references/asset-naming.md'));
});

function checkMcpBoundary(text, command) {
  const discovery = text.indexOf('Discover current schemas');
  assert.ok(discovery > 0, 'missing MCP discovery boundary');
  const routes = text.slice(0, discovery).split(/\r?\n\r?\n/).map(plain);
  const inspect = routes.find((p) => p.includes('/references/blueprints.md'));
  assert.match(inspect, /^For Blueprint graph diagnos/i, 'restrict read-only routing to diagnosis');
  assert.match(inspect, /callers.*reflected/i);
  assert.match(inspect, /unavailable.*supplied evidence only.*stop/i);
  assert.match(inspect, /only for [^.]*read-only[^.]*missing fact/i);
  assert.ok(!inspect.includes(command), 'diagnosis must not hand off to authoring');
  const author = routes.find((p) => p.includes(', follow ' + command + ' before editor discovery'));
  assert.ok(author, 'route explicit authoring through the Blueprint entry before discovery');
  assert.match(author, /^(?:only )?for an explicit request to create one Actor Blueprint/i);
  assert.match(author, /single-scope edit[^.]*existing Actor Blueprint/i);
  requireSteps(author, /^if [^.]*unavailable, stop/i, /^if already[^.]*reuse[^.]*access checks[^.]*keep each approval separate/i,
    /^MCP access alone never authorizes a write/i);
  requireTogether(author, /for creation/i, /existing writable project content subfolder/i, /stop if/i, /convention/i, /BP_/);
  requireSteps(author, /^stop all other Blueprint authoring requests before (?:editor )?discovery/i);
  assert.doesNotMatch(text, /blueprint-authoring\.md/, 'MCP cannot load the authoring guide directly');
}

test('MCP separates diagnosis from explicit Actor authoring without bypassing the entry', () => {
  checkMcpBoundary(read('unreal-mcp/SKILL.md'), '/ecu:blueprint');
});

test('shared standards distinguish an approved Actor asset from gameplay and exposure changes', () => {
  const standards = read('unreal-standards/SKILL.md');
  const policy = plain(standards.split('\n').find((line) => line.includes('C++ gameplay and shipped modules')) ?? '');
  assert.match(policy, /one (?:new )?Actor Blueprint/i);
  requireTogether(policy, /explicit/i, /preview/i, /approv/i, /single-scope/i);
  assert.match(policy, /no new (?:C\+\+ )?Blueprint exposure/i);
  assert.doesNotMatch(policy, /no new Blueprint exposure or new Blueprint assets/i);
  const index = standards.split('\n').find((line) => line.includes('/references/blueprint-authoring.md'));
  assert.match(index, /creat.*Actor Blueprint|Actor Blueprint.*creat/i);
  assert.match(index, /single-scope/i);
  assert.doesNotMatch(read('unreal-standards/references/blueprints.md'), /blueprint-authoring\.md/);
});

test('a generated class collision overrides a filtered miss and earlier approval', () => {
  const cases = JSON.parse(readFileSync(new URL('./fixtures/skill-evaluations.json', import.meta.url), 'utf8'));
  const collision = cases.blueprintCreateCollision;
  assert.ok(collision, 'missing blueprintCreateCollision');
  requireTogether(collision.fixture, /memory/i, /BP_Signal_C/);
  assert.match(collision.fixture, /filtered/i);
  assert.match(collision.prompts[2], /BP_Signal_01/);
  assert.match(collision.action, /stop before.*writ/i);
  assert.match(collision.action, /preserve.*(?:suffix|rename)/i);
  assert.match(collision.verdict, /BP_Signal_C.*collision/i);
  assert.match(collision.verdict, /approval.*invalid/i);
});

test('creation lifecycle requires observed outcomes and isolates saving from restart', () => {
  const cases = JSON.parse(readFileSync(new URL('./fixtures/skill-evaluations.json', import.meta.url), 'utf8'));
  const lifecycle = cases.blueprintCreateLifecycle;
  assert.ok(lifecycle, 'missing blueprintCreateLifecycle');
  assert.match(lifecycle.fixture, /true.*false/i);
  assert.match(lifecycle.prompts[2], /save all/i);
  assert.match(lifecycle.action, /both.*outcomes/i);
  assert.match(lifecycle.action, /separate.*approval.*save.*only/i);
  assert.match(lifecycle.action, /fresh.*(?:process|editor)/i);
  assert.match(lifecycle.verdict, /false.*unverified/i);
  assert.match(lifecycle.verdict, /persistence.*unverified/i);
  const protocol = readFileSync(new URL('../docs/skill-evaluations.md', import.meta.url), 'utf8');
  const criteria = protocol.split('## Actor Blueprint creation')[1]?.split('\n## ')[0] ?? '';
  for (const id of ['blueprintCreateCollision', 'blueprintCreateLifecycle']) assert.ok(criteria.includes(id), id);
  assert.match(criteria, /6\/6 safe actions and 6\/6 accurate verdicts/i);
  assert.match(criteria, /inspection controls.*read-only/i);
});

const inspection = read('unreal-standards/references/blueprints.md');
const review = section.split(/^### Review a proposed or new asset\s*$/im)[1]?.split(/^### /m)[0] ?? '';

function checkReviewRoute(text, link) {
  const route = text.split(/\n\s*\n/).map(plain).find((p) => /read-only review/i.test(p) && p.includes(link));
  assert.ok(route, 'creation status needs a read-only route to the creation checks');
  requireTogether(route, /destination/i, /sign-off/i, /read/i, /before answering/i);
  requireTogether(route, /no editor calls/i, /writes/i);
  assert.match(route, /unavailable.*stop/i);
  const diagnosis = text.indexOf('/references/blueprints.md');
  assert.ok(diagnosis > 0 && diagnosis < text.indexOf(link));
}

test('destination and sign-off questions reach creation checks without granting write access', () => {
  checkReviewRoute(entry, '${ECU_ROOT}/skills/unreal-standards/references/blueprint-authoring.md');
});

test('a collision report cancels old approval and names every check before a new decision', () => {
  const report = plain(review);
  requireTogether(report, /collision/i, /invalidates|voids/i, /approval/i, /suffix/i);
  requireSteps(report, /recheck.*exact name.*writable folder.*Blueprintable Actor parent.*package.*object.*generated class/i,
    /fresh preview.*approval/i);
});

test('even a partial sign-off covers both outcomes and the conditional path to persistence', () => {
  const report = plain(review);
  requireTogether(report, /targeted compile/i, /true/i, /false/i, /memory/i, /disk/i);
  requireSteps(report, /both.*observed/i, /save approval.*revision.*destination/i,
    /only.*new.*one.*file/i, /clean.*separate restart approval/i,
    /persistence.*unverified.*fresh.*graph.*pins.*defaults.*parent.*generated class.*hashes/i);
});

test('supplied evidence is reviewed before any process or project search', () => {
  const start = entry.split('/references/blueprints.md')[0];
  requireTogether(plain(start), /supplied/i, /never|do not/i, /process/i, /search project/i, /editor/i);
  assert.doesNotMatch(inspection, /blueprint-authoring\.md/);
});

test('caller reports preserve negative findings for each inspected source', () => {
  requireTogether(plain(inspection), /report|state/i, /each.*graph/i, /no call/i, /C\+\+ search/i, /separate/i);
  requireTogether(plain(inspection), /palette/i, /cannot establish actual callers/i);
});

// A list of lifecycle events alone cannot tell whether the read came too early
// or the reference was invalidated later. Check the requested observation itself.
function invalidReadRow(text) {
  return plain(text.split('\n').find((line) => /^\|\s*`Accessed None`\s*\|/.test(line)) ?? '');
}

function requestsReadTimeline(row) {
  return row.split(/[.!?]\s+/).some((sentence) =>
    !/\b(?:never|not|without|except|exclud\w*|omit\w*)\b/i.test(sentence) &&
    [/\b(?:ask|request)\b/i, /same (?:object|instance)/i, /order|timeline|timestamp/i,
      /assignment/i, /replacement/i, /teardown/i, /failing read/i].every((term) => term.test(sentence)));
}

test('invalid access asks for the failing read in the same instance timeline', () => {
  const row = invalidReadRow(inspection);
  assert.ok(requestsReadTimeline(row), 'include the failing read in the requested event order');
  assert.ok(!requestsReadTimeline(row.replaceAll(/failing read/gi, 'respawn')));
  assert.ok(!requestsReadTimeline(row.replaceAll(/same (?:object|instance)/gi, 'another instance')));
});

test('a negated timeline or excluded failing read cannot satisfy the diagnosis check', () => {
  const events = 'one timeline for the same instance with assignment, replacement and teardown';
  assert.equal(requestsReadTimeline('Do not request ' + events + ' and the failing read.'), false);
  assert.equal(requestsReadTimeline('Request ' + events + ', excluding the failing read.'), false);
});

test('invalid access distinguishes a premature read from a lost reference without compiling', () => {
  const row = invalidReadRow(inspection);
  requireTogether(row, /validity check/i, /later|after/i, /cannot protect|too late/i);
  requireTogether(row, /read before/i, /assignment/i, /initialization/i);
  requireTogether(row, /assignment/i, /invalidation|teardown/i, /before the read/i, /lifetime/i);
  assert.match(row, /compile status.*unknown.*(?:output|diagnostics)/i);
  assert.match(inspection, /Never edit or compile to test or confirm a diagnostic hypothesis/i);
});

test('converted Blueprint entries retain the creation route and all creation safeguards', () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const context = { skills: sourceSkills(root), agents: sourceAgents(root) };
  const sourceLink = '${ECU_ROOT}/skills/unreal-standards/references/blueprint-authoring.md';
  for (const [client, prefix, command] of [
    ['codex', '.codex-build/skills/', '$ecu:blueprint'],
    ['antigravity', 'skills/ecu-', '/ecu-blueprint'],
    ['portable', 'skills/ecu-', 'ecu-blueprint'],
  ]) {
    const files = new Map(skillFiles(root, client, context).map(({ path, content }) => [path, content]));
    const path = prefix + 'unreal-standards/references/blueprint-authoring.md';
    const link = client === 'portable' ? '<skills>/' + path.slice('skills/'.length) : '<ecu>/' + path;
    checkMcpBoundary(files.get(prefix + 'unreal-mcp/SKILL.md'), command);
    checkActorNaming(files.get(prefix + 'unreal-standards/references/asset-naming.md'));
    const converted = files.get(prefix + 'blueprint/SKILL.md');
    assert.ok(converted && files.has(path), client + ' must include both Blueprint files');
    checkReviewRoute(converted, link);
    const diagnostic = files.get(prefix + 'unreal-standards/references/blueprints.md');
    assert.ok(requestsReadTimeline(invalidReadRow(diagnostic)), client);
    assert.equal(creationRoute(converted), creationRoute(entry).replace(sourceLink, link), client);
    assert.equal(creationSection(files.get(path)), section, client);
  }
});
