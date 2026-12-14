import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { makeTempDir, makeUnrealProject, removeDir } from './helpers.mjs';
import { inspectRecovery, moveRecovery, rejectTracked } from '../scripts/lib/plugin-recovery.mjs';

function write(file, text = 'test') {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

function fixture(t) {
  const root = fs.realpathSync.native(makeTempDir('ecu recovery '));
  t.after(() => removeDir(root));
  const project = path.join(root, 'My Project');
  makeUnrealProject(project);
  const plugin = path.join(project, 'Plugins', 'Probe');
  const scope = 'Intermediate/Build/Win64/x64';
  const target = path.join(plugin, scope);
  const objects = path.join(target, 'UnrealEditor', 'Development', 'ProbeEditor');
  const source = path.join(plugin, 'Source/ProbeEditor');
  write(path.join(plugin, 'Probe.uplugin'), JSON.stringify({ Modules: [{ Name: 'ProbeEditor', Type: 'Editor' }] }));
  write(path.join(source, 'ProbeEditor.Build.cs'));
  write(path.join(source, 'ProbeEditor.cpp'));
  const preserved = [
    path.join(project, scope, 'main.obj'), path.join(project, 'Plugins/Other', scope, 'other.obj'),
    path.join(plugin, 'Binaries/Win64/UnrealEditor-ProbeEditor.dll'),
    path.join(plugin, 'Intermediate/Build/Win64/UnrealEditor/Inc/Probe.h'),
    path.join(plugin, 'Source/ThirdParty/x64/keep.lib'), path.join(project, 'Saved/keep'),
  ];
  for (const file of preserved) write(file);
  const inspect = () => inspectRecovery(project, 'Probe');
  const move = (preview) => moveRecovery(project, 'Probe', preview);
  return { project, plugin, source, target, objects, preserved, inspect, move };
}

test('recovery previews exactly one source plugin, then holds only its approved x64 tree for restore', (t) => {
  const f = fixture(t);
  write(path.join(f.objects, 'Tool.cpp.obj'));
  write(path.join(f.objects, 'Definitions.ProbeEditor.h'));
  const plan = f.inspect();
  assert.equal(plan.path, f.target);
  assert.equal(plan.files, 2);
  assert.equal(plan.bytes, 8);
  assert.ok(fs.existsSync(f.target));
  const result = f.move(JSON.parse(JSON.stringify(plan)));
  assert.ok(!fs.existsSync(f.target));
  assert.ok(!result.destination.startsWith(f.project + path.sep));
  assert.equal(fs.readFileSync(path.join(result.destination, path.relative(f.target, f.objects), 'Tool.cpp.obj'), 'utf8'), 'test');
  for (const file of f.preserved) assert.equal(fs.readFileSync(file, 'utf8'), 'test');
  const manifest = JSON.parse(fs.readFileSync(path.join(path.dirname(result.destination), 'manifest.json'), 'utf8'));
  assert.equal(manifest.path, f.target);
  assert.equal(manifest.destination, result.destination);
  assert.throws(() => f.move(plan), /changed|preview/i);
  assert.equal(f.move(f.inspect()).destination, null);
});

test('recovery blocks new, altered or unreviewed data and keeps it in place', (t) => {
  const f = fixture(t);
  const missing = f.inspect();
  assert.equal(missing.files, 0);
  const file = path.join(f.objects, 'Tool.cpp.obj');
  write(file);
  assert.throws(() => f.move(missing), /changed|preview/i);
  const plan = f.inspect();
  for (const invalid of [undefined, {}, { ...plan, path: f.project }]) assert.throws(() => f.move(invalid));
  write(file, 'else');
  assert.throws(() => f.move(plan), /changed|preview/i);
  assert.equal(fs.readFileSync(file, 'utf8'), 'else');
  write(path.join(f.objects, 'User.cpp'));
  assert.throws(f.inspect, /unexpected|unknown/i);
});

test('recovery rejects escaping paths, sibling aliases, ambiguous descriptors and missing source', (t) => {
  const f = fixture(t);
  for (const name of ['..', '../Other', 'Probe/../Probe', '', 'probe', 'Bad\\Probe']) {
    assert.throws(() => inspectRecovery(f.project, name));
  }
  fs.renameSync(f.source, path.join(f.plugin, 'Disabled'));
  assert.throws(f.inspect);
  write(path.join(f.plugin, 'other.uplugin'), '{}');
  assert.throws(f.inspect, /descriptor|uplugin/i);
});

test('linked ancestors, nested junctions and hard links cannot expand the move', (t) => {
  const f = fixture(t);
  const folder = path.join(f.project, 'Plugins/Other');
  fs.mkdirSync(path.dirname(f.target), { recursive: true });
  fs.symlinkSync(folder, f.target, 'junction');
  assert.throws(f.inspect);
  fs.unlinkSync(f.target);
  fs.mkdirSync(f.objects, { recursive: true });
  const link = path.join(f.objects, 'redirect');
  fs.symlinkSync(folder, link, 'junction');
  assert.throws(f.inspect);
  fs.unlinkSync(link);
  fs.linkSync(f.preserved[0], path.join(f.objects, 'Shared.cpp.obj'));
  assert.throws(f.inspect);
  assert.equal(fs.readFileSync(f.preserved[0], 'utf8'), 'test');
});

test('tracked-file checks search the containing directories without descending into a binary', (t) => {
  const f = fixture(t);
  const file = path.join(f.objects, 'Tool.cpp.obj');
  write(file);
  const lstat = fs.lstatSync;
  t.mock.method(fs, 'lstatSync', (candidate, ...args) => {
    if (String(candidate).startsWith(file + path.sep)) throw new Error('ENOTDIR: file treated as folder');
    return lstat(candidate, ...args);
  });
  assert.doesNotThrow(() => rejectTracked(file));
  write(path.join(f.objects, '.p4config'));
  assert.throws(() => rejectTracked(file), /Cannot verify tracked/);
});

test('recovery rejects tracked output in a plugin repository', (t) => {
  const f = fixture(t);
  const file = path.join(f.objects, 'Tool.cpp.obj');
  write(file);
  const preview = f.inspect();
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  const git = (...args) => execFileSync('git', ['-c', 'core.fsmonitor=false', ...args], { cwd: f.plugin, env });
  git('init', '-q');
  git('add', '-f', '--', path.relative(f.plugin, file));
  assert.throws(() => f.move(preview), /tracked/i);
  assert.equal(fs.readFileSync(file, 'utf8'), 'test');
});

test('multi-config scope is explicit, and interrupted moves preserve source and earlier copies', (t) => {
  const f = fixture(t);
  const file = path.join(f.objects, 'Module.ProbeEditor.cpp');
  write(file);
  write(path.join(f.target, 'UnrealEditor', 'DebugGame', 'ProbeEditor', 'LiveCodingInfo.json'));
  const preview = f.inspect();
  assert.deepEqual(preview.scopes, ['UnrealEditor/DebugGame/ProbeEditor', 'UnrealEditor/Development/ProbeEditor']);
  const original = f.move(preview);
  assert.ok(fs.existsSync(original.destination));
  fs.renameSync(original.destination, original.path);
  assert.equal(fs.readFileSync(file, 'utf8'), 'test');
  const earlier = f.move(f.inspect());
  write(file, 'again');
  const latest = f.inspect();
  t.mock.method(fs, 'renameSync', () => { throw new Error('Locked intermediate'); });
  assert.throws(() => f.move(latest), /Locked intermediate/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'again');
  assert.equal(fs.readFileSync(path.join(earlier.destination, path.relative(f.target, file)), 'utf8'), 'test');
});

test('recovery blocks installed plugins and unrecognized folders', (t) => {
  const f = fixture(t);
  fs.mkdirSync(path.join(f.target, 'PrivateNotes'), { recursive: true });
  assert.throws(f.inspect, /unexpected/i);
  write(path.join(f.plugin, 'Probe.uplugin'), JSON.stringify({ Installed: true, Modules: [{ Name: 'ProbeEditor' }] }));
  assert.throws(f.inspect, /source plugin/i);
});

test('a file added during the move preflight prevents the entire move', (t) => {
  const f = fixture(t);
  const file = path.join(f.objects, 'Tool.cpp.obj');
  write(file);
  const preview = f.inspect();
  const create = fs.mkdtempSync;
  t.mock.method(fs, 'mkdtempSync', prefix => {
    write(path.join(f.objects, 'Notes.txt'));
    return create(prefix);
  });
  assert.throws(() => f.move(preview), /changed|unexpected/i);
  assert.ok(fs.existsSync(file));
});
