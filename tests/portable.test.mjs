import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { execute } from '../cli/ecu.mjs';
import { portable, targets, clients as registry } from '../cli/targets.mjs';
import { detectClient } from '../cli/clients.mjs';
import { payload, snapshot } from '../cli/files.mjs';
import { sourceAgents, sourceSkills } from '../scripts/lib/targets/common.mjs';
import { parseFrontmatter } from '../scripts/lib/targets/text.mjs';
import { makeTempDir, makeUnrealProject, removeDir } from './helpers.mjs';

// Test the public paths independently of the installer's path resolver.
const guide = fs.readFileSync(new URL('../docs/installation.md', import.meta.url), 'utf8');
const clients = [...guide.matchAll(/^\| `([\w-]+)` \| [^|]+ \| `~\/(.+?skills)\/` \| `(.*?skills)\/` \|/gm)];

test('the guide covers every portable client once', () => {
  assert.deepEqual(clients.map(([, id]) => id).sort(), [...portable].sort());
});

function lab(t) {
  const home = fs.realpathSync(makeTempDir('ecu skill user '));
  t.after(() => removeDir(home));
  const project = path.join(home, 'Game project');
  makeUnrealProject(project);
  const run = (...args) => execute([...args, '--offline'], { home });
  const local = (...args) => run(...args, '--project', project);
  return { home, project, run, local };
}

const root = path.resolve(import.meta.dirname, '..');
test('the npm README lists each installer target once with its supported integration', () => {
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  const section = readme.replaceAll('\r', '').split('## Supported clients\n')[1]?.split('\n## ')[0] ?? '';
  const listed = [];
  for (const line of section.split('\n').filter((row) => row.startsWith('| '))) {
    const [, group, names] = line.split('|').map((cell) => cell.trim());
    for (const [, id] of names.matchAll(/\(`([\w-]+)`\)/g)) {
      const entry = registry[id];
      assert.ok(entry, id);
      assert.ok(names.includes(entry.name + ' (`' + id + '`)'), id);
      const kind = entry.plugin
        ? 'Managed plugins'
        : entry.bundle
          ? 'Optional bundles'
          : entry.files.length
            ? 'Optional hooks'
            : 'Skills only';
      assert.equal(group, kind, id);
      listed.push(id);
    }
  }
  assert.deepEqual(listed.sort(), [...targets].sort());
});

test('doctor and checkout docs cover every capability without claiming client activation', async (t) => {
  const { run } = lab(t);
  const report = await run('doctor');
  const index = fs.readFileSync(path.join(root, 'docs/client-folders.md'), 'utf8');
  for (const id of targets) {
    assert.ok(Object.hasOwn(report.environment.programs, id === 'antigravity' ? 'agy' : id), id);
    const entry = registry[id];
    assert.ok(entry.executables.length > 0);
    assert.ok(index.includes('| `' + id + '` |'), id);
    assert.equal(entry.mcp, 'manual');
    assert.deepEqual(entry.scopes, portable.includes(id) ? ['user', 'project'] : ['user']);
    assert.ok(entry.agents);
  }
});

test('client detection handles aliases and Windows launchers without running them', (t) => {
  const { home } = lab(t);
  const exe = path.join(home, process.platform === 'win32' ? 'vibe.cmd' : 'vibe');
  fs.writeFileSync(exe, 'fixture', { mode: 0o755 });
  assert.equal(detectClient('mistral-vibe', home, { PATH: home }), exe);
  assert.equal(detectClient('kimi', home, { PATH: home }), null);
  assert.equal(detectClient('mistral-vibe', home, { PATH: '.' }), null);
});

test('DeepSeek Harness finds dsh and manages only its own skills', async (t) => {
  const { home, project, local } = lab(t);
  const launcher = path.join(home, process.platform === 'win32' ? 'dsh.cmd' : 'dsh');
  fs.writeFileSync(launcher, 'fixture', { mode: 0o755 });
  assert.equal(detectClient('deepseek', home, { PATH: home }), launcher);

  const shared = path.join(project, '.agents/skills/ecu-plan/SKILL.md');
  const profile = path.join(project, '.dsh/profiles/web/cordis.patch.yml');
  for (const file of [shared, profile]) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, 'existing');
  }
  await assert.rejects(local('install', '--target', 'deepseek', '--native'), /--native/);
  const result = await local('install', '--target', 'deepseek');
  const folder = path.join(project, '.dsh/skills');
  assert.equal(result.skillRoots.deepseek, folder);
  assert.deepEqual(result.clientCommands, []);
  assert.ok(fs.existsSync(path.join(folder, 'ecu-plan/SKILL.md')));
  assert.deepEqual((await local('install', '--target', 'deepseek')).changes, []);
  await local('uninstall');
  assert.ok(!fs.existsSync(path.join(folder, 'ecu-plan/SKILL.md')));
  for (const file of [shared, profile]) assert.equal(fs.readFileSync(file, 'utf8'), 'existing');
});

test('adding portable skills across versions reports refresh steps only for changed plugins', async (t) => {
  const { home, run } = lab(t);
  const old = path.join(home, 'previous checkout');
  for (const [key, data] of Object.entries(snapshot(root, ['codex']).files)) {
    const file = path.join(old, key.slice('current/'.length));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
  }
  for (const name of [
    'package.json',
    '.claude-plugin/plugin.json',
    '.codex-plugin/plugin.json',
    '.antigravity-plugin/plugin.json',
    '.agents/plugins/marketplace.json',
  ]) {
    const file = path.join(old, name);
    const manifest = JSON.parse(fs.readFileSync(file));
    (manifest.plugins?.[0] ?? manifest).version = '0.0.1';
    fs.writeFileSync(file, JSON.stringify(manifest));
  }
  await run('migrate', '--from', old, '--target', 'all');
  const preview = await run('install', '--target', 'kimi', '--dry-run');
  assert.ok(preview.changes.includes('current/.codex-plugin/plugin.json'));
  assert.deepEqual([...new Set(preview.clientCommands.map(([exe]) => exe))], ['claude', 'codex', 'agy']);
  assert.equal((await run('status')).installed, '0.0.1');
  const applied = await run('install', '--target', 'kimi');
  assert.equal(applied.registered, false);
  assert.deepEqual(applied.clientCommands, preview.clientCommands);
  assert.deepEqual((await run('install', '--target', 'zed', '--dry-run')).clientCommands, []);
  fs.unlinkSync(path.join(home, '.gemini/config/plugins/ecu/plugin.json'));
  const repair = await run('install', '--target', 'zed', '--dry-run');
  assert.deepEqual(
    repair.clientCommands.map(([exe]) => exe),
    ['agy'],
  );
  assert.equal((await run('rollback')).version, '0.0.1');
});

const skills = sourceSkills(root)
  .filter((name) => name !== 'install-rules')
  .map((name) => 'ecu-' + name);
const manualActions = ['ecu-build', 'ecu-inspect-material-shaders', 'ecu-package-game'];
const policyPath = 'agents/openai.yaml';

test('Unreal project delivery is opt-in and independent of client installs', async (t) => {
  const { project, home, run, local } = lab(t);
  const folder = path.join(project, 'Skills/ECU');
  const preview = await local('install', '--unreal', '--dry-run');
  assert.equal(preview.skillRoots.unreal, folder);
  assert.deepEqual(preview.clientCommands, []);
  assert.ok(preview.changes.every((key) => key.startsWith('Skills/ECU/ecu-')));
  assert.deepEqual(fs.readdirSync(home), ['Game project']);
  assert.deepEqual(fs.readdirSync(project), ['Demo.uproject']);
  await assert.rejects(run('install', '--unreal'), /--project/);
  for (const flags of [['--target', 'zed'], ['--native'], ['--register']])
    await assert.rejects(local('install', '--unreal', ...flags), /--unreal/);
  const other = await local('install', '--target', 'zed');
  assert.equal(fs.existsSync(folder), false);
  const neighbor = path.join(project, 'Skills/Other/SKILL.md');
  fs.mkdirSync(path.dirname(neighbor), { recursive: true });
  fs.writeFileSync(neighbor, 'user skill');
  assert.deepEqual((await local('install', '--unreal')).changes, preview.changes);
  assert.deepEqual(fs.readdirSync(folder).sort(), skills);
  assert.deepEqual((await local('install', '--unreal')).changes, []);
  const status = await local('status', '--unreal');
  assert.equal(status.managedFiles, preview.changes.length);
  assert.deepEqual(status.problems, []);
  const helper = path.join(folder, 'ecu-unreal-standards/scripts/ue-env.mjs');
  const result = spawnSync(process.execPath, [helper, '--harness', 'portable', '--project', project], {
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).projectName, 'Demo');
  await local('uninstall', '--unreal');
  assert.equal(fs.existsSync(helper), false);
  assert.equal(fs.readFileSync(neighbor, 'utf8'), 'user skill');
  assert.deepEqual((await local('status')).targets, other.targets);
  assert.deepEqual((await local('status')).problems, []);
  await local('rollback', '--unreal');
  await local('uninstall');
  assert.deepEqual((await local('status', '--unreal')).problems, []);
  assert.ok(fs.existsSync(helper));
});

async function checkBlueprintGuide(project, doctor) {
  const key = 'Skills/ECU/ecu-unreal-standards/references/blueprints.md';
  const guide = path.join(project, key);
  const bytes = fs.readFileSync(guide);
  for (const name of [
    'blueprint',
    'review-blueprint-undo-redo',
    'trace-blueprint-branches',
    'plan',
    'fix-bug',
    'review',
    'refactor-clean',
    'unreal-mcp',
  ]) {
    const entry = path.join(project, 'Skills/ECU', 'ecu-' + name, 'SKILL.md');
    const body = fs.readFileSync(entry, 'utf8');
    const link = body.match(/<skills>\/([\w./-]+\/blueprints\.md)/);
    assert.ok(link, entry);
    assert.equal(path.resolve(path.dirname(entry), '..', link[1]), guide);
  }
  fs.unlinkSync(guide);
  assert.deepEqual((await doctor()).unrealSkills.missing, [key]);
  assert.ok(!fs.existsSync(guide));
  fs.writeFileSync(guide, bytes);
}

async function checkNeighboringBlueprint(project, local) {
  const neighbor = path.join(project, 'Skills/ecu-blueprint/SKILL.md');
  fs.mkdirSync(path.dirname(neighbor), { recursive: true });
  const original = path.join(project, 'Skills/ECU/ecu-blueprint/SKILL.md');
  fs.copyFileSync(original, neighbor);
  const routes = await local('doctor', '--unreal', '--skill', 'blueprint');
  assert.deepEqual(routes.competing, [
    { skill: 'blueprint', roots: [path.join(project, 'Skills/ECU'), path.join(project, 'Skills')] },
  ]);
  assert.equal(routes.roots[1].checkedFiles, 0);
  assert.deepEqual(routes.roots[1].missingGuides, [
    'ecu-unreal-standards/references/blueprint-authoring.md',
    'ecu-unreal-standards/references/blueprints.md',
  ]);
  assert.deepEqual(fs.readFileSync(neighbor), fs.readFileSync(original));
  assert.equal(routes.activeSkill, 'unknown');
}

test('Unreal Doctor checks project files without running helpers or trusting a different client copy', async (t) => {
  const { home, project, local, run } = lab(t);
  await assert.rejects(run('doctor', '--unreal'), /--project/);
  await local('install', '--target', 'zed');
  const absent = await local('doctor', '--unreal');
  assert.equal(absent.unrealSkills.matchedFiles, 0);
  assert.equal(absent.unrealSkills.missing.length, absent.unrealSkills.expectedFiles);
  assert.equal(absent.unrealSkills.managed, false);
  assert.ok(absent.problems.length);
  assert.equal(fs.existsSync(path.join(project, 'Skills')), false);
  await local('install', '--unreal');
  const doctor = () => run('doctor', '--unreal', '--project', path.join(project, 'Demo.uproject'));
  const { unrealSkills: clean, problems } = await doctor();
  assert.deepEqual(problems, []);
  assert.equal(clean.managed, true);
  assert.equal(clean.expectedFiles, clean.matchedFiles);
  assert.equal(clean.expectedDoctorKey, '/Skills/Project/ECU/ecu-doctor');
  assert.equal(clean.expectedDoctorFile, path.join(project, 'Skills/ECU/ecu-doctor/SKILL.md'));
  assert.equal(clean.activeSkill, 'unverified');
  await checkBlueprintGuide(project, doctor);
  await checkNeighboringBlueprint(project, local);
  assert.deepEqual((await doctor()).problems, []);
  assert.match(clean.sourceHash, /^[a-f0-9]{64}$/);
  const copiedHome = path.join(home, 'another profile');
  fs.mkdirSync(copiedHome);
  const copied = await execute(['doctor', '--unreal', '--project', project, '--offline'], { home: copiedHome });
  assert.equal(copied.unrealSkills.managed, false);
  assert.equal(copied.unrealSkills.matchedFiles, clean.expectedFiles);
  assert.deepEqual(fs.readdirSync(copiedHome), []);
  const helper = 'Skills/ECU/ecu-unreal-standards/scripts/ue-env.mjs';
  const skill = 'Skills/ECU/ecu-plan/SKILL.md';
  const edited = fs.readFileSync(clean.expectedDoctorFile, 'utf8');
  fs.writeFileSync(clean.expectedDoctorFile, edited.replace('ECU doctor', 'ECU Doctor'));
  assert.equal(fs.statSync(clean.expectedDoctorFile).size, Buffer.byteLength(edited));
  const marker = 'locally-modified-helper-must-remain-private';
  fs.writeFileSync(path.join(project, helper), 'throw Error("' + marker + '");');
  fs.unlinkSync(path.join(project, skill));
  const result = await doctor();
  assert.deepEqual(result.unrealSkills.different, ['Skills/ECU/ecu-doctor/SKILL.md', helper]);
  assert.deepEqual(result.unrealSkills.missing, [skill]);
  assert.equal(result.unrealSkills.matchedFiles, clean.expectedFiles - 3);
  assert.ok(result.problems.some((p) => p.key === helper && p.issue === 'modified'));
  assert.ok(!JSON.stringify(result).includes(marker));
  assert.ok(fs.readFileSync(path.join(project, helper), 'utf8').includes(marker));
  assert.ok(!fs.existsSync(path.join(project, skill)));
  assert.deepEqual((await local('status')).problems, []);
});

function copyCheckout(home, ...omit) {
  const source = path.join(home, 'changed checkout');
  for (const rel of payload(root)) {
    if (omit.includes(rel)) continue;
    const file = path.join(source, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.copyFileSync(path.join(root, rel), file);
  }
  return source;
}

for (const target of ['zed', 'unreal']) {
  test(`safety templates leave ${target} project instructions under user control`, async (t) => {
    const { home, project, local } = lab(t);
    const material = 'templates/MaterialInspection.md.tmpl';
    const rdg = 'templates/RDGInspection.md.tmpl';
    const files = [material, rdg];
    const source = copyCheckout(home, ...files);
    const current = Object.fromEntries(
      files.map((file) => [file, fs.readFileSync(path.join(root, file), 'utf8')]),
    );
    // Neither previous checkout shipped RDG. Only Zed had the original material paragraph.
    const previous = {};
    if (target === 'zed') {
      previous[material] = current[material].trimEnd().split('\n\n', 1)[0] + '\n';
      fs.writeFileSync(path.join(source, material), previous[material]);
    }
    const scope = target === 'unreal' ? ['--unreal'] : [];
    const flags = target === 'unreal' ? scope : ['--target', target];
    const relative = (file) => 'ecu-unreal-standards/' + file;
    const key = (file) => (target === 'unreal' ? 'Skills/ECU/' : 'zed/skills/') + relative(file);
    const keys = files.map(key).sort();
    const installed = (file) =>
      path.join(project, target === 'unreal' ? 'Skills/ECU' : '.agents/skills', relative(file));
    const owner = path.join(project, 'AGENTS.md');
    const rules = '# Project rules\r\nKeep my edits.\r\n';
    let instructions = previous[material] && rules + previous[material];
    if (instructions) fs.writeFileSync(owner, instructions);
    function check(expected) {
      for (const file of files) {
        if (expected[file]) assert.equal(fs.readFileSync(installed(file), 'utf8'), expected[file]);
        else assert.ok(!fs.existsSync(installed(file)), file);
      }
      if (instructions) assert.equal(fs.readFileSync(owner, 'utf8'), instructions);
      else assert.ok(!fs.existsSync(owner));
      for (const name of ['AGENTS.override.md', 'CLAUDE.md', 'GEMINI.md']) {
        assert.ok(!fs.existsSync(path.join(project, name)), name);
      }
    }
    await execute(['install', ...flags, '--project', project, '--offline'], { home, source });
    check(previous);
    assert.deepEqual((await local('update', ...scope, '--dry-run')).changes.sort(), keys);
    check(previous);
    assert.deepEqual((await local('update', ...scope)).changes.sort(), keys);
    check(current);
    // Only the project owner opts in, leaving the other project without an instruction file.
    if (instructions) {
      instructions = rules + current[material] + '\n' + current[rdg];
      fs.writeFileSync(owner, instructions);
    }
    for (const file of files) {
      fs.unlinkSync(installed(file));
      assert.deepEqual((await local('repair', ...scope)).changes, [key(file)]);
      check(current);
    }
    assert.deepEqual((await local('rollback', ...scope)).changes.sort(), keys);
    check(previous);
    await local('update', ...scope);
    check(current);
    await local('uninstall', ...scope);
    check({});
    await local('install', ...flags);
    check(current);
  });
}

test('Unreal previews and rolls back a changed checkout with the same version', async (t) => {
  const { home, project, local } = lab(t);
  const source = copyCheckout(home);
  fs.appendFileSync(path.join(source, 'skills/doctor/SKILL.md'), '\nUpdated project check.\n');
  const update = (...flags) =>
    execute(['update', '--unreal', '--project', project, '--offline', ...flags], { home, source });
  const key = 'Skills/ECU/ecu-doctor/SKILL.md';
  const read = () => fs.readFileSync(path.join(project, key), 'utf8');
  await local('install', '--unreal');
  const before = read();
  const diagnose = () => execute(['doctor', '--unreal', '--project', project, '--offline'], { home, source });
  const stale = await diagnose();
  const focused = await execute(['doctor', '--unreal', '--project', project, '--skill', 'doctor'], {
    home,
    source,
  });
  assert.equal(focused.roots[0].installedVersion, focused.sourceVersion);
  assert.deepEqual(focused.roots[0].different, ['ecu-doctor/SKILL.md']);
  assert.deepEqual(focused.roots[0].modified, []);
  assert.equal(stale.installed, stale.unrealSkills.sourceVersion);
  assert.deepEqual(stale.unrealSkills.different, [key]);
  assert.ok(stale.problems.length);
  assert.deepEqual((await local('status', '--unreal')).problems, []);
  assert.notEqual(stale.unrealSkills.sourceHash, (await local('doctor', '--unreal')).unrealSkills.sourceHash);
  assert.deepEqual((await update('--dry-run')).changes, [key]);
  assert.equal(read(), before);
  assert.deepEqual((await update()).changes, [key]);
  assert.match(read(), /Updated project check/);
  assert.deepEqual((await diagnose()).problems, []);
  assert.deepEqual((await local('rollback', '--unreal')).changes, [key]);
  assert.equal(read(), before);
  assert.deepEqual((await diagnose()).unrealSkills.different, [key]);
  fs.unlinkSync(path.join(source, 'skills/unreal-standards/references/niagara.md'));
  const reduced = await diagnose();
  assert.deepEqual(reduced.unrealSkills.retired, ['Skills/ECU/ecu-unreal-standards/references/niagara.md']);
  assert.deepEqual((await local('status', '--unreal')).problems, []);
});

test('Unreal rejects wrong roots, linked destinations and unmanaged skill collisions', async (t) => {
  const { project, local, run } = lab(t);
  const install = () => local('install', '--unreal');
  const outside = path.join(project, 'outside');
  fs.mkdirSync(outside);
  await assert.rejects(run('install', '--unreal', '--project', outside), /uproject/);
  const second = makeUnrealProject(project, { name: 'Other' });
  await assert.rejects(install(), /uproject/);
  fs.unlinkSync(second);
  const folder = path.join(project, 'Skills');
  fs.symlinkSync(outside, folder, 'junction');
  await assert.rejects(install(), /linked/);
  await assert.rejects(local('doctor', '--unreal'), /linked/);
  assert.deepEqual(fs.readdirSync(outside), []);
  fs.unlinkSync(folder);
  const conflict = path.join(folder, 'ECU/ecu-test/SKILL.md');
  fs.mkdirSync(path.dirname(conflict), { recursive: true });
  fs.writeFileSync(conflict, 'mine');
  await assert.rejects(install(), /unmanaged/);
  assert.equal(fs.readFileSync(conflict, 'utf8'), 'mine');
  assert.deepEqual(fs.readdirSync(path.join(folder, 'ECU')), ['ecu-test']);
});

test('Unreal preserves edited instructions and helpers as a complete bundle', async (t) => {
  const { project, local } = lab(t);
  await local('install', '--unreal');
  const skill = path.join(project, 'Skills/ECU/ecu-doctor/SKILL.md');
  const helper = path.join(project, 'Skills/ECU/ecu-unreal-standards/scripts/ue-env.mjs');
  const policy = path.join(project, 'Skills/ECU/ecu-package-game', policyPath);
  for (const file of [skill, helper, policy]) {
    const original = fs.readFileSync(file);
    fs.writeFileSync(file, 'local edits');
    for (const cmd of ['update', 'uninstall', 'repair']) await assert.rejects(local(cmd, '--unreal'), /modified/);
    assert.equal(fs.readFileSync(file, 'utf8'), 'local edits');
    assert.ok(fs.existsSync(skill) && fs.existsSync(helper));
    fs.writeFileSync(file, original);
  }
  fs.unlinkSync(helper);
  assert.deepEqual((await local('repair', '--unreal')).changes, [
    'Skills/ECU/ecu-unreal-standards/scripts/ue-env.mjs',
  ]);
  assert.deepEqual((await local('update', '--unreal')).changes, []);
});

test('skill Doctor distinguishes a native bundle from a user copy and flags misnamed entries', async (t) => {
  const { home, project, run, local } = lab(t);
  await run('install', '--target', 'kimi');
  await local('install', '--target', 'kimi', '--native');
  const key = 'ecu-plan/SKILL.md';
  const user = path.join(home, '.kimi-code/skills');
  const bundle = path.join(project, '.ecu-plugins/kimi/skills');
  const file = path.join(bundle, key);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('name: ecu-plan', 'name: ecu-test'));
  const result = await local('doctor', '--target', 'kimi', '--skill', 'plan');
  assert.deepEqual(
    result.roots.map((r) => r.root),
    [user, bundle],
  );
  assert.deepEqual(result.roots[0].different, []);
  assert.deepEqual(result.roots[1].incorrectRoutes, [key]);
  assert.deepEqual(result.roots[1].modified, [key]);
  assert.ok(result.problems.length);
});

for (const [, target, userDir, projectDir] of clients) {
  test(target + ' installs and removes skills in both scopes', async (t) => {
    const { home, project, run, local } = lab(t);
    const folder = path.join(home, userDir);
    const localFolder = path.join(project, projectDir);
    const preview = await run('install', '--target', target, '--dry-run');
    assert.deepEqual(preview.clientCommands, []);
    assert.deepEqual(fs.readdirSync(home), ['Game project']);
    assert.deepEqual((await run('install', '--target', target)).changes, preview.changes);
    assert.deepEqual(fs.readdirSync(folder).sort(), skills);
    const status = await run('doctor');
    assert.equal(status.skillRoots[target], folder);
    assert.deepEqual(status.problems, []);
    assert.deepEqual((await run('update')).changes, []);
    await local('setup', '--target', target);
    assert.equal((await local('status')).skillRoots[target], localFolder);
    assert.deepEqual(fs.readdirSync(localFolder).sort(), skills);
    await local('uninstall');
    assert.ok(fs.existsSync(path.join(folder, 'ecu-plan/SKILL.md')));
    assert.ok(!fs.existsSync(path.join(localFolder, 'ecu-plan/SKILL.md')));
    await run('uninstall');
    assert.ok(!fs.existsSync(path.join(folder, 'ecu-plan/SKILL.md')));
  });
}

function checkPortableMetadata(folder) {
  for (const name of skills) {
    const { data, body } = parseFrontmatter(fs.readFileSync(path.join(folder, name, 'SKILL.md'), 'utf8'));
    assert.equal(data.name, name);
    assert.match(name, /^ecu-[a-z0-9-]+$/);
    assert.ok(data.description.length > 0 && data.description.length <= 1024);
    const manual = manualActions.includes(name);
    assert.equal(data['disable-model-invocation'] === true, manual, name);
    const policy = path.join(folder, name, policyPath);
    assert.equal(fs.existsSync(policy), manual, name);
    if (manual) {
      assert.equal(fs.readFileSync(policy, 'utf8'), 'policy:\n  allow_implicit_invocation: false\n');
      assert.match(data.description, /^Run only on explicit request\./);
      assert.match(body.trimStart(), /^Run only on explicit request\./);
    }
  }
}

test('the shared skill bundle has valid references, role guides and editor safeguards', async (t) => {
  const { run, project } = lab(t);
  const { skillRoots } = await run('install', '--target', 'kimi');
  const folder = skillRoots.kimi;
  const runtime = path.join(folder, 'ecu-unreal-standards');
  for (const script of [
    'build-project',
    'package-plugin',
    'lib/plugin-binary',
    'check-version',
    'lib/build-host',
    'lib/plugin-recovery',
  ]) {
    assert.ok(fs.statSync(path.join(runtime, 'scripts', script + '.mjs')).isFile());
  }
  const agents = sourceAgents(root).map((name) => name + '.md');
  assert.deepEqual(fs.readdirSync(path.join(runtime, 'agents')).sort(), agents);
  checkPortableMetadata(folder);
  for (const file of fs.readdirSync(folder, { recursive: true }).filter((f) => f.endsWith('.md'))) {
    const body = fs.readFileSync(path.join(folder, file), 'utf8');
    assert.doesNotMatch(
      body,
      /ECU_ROOT|CLAUDE_PLUGIN_ROOT|\$ARGUMENTS|ecu:|\.claude\/|mcp__unreal-mcp__|Antigravity|undefined|Manage MCP Servers/,
      file,
    );
    for (const [, base, rel] of body.matchAll(/<(ecu|skills)>\/([a-z0-9./_-]+\.(?:mjs|md))/gi))
      assert.ok(fs.existsSync(path.join(base === 'ecu' ? runtime : folder, rel)), file + ' -> ' + rel);
  }
  const build = fs.readFileSync(path.join(folder, 'ecu-build/SKILL.md'), 'utf8');
  assert.match(build, /Never close, restart or exit the editor/);
  const result = spawnSync(process.execPath, [path.join(runtime, 'scripts/ue-env.mjs')], {
    cwd: project,
    env: { ...process.env, ECU_IN_EDITOR: '1' },
    encoding: 'utf8',
    timeout: 15000,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).inEditor, true);
});

test('shared project skill policies are diagnosed, repaired when missing and preserved when edited', async (t) => {
  const { local } = lab(t);
  const { skillRoots } = await local('install', '--target', 'zed');
  const key = 'ecu-build/' + policyPath;
  const file = path.join(skillRoots.zed, key);
  const doctor = () => local('doctor', '--target', 'codex', '--skill', 'build');
  const clean = await doctor();
  assert.deepEqual(clean.problems, []);
  assert.deepEqual(clean.roots[0].missingPolicies, []);
  const extra = 'ecu-blueprint/' + policyPath;
  const custom = path.join(skillRoots.zed, extra);
  fs.mkdirSync(path.dirname(custom), { recursive: true });
  const customBytes = 'policy:\n  allow_implicit_invocation: false\n# local preference\n';
  fs.writeFileSync(custom, customBytes);
  const blueprint = await local('doctor', '--target', 'codex', '--skill', 'blueprint');
  assert.deepEqual(blueprint.roots[0].unexpectedPolicies, [extra]);
  assert.deepEqual(blueprint.problems, []);
  assert.equal(blueprint.activeSkill, 'unknown');
  assert.ok(!JSON.stringify(blueprint).includes('local preference'));
  const original = fs.readFileSync(file);
  fs.unlinkSync(file);
  const missing = await doctor();
  assert.deepEqual(missing.roots[0].unexpectedPolicies, []);
  assert.deepEqual(missing.roots[0].missingPolicies, [key]);
  assert.deepEqual(missing.roots[0].missingGuides, []);
  assert.ok(missing.problems.length);
  assert.ok(!fs.existsSync(file));
  assert.deepEqual((await local('repair')).changes, ['zed/skills/' + key]);
  assert.deepEqual(fs.readFileSync(file), original);
  const edited = 'policy:\n  allow_implicit_invocation: true\n';
  fs.writeFileSync(file, edited);
  const changed = await doctor();
  assert.deepEqual(changed.roots[0].different, [key]);
  assert.deepEqual(changed.roots[0].modified, [key]);
  for (const command of ['update', 'repair']) await assert.rejects(local(command), /modified/);
  assert.deepEqual((await local('uninstall')).preserved, ['zed/skills/' + key]);
  assert.equal(fs.readFileSync(file, 'utf8'), edited);
  assert.equal(fs.readFileSync(custom, 'utf8'), customBytes);
});

test('project installs reject plugin targets, links and unowned files before writing', async (t) => {
  const { home, project, local, run } = lab(t);
  await assert.rejects(local('install', '--target', 'codex,kimi'), /project/);
  await assert.rejects(run('setup', '--target', 'kimi', '--project', home), /home/);
  const outside = path.join(home, 'outside');
  fs.mkdirSync(outside);
  const dir = path.join(project, '.kimi-code');
  fs.symlinkSync(outside, dir, 'junction');
  await assert.rejects(local('install', '--target', 'kimi'), /linked/);
  assert.deepEqual(fs.readdirSync(outside), []);
  fs.unlinkSync(dir);
  const file = path.join(dir, 'skills/ecu-plan/SKILL.md');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, 'owned by user');
  const before = fs.readdirSync(project, { recursive: true }).sort();
  await assert.rejects(local('install', '--target', 'portable'), /unmanaged/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'owned by user');
  assert.deepEqual(fs.readdirSync(project, { recursive: true }).sort(), before);
});

test('adding skills keeps the legacy clients intact and rollback restores that selection', async (t) => {
  const { home, run } = lab(t);
  const existing = ['claude', 'codex', 'antigravity'];
  const original = await run('install', '--target', existing.join(','));
  assert.deepEqual((await run('setup', '--target', 'all', '--dry-run')).targets, existing);
  const extra = await run('install', '--target', 'portable');
  assert.deepEqual(extra.targets, [...existing, ...portable]);
  assert.deepEqual((await run('install', '--target', 'portable', '--dry-run')).changes, []);
  assert.ok(extra.changes.every((key) => portable.includes(key.split('/')[0])));
  assert.deepEqual(extra.clientCommands, []);
  assert.deepEqual((await run('rollback')).targets, original.targets);
  // 0.2.2 validates every target in the previous snapshot even for a read-only status check.
  const state = JSON.parse(fs.readFileSync(path.join(home, '.ecu/install-state.json'), 'utf8'));
  assert.equal(state.previous, null);
  const restored = await run('status');
  assert.deepEqual(restored.problems, []);
  assert.equal(restored.previous, extra.version);
  assert.deepEqual((await run('rollback')).targets, extra.targets);
  assert.deepEqual((await run('rollback')).targets, original.targets);
  const file = path.join(home, '.kimi-code/skills/ecu-plan/SKILL.md');
  await run('install', '--target', 'kimi');
  fs.unlinkSync(file);
  assert.deepEqual((await run('repair')).changes, ['kimi/skills/ecu-plan/SKILL.md']);
  fs.writeFileSync(file, 'edited');
  await assert.rejects(run('update'), /modified/);
  await run('uninstall');
  assert.equal(fs.readFileSync(file, 'utf8'), 'edited');
});

test('a project keeps separate settings and rollback history without writing configuration into the repo', async (t) => {
  const { project, local, run } = lab(t);
  const config = path.join(project, '.cursor/mcp.json');
  fs.mkdirSync(path.dirname(config));
  fs.writeFileSync(config, 'personal settings');
  await local('setup', '--target', 'cursor, cursor', '--checks', 'off');
  assert.deepEqual((await local('status')).targets, ['cursor']);
  await local('install', '--target', 'grok');
  assert.deepEqual((await local('rollback')).targets, ['cursor']);
  assert.equal((await run('status')).installed, null);
  assert.equal(fs.existsSync(path.join(project, '.ecu')), false);
  await local('uninstall');
  assert.equal(fs.readFileSync(config, 'utf8'), 'personal settings');
  await assert.rejects(local('install', '--target', 'all'), /project/);
  await assert.rejects(local('install', '--target', 'kimi,../other'), /target/);
});

test('Fab installation resolves in portable and Unreal copies and Doctor detects a missing guide', async (t) => {
  const { project, local } = lab(t);
  const guide = 'ecu-unreal-mcp/references/fab-install.md';
  const { files } = snapshot(root, ['zed', 'unreal']);
  for (const prefix of ['zed/skills/', 'Skills/ECU/']) {
    assert.ok(
      Buffer.from(files[prefix + guide], 'base64')
        .toString()
        .includes('ecu-diagnose-missing-assets'),
    );
    for (const name of ['ecu-fab', 'ecu-unreal-mcp']) {
      const entry = Buffer.from(files[prefix + name + '/SKILL.md'], 'base64').toString();
      assert.ok(entry.includes('<skills>/' + guide));
    }
  }
  await local('install', '--unreal');
  fs.unlinkSync(path.join(project, 'Skills/ECU', guide));
  const report = await local('doctor', '--unreal', '--skill', 'fab');
  assert.deepEqual(report.roots[0].missingGuides, [guide]);
});

test('Unreal project bundles ship blueprint-authoring.md and detect its omission before editor use', async (t) => {
  const { project, local } = lab(t);
  await local('install', '--unreal');
  const guide = path.join(project, 'Skills/ECU/ecu-unreal-standards/references/blueprint-authoring.md');
  const entry = path.join(project, 'Skills/ECU/ecu-blueprint/SKILL.md');
  assert.ok(fs.existsSync(guide), 'blueprint-authoring.md must be installed in Skills/ECU');
  assert.ok(
    fs.readFileSync(entry, 'utf8').includes('<skills>/ecu-unreal-standards/references/blueprint-authoring.md'),
    'ecu-blueprint must resolve blueprint-authoring.md',
  );
  // Negative control: removing the guide must fail project diagnostics before opening the editor.
  fs.unlinkSync(guide);
  const report = await local('doctor', '--unreal', '--skill', 'blueprint');
  assert.ok(report.problems.length > 0, 'omitting blueprint-authoring.md must report a diagnostic problem');
  assert.deepEqual(report.roots[0].missingGuides, ['ecu-unreal-standards/references/blueprint-authoring.md']);
});
