import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { auditDiscovery } from '../quality/discovery.mjs';

const read = (file) => fs.readFileSync(new URL('../skills/' + file, import.meta.url), 'utf8');
const guide = () => read('unreal-standards/references/sequencer.md');
const row = (name) => guide().split(/\r?\n/).find((line) => line.startsWith(`| ${name} |`)) ?? '';

test('Sequencer diagnosis is discoverable and stops before generic fixes or editor batches', () => {
  const { codex, claude } = auditDiscovery({ term: 'Sequencer' }).catalogs;
  for (const client of [codex, claude]) {
    const entry = client.withDescriptions.find(({ name }) => name === 'ecu:editor-script');
    assert.match(entry?.description ?? '', /Sequencer.*Movie Render Graph/i);
  }
  for (const [name, start] of [['fix-bug', '1. **Understand it.'], ['editor-script', 'Start in **preview**']]) {
    const entry = read(name + '/SKILL.md');
    const route = entry.split(/\r?\n\r?\n/).find((p) => p.includes('/references/sequencer.md'));
    assert.ok(route && entry.indexOf(route) < entry.indexOf(start), name);
    assert.match(route, /Sequencer.*Movie Render Graph.*supplied (?:records|evidence) only/is);
    assert.match(route, /stop before .*discovery.*Python/i);
    assert.match(route, /unavailable.*stop/i);
  }
});

test('Sequencer separates the diagnostic clock and both cut ranges from the observed view', () => {
  const text = guide();
  assert.match(text, /FFrameNumber.*display rate.*tick resolution.*TransformTime/is);
  assert.match(text, /warm-up.*first output.*saved.*temporary/is);
  assert.match(text, /(?:unlogged|unrecorded).*resolution.*unknown.*(?:tick|sample)/i);
  assert.match(text, /possessable.*editor.*PIE/is);
  assert.match(text, /spawnable.*(?:selected|target)/is);
  assert.match(text, /ask for .*view target.*output/i);
  assert.match(text, /(?:no|never|do not).*Python.*render/i);
});

test('Sequencer converts the display frame index to ticks in two steps', () => {
  const clock = row('Clock');
  assert.match(clock, /ticks per frame = ticks per second ÷ display fps/i);
  assert.match(clock, /tick = display frame (?:index|number) × ticks per frame/i);
  assert.doesNotMatch(guide(), /(?:fps|frames per second) × ticks per frame/i);
});

test('Sequencer reports first output selection independently of warm-up', () => {
  const first = row('First output');
  assert.match(first, /tick.*inside.*saved.*temporary/i);
  assert.match(first, /(?:recorded|logged).*select.*(?:fact|confirmed|without conditions)/i);
});

test('Sequencer checks both ranges during warm-up even in a proposed fix', () => {
  const warmup = row('Warm-up');
  assert.match(warmup, /each tick.*(?:inside|outside).*saved.*temporary/i);
  assert.match(warmup, /range membership.*cannot.*activity/i);
  assert.match(warmup, /(?:unlogged|unrecorded).*shot activity unknown.*selection unknown/i);
});

test('Sequencer limits EndPIE claims to the recorded cleanup', () => {
  assert.match(row('`EndPIE`'), /(?:cannot|does not|no).*prov.*(?:destruction|destroyed)/i);
});

test('Sequencer keeps the intended camera possible even when the selected binding fails', () => {
  const text = guide();
  assert.match(text, /(?:failed|unresolved).*binding.*(?:cannot|does not) rule out the intended camera/i);
  assert.match(text, /(?:another|other) (?:live )?spawnable.*(?:unselected|not selected)/i);
});

test('Sequencer limits spawnable evidence to the observed world and sample', () => {
  assert.match(row('Resolution'), /spawnable.*only.*world.*(?:tick|sample)/i);
});

test('Sequencer compares both contexts and leaves an unobserved view undecided in the verdict', () => {
  const text = guide();
  assert.match(text, /\| Resolution \|.*editor.*PIE/i);
  assert.match(text, /\| View \|.*unknown.*(?:switch|changed).*(?:retained|unchanged)/i);
});

test('Sequencer gives the verdict once in the evidence table', () => {
  const text = guide().trim();
  assert.match(text, /exactly one Markdown table/i);
  assert.match(text, /no .*conclusion/i);
  assert.match(text, /stop after.*evidence needed/i);
  const lines = text.split(/\r?\n/);
  const start = lines.indexOf('| Record | Verdict |');
  assert.ok(start >= 0);
  assert.ok(lines.slice(start).every((line) => line.startsWith('|') && line.endsWith('|')));
  assert.equal(lines.at(-1), row('Evidence needed'));
});

test('Sequencer limits causal claims to what the view and executor records establish', () => {
  assert.match(row('View'), /without.*view.*cause.*unknown/i);
  const finish = row('Executor-finished');
  assert.match(finish, /release.*active reference.*GetActiveExecutor.*returns null/i);
  assert.doesNotMatch(finish, /success flags|view target|output files/i);
});

test('Sequencer identifies the owner at both ends of the PIE timeline', () => {
  const text = guide();
  assert.match(text, /(?:report|show).*timeline.*proposed fix/i);
  assert.match(text, /name (?:the )?(?:owner|queue subsystem)/i);
  assert.match(text, /queue subsystem.*holds.*executor.*ActiveExecutor/i);
  assert.match(text, /executor.finished.*queue subsystem.*release.*active reference/i);
});

test('Sequencer distinguishes inapplicable PIE rows from missing executor evidence', () => {
  const instructions = guide().split('| Record | Verdict |')[0];
  assert.match(instructions, /executor rows only for.*confirmed.*PIE.*editor queue/i);
  assert.match(instructions, /no render job.*non-PIE.*not applicable/i);
  assert.match(instructions, /unconfirmed executor.*unrecorded event.*unknown/i);
  assert.match(row('Evidence needed'), /binding trace.*playback context.*render.*view target/i);
});

test('Sequencer allows the queue to continue after a single job callback', () => {
  const finish = row('Executor-finished');
  assert.match(finish, /after.*job callback.*same executor.*(?:another|next) job/i);
  assert.match(finish, /only (?:when|on).*executor.*finish.*queue subsystem.*release/i);
});

test('Sequencer distinguishes transient PIE pipeline cleanup from executor release', () => {
  const text = guide();
  const end = row('`EndPIE`');
  assert.match(end, /executor caches .*job data.*clear.*pipeline/i);
  assert.match(end, /ActiveMoviePipeline.*queue.*still holds.*ActiveExecutor/i);
  assert.match(row('Next tick'), /callback.*reads.*cached job data.*after.*pipeline/i);
  assert.match(row('Executor-finished'), /after.*callback.*queue subsystem.*release/i);
  assert.match(text, /queue subsystem.*ActiveExecutor.*EndPIE.*clear.*pipeline.*next.tick.*cache/is);
  assert.match(text, /executor.finished.*release.*crash.*success/is);
  assert.match(text, /never (?:keep|retain).*PIE/i);
});

test('Sequencer keeps absent output records independent of PIE teardown', () => {
  assert.match(row('Next tick'), /stale.*(?:requires|needs).*evidence/i);
  const output = row('Output evidence');
  assert.match(output, /report.*omit.*success flags.*view.*files/i);
  assert.match(output, /(?:never|do not) attribute.*(?:omission|absence).*cleanup/i);
  assert.match(output, /(?:why|cause).*recover.*unknown/i);
  assert.match(output, /report.*(?:cached fields|cache contents).*unknown/i);
  assert.match(row('Evidence needed'), /(?:why|reason).*records.*unknown.*ask for.*output frame/i);
});

test('Sequencer reserves the proposed-fix row for reviewing a supplied change', () => {
  const text = guide();
  assert.doesNotMatch(text, /^\|\s*(?:\*\*)?Proposed fix\b/im);
  assert.match(text, /diagnosis.*(?:only|exactly).*rows/i);
  assert.match(text, /only (?:when|if).*review.*proposed change.*proposed fix.*before.*evidence needed/i);
  assert.match(text, /(?:moving|retiming) a cut.*(?:cannot|does not).*binding/i);
});

test('Sequencer separates retiming, retargeting and restoring resolution in proposed fix reviews', () => {
  const review = guide().split('**Proposed fix**')[1]?.split('| Record | Verdict |')[0] ?? '';
  assert.match(review, /retiming a cut.*(?:keeps|preserves).*binding ID/i);
  assert.match(review, /retargeting.*changes.*binding ID.*(?:keeps|preserves).*timing/i);
  assert.match(review, /restoring resolution.*(?:keeps|preserves).*binding ID.*timing/i);
  assert.match(review, /(?:assess|review|evaluate) each (?:edit|change) separately/i);
});
