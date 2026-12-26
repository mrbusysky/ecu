import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { claudeText, convertText } from '../scripts/lib/targets/text.mjs';

const read = (path) => readFileSync(new URL('../skills/' + path, import.meta.url), 'utf8');
const guide = () => read('unreal-standards/references/rendering-lighting.md');

test('rendering diagnosis uses supplied records before general profiling or material inspection', () => {
  const profile = read('profile/SKILL.md');
  const route = profile.split(/\r?\n\r?\n/).find((p) => p.includes('/references/rendering-lighting.md'));
  assert.ok(route && profile.indexOf(route) < profile.indexOf('/references/materials.md'));
  assert.match(route, /Nanite.*Lumen.*VSM.*MegaLights.*MetaHuman/i);
  assert.match(route, /supplied.*only.*stop before.*discovery.*capture.*changes/i);
  assert.match(route, /unavailable.*stop/i);
});

test('exposure and GPU scope deltas cannot independently explain a displayed change or hitch', () => {
  const text = guide();
  assert.match(text, /platform.*RHI.*camera.*scalability.*CVars/i);
  assert.match(text, /EV100.*compensation.*display/i);
  assert.match(text, /overlap.*subtract.*remainder/i);
  assert.match(text, /presentation.*hitch/i);
  assert.match(text, /existing.*record/i);
});

test('shadow invalidation and high overdraw need distinct counters and pass evidence', () => {
  const text = guide();
  assert.match(text, /requests.*dynamic.*static.*invalidat/i);
  assert.match(text, /overlay.*per-primitive/i);
  assert.match(text, /masked.*WPO.*programmable raster.*fallback/i);
  assert.match(text, /main.view.*shadow.*path/i);
  assert.match(text, /overdraw.*one frame.*increase/i);
});

test('wall and character evidence depends on the visualization, sampling resolution and groom mapping', () => {
  const text = guide();
  assert.match(text, /Surface Cache.*pink.*missing.*coverage.*card/i);
  assert.match(text, /World Cache.*hash collision/i);
  assert.match(text, /MegaLights.*downsampled pixel.*full.resolution/i);
  assert.match(text, /LODSync.*mapping.*rendered/i);
  assert.match(text, /aggregate.*hair.*individual/i);
});

const heading = '## Report a rendering comparison';
const report = () => claudeText(guide()).split(heading)[1] ?? '';

test('Claude separates build settings from the evidence in a single run', () => {
  assert.match(report(), /column per build.*EV100.*effective CVars/i);
  assert.match(report(), /identify.*build.*missing/i);
  assert.match(report(), /within one build.*cannot.*update/i);
});

test('Claude retains unchanged shadow controls when reviewing a proposed fix', () => {
  assert.match(report(), /proposed fix.*unchanged/i);
  assert.match(report(), /page requests.*static invalidations.*dynamic invalidations.*page drawing/i);
  assert.match(report(), /cache reuse.*hypothesis.*per-primitive/i);
});

test('Claude forbids estimating a bound or a remainder across GPU scopes', () => {
  assert.match(report(), /GPU frame.*separate row.*scope/i);
  assert.match(report(), /only within.*row/i);
  assert.match(report(), /never.*sum.*bound.*remainder/i);
  assert.match(report(), /hitch.*presentation/i);
});

test('Claude keeps hardware and scalability separate even in a shortcut review', () => {
  const text = report();
  assert.match(text, /shortcut.*every row/i);
  assert.match(text, /scalability.*tier.*each build/i);
  assert.match(text, /hardware.*unknown.*platform.*RHI/i);
});

test('Claude confines exposure predictions to equal conditions throughout the answer', () => {
  assert.match(report(), /exposure.*equal conditions.*multiplier/i);
  assert.match(report(), /different views.*brightness.*cause.*unknown/i);
  assert.match(report(), /no.*preamble.*conclusion/i);
});

test('Claude distinguishes page totals from identities and redraw attribution', () => {
  const text = report();
  assert.match(text, /equal.*counts.*cannot.*same pages/i);
  assert.match(text, /dynamic invalidations.*cannot.*motion.*redraw/i);
  assert.match(text, /hair.*simulation.*unknown.*breakdown/i);
});

test('Claude keeps static page counts separate from caster attribution', () => {
  const text = report();
  assert.match(text, /unchanged static invalidation count.*cannot (?:exclude|rule out) static casters/i);
  assert.match(text, /per-primitive.*timing/i);
});

test('Claude includes recorded Nanite draws even when the question names only an object', () => {
  const text = report();
  assert.match(text, /one row per recorded rendering path/i);
  assert.match(text, /Nanite.*mask.*WPO.*programmable raster.*overdraw/i);
  assert.match(text, /main.view.*shadow path.*unknown/i);
});

test('Claude reports the known MegaLights unit separately from effective sampling', () => {
  const text = report();
  assert.match(text, /keep.*row labels.*units/i);
  assert.match(text, /MegaLights.*opaque.*per downsampled pixel/i);
  assert.match(text, /downsampling mode.*full.resolution.*unknown/i);
});

test('Claude limits the EV100 factor to exposure and leaves scene luminance open', () => {
  assert.match(report(), /EV100.*exposure multiplier.*never.*displayed brightness/i);
  assert.match(report(), /different views.*scene luminance.*unknown/i);
});

test('Claude keeps build observations out of frame columns and leaves causation open', () => {
  assert.match(report(), /build.level.*out of frame columns/i);
  assert.match(report(), /matched controls.*cannot.*isolate.*cause/i);
});

test('Claude checks the signed stop difference against both EV100 readings', () => {
  const builds = report().split('**Frames.**')[0];
  assert.match(builds, /EV100 readings.*stops.*second EV100\s*[-−]\s*first EV100/i);
  assert.match(builds, /show and (?:check|verify) the subtraction/i);
});

test('Claude requires frame evidence before assigning visualizations to a frame', () => {
  const frames = report().split('**Frames.**')[1]?.split('**Interpretation.**')[0] ?? '';
  assert.match(frames, /frame (?:ID|identifier).*paired values.*frame order/i);
  assert.match(frames, /visualizations.*overlays.*interpretation only.*frame unknown/i);
});

test('Claude restricts frame rows to pairs and preserves single observations separately', () => {
  const frames = report().split('**Frames.**')[1]?.split('**Interpretation.**')[0] ?? '';
  assert.match(frames, /only paired values.*both (?:cells|frames)/i);
  assert.match(frames, /single.frame.*interpretation.*frame ID/i);
});

function evidenceRow(path) {
  const row = report().split('\n').find((line) => line.startsWith('| ' + path + ' '));
  assert.ok(row, 'Missing evidence row for ' + path);
  const cells = row.split('|').slice(1, -1).map((cell) => cell.trim());
  assert.equal(cells.length, 4);
  return cells;
}

test('Claude labels the opaque sampling row with its unit and keeps the effective rate separate', () => {
  const [label, observation, unknown, needed] = evidenceRow('MegaLights');
  assert.match(label, /opaque.*samples per downsampled pixel/i);
  assert.match(observation, /observed.*value/i);
  assert.doesNotMatch(unknown, /per downsampled pixel/i);
  assert.match(unknown, /full.resolution rate/i);
  assert.match(needed, /downsampling mode/i);
});

test('Claude identifies pink by legend and asks for wall evidence', () => {
  const [, observation, unknown, needed] = evidenceRow('Lumen');
  assert.match(observation, /pink.*Surface Cache.*missing coverage.*World Cache.*hash collision/i);
  assert.match(unknown, /noise/i);
  assert.match(needed, /legend.*card.*residency/i);
});

test('other clients keep the same rendering guide from source and Claude archives', () => {
  const file = 'skills/unreal-standards/references/rendering-lighting.md';
  const source = guide();
  const shared = source.split('\n' + heading)[0];
  assert.ok(shared.includes('## Which work changed?') && shared !== source);
  for (const harness of ['codex', 'antigravity', 'portable']) {
    for (const text of [source, claudeText(source)]) {
      assert.equal(convertText(text, { harness, file, skills: ['unreal-standards'] }), shared, harness);
    }
  }
});
