import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { execute } from '../cli/ecu.mjs';
import { location } from '../cli/files.mjs';
import { nativeTargets, nativePaths, isBundle } from '../cli/native.mjs';
import { makeTempDir, makeUnrealProject, removeDir } from './helpers.mjs';

function lab(t) {
  const home = fs.realpathSync(makeTempDir('ecu native '));
  t.after(() => removeDir(home));
  const project = path.join(home, 'Unreal Game');
  makeUnrealProject(project);
  const run = (...args) => execute([...args, '--offline'], { home });
  const local = (...args) => run(...args, '--project', project);
  return { project, run, local };
}

const read = (file) => fs.readFileSync(file, 'utf8');
const json = (file) => JSON.parse(read(file));
const blocked = 'Intermediate/Auto.cpp';

test('the published native matrix matches the installer', () => {
  const guide = read(new URL('../docs/installation.md', import.meta.url));
  const matrix = guide.split('### Native client matrix')[1].split('## Manage the installation')[0];
  const ids = [...matrix.matchAll(/^\| \[([\w-]+)\]\(/gm)].map((match) => match[1]);
  assert.deepEqual(ids.sort(), [...nativeTargets].sort());
});

function invoke(root, id, phase, data, expected = 0) {
  const file = path.join(root, 'ecu-unreal-standards/cli/native/command.mjs');
  const proc = spawnSync(process.execPath, [file, id, phase], {
    input: JSON.stringify(data),
    encoding: 'utf8',
    cwd: data.cwd,
    windowsHide: true,
    timeout: 10000,
  });
  assert.equal(proc.status, expected, id + ' ' + proc.stderr);
  if (expected === 2) assert.match(proc.stderr, /generated/);
  return proc.stdout ? JSON.parse(proc.stdout) : null;
}

test('native adapters stage actual entry points and preserve the selected scope across updates', async (t) => {
  const { project, run, local } = lab(t);
  const args = ['install', '--target', nativeTargets.join(','), '--native'];
  const preview = await local(...args, '--dry-run');
  assert.deepEqual(fs.readdirSync(project), ['Demo.uproject']);
  const plan = await local(...args);
  assert.deepEqual(plan.changes, preview.changes);
  assert.deepEqual(plan.native, nativeTargets);
  assert.deepEqual(plan.clientCommands, []);
  for (const id of nativeTargets) {
    const folder = plan.skillRoots[id];
    assert.ok(fs.existsSync(path.join(folder, 'ecu-doctor/SKILL.md')));
    for (const rel of nativePaths(id)) {
      const file = path.join(project, rel);
      assert.ok(fs.statSync(file).isFile());
      if (rel.endsWith('.json')) json(file);
    }
    if (isBundle(id)) {
      assert.equal(path.dirname(folder), path.join(project, '.ecu-plugins', id));
      assert.equal(json(path.join(project, nativePaths(id)[0])).version, plan.version);
    }
  }
  assert.deepEqual((await local('update')).changes, []);
  assert.deepEqual((await local('doctor')).native, nativeTargets);
  assert.equal((await run('status')).installed, null);
  assert.deepEqual((await local('install', '--target', 'zed')).native, nativeTargets);
  await local('setup', '--target', 'kimi');
  assert.ok(!fs.existsSync(path.join(project, '.cursor/hooks.json')));
  assert.ok(fs.existsSync(path.join(project, '.kimi-code/skills/ecu-doctor/SKILL.md')));
  assert.deepEqual((await local('rollback')).native, nativeTargets);
  const hook = path.join(project, '.cursor/hooks.json');
  fs.unlinkSync(hook);
  await local('repair');
  assert.equal(json(hook).version, 1);
  await local('uninstall');
  for (const id of nativeTargets)
    for (const rel of nativePaths(id)) assert.ok(!fs.existsSync(path.join(project, rel)));
});

test('native selection is explicit, project-only and refuses collisions and linked destinations', async (t) => {
  const { project, run, local } = lab(t);
  const args = ['install', '--native', '--target'];
  await assert.rejects(run(...args, 'cursor'), /--project/);
  await assert.rejects(local(...args, 'cursor,zed'), /--native/);
  await assert.rejects(local(...args, 'portable'), /--native/);
  assert.throws(() => location({ project }, 'cursor/native/.cursor/settings.json'), /Invalid native/);
  assert.throws(() => location({ home: project }, 'cursor/native/.cursor/hooks.json'), /Invalid skill/);
  const config = path.join(project, '.cursor/hooks.json');
  fs.mkdirSync(path.dirname(config));
  fs.writeFileSync(config, 'existing');
  await assert.rejects(local(...args, 'pi,cursor'), /unmanaged/);
  assert.equal(read(config), 'existing');
  assert.ok(!fs.existsSync(path.join(project, '.pi')));
  fs.symlinkSync(path.dirname(config), path.join(project, '.ecu-plugins'), 'junction');
  await assert.rejects(local(...args, 'kimi'), /linked/);
});

test('removing an edited native entry leaves its runtime and rollback history intact', async (t) => {
  const { project, local } = lab(t);
  await local('install', '--target', 'cursor,kimi,gemini');
  const plan = await local('install', '--target', 'cursor,kimi,gemini', '--native');
  for (const id of plan.native) {
    const entry = path.join(project, nativePaths(id).at(-1));
    const helper = path.join(plan.skillRoots[id], 'ecu-unreal-standards/cli/native/command.mjs');
    const original = read(entry);
    const bytes = read(helper);
    fs.appendFileSync(entry, '\n');
    const before = await local('status');
    for (const command of [['setup', '--target', 'cursor,kimi,gemini'], ['rollback'], ['uninstall']]) {
      for (const flags of [['--dry-run'], []]) {
        await assert.rejects(local(...command, ...flags), (error) => {
          assert.match(error.message, /modified native/i);
          assert.ok(error.message.includes(entry));
          return true;
        });
      }
    }
    assert.equal(read(entry), original + '\n');
    assert.equal(read(helper), bytes);
    assert.deepEqual(await local('status'), before);
    fs.writeFileSync(entry, original);
  }
  assert.deepEqual((await local('rollback')).native, []);
  assert.deepEqual((await local('rollback')).native, plan.native);
  const skill = path.join(plan.skillRoots.cursor, 'ecu-doctor/SKILL.md');
  fs.appendFileSync(skill, '\nlocal note\n');
  const removed = await local('uninstall');
  assert.deepEqual(removed.preserved, ['cursor/skills/ecu-doctor/SKILL.md']);
  assert.match(read(skill), /local note/);
});

test('command adapters use host-specific context, guard decisions and default permissions', async (t) => {
  const { project: cwd, local } = lab(t);
  const ids = nativeTargets.filter((id) => !['opencode', 'pi', 'hermes', 'openclaw'].includes(id));
  const { skillRoots } = await local('install', '--native', '--target', ids.join(','));
  const tool_input = { file_path: blocked, content: 'text' };
  const write = { cwd, tool_name: 'Write', tool_input };
  const before = (id, data = write, code = 0) => invoke(skillRoots[id], id, 'before', data, code);
  for (const id of ['kimi', 'codebuddy', 'qwen']) before(id, write, 2);
  assert.equal(before('cursor').permission, 'deny');
  assert.equal(before('cursor', { ...write, tool_name: 'Read' }).permission, 'allow');
  assert.equal(before('gemini', { ...write, tool_name: 'write_file' }).decision, 'deny');
  assert.equal(before('grok', { cwd, toolName: 'edit_file', toolInput: { path: blocked } }).decision, 'deny');
  assert.equal(before('mistral-vibe', { ...write, tool_name: 'file_system.write_file' }).decision, 'deny');
  assert.equal(
    before('copilot', { cwd, toolName: 'create', toolArgs: JSON.stringify({ path: blocked }) }).permissionDecision,
    'deny',
  );
  assert.equal(before('copilot', { cwd, toolName: 'read', toolArgs: '{' }), null);
  assert.equal(
    before('grok', { cwd, toolName: 'write', toolInput: { path: 'Source/Test.cpp', content: 'int x;' } }),
    null,
  );
  assert.equal(
    before('grok', { cwd, toolName: 'write', toolInput: { path: 'Source/Test.cpp', content: '// NOLINT' } })
      .decision,
    'deny',
  );
  for (const id of ['qoder', 'kimi', 'codebuddy', 'cursor', 'gemini', 'qwen', 'mistral-vibe'])
    assert.match(JSON.stringify(invoke(skillRoots[id], id, 'start', { cwd })), /ecu-doctor/);
  const kiro = json(path.join(cwd, '.kiro/hooks/ecu.json'));
  assert.equal(kiro.version, 'v1');
  assert.equal(kiro.hooks[0].when.type, 'fileEdited');
  assert.equal(invoke(skillRoots.kiro, 'kiro', 'format', { cwd, filePath: 'unrelated.txt' }), null);
});

test('generated Cursor and Kiro commands format only project C++ files', async (t) => {
  if (spawnSync('clang-format', ['--version']).error) return t.skip('clang-format unavailable');
  const { project, local } = lab(t);
  await local('install', '--native', '--target', 'cursor,kiro');
  fs.writeFileSync(path.join(project, '.clang-format'), 'BasedOnStyle: LLVM\n');
  const commands = [
    json(path.join(project, '.cursor/hooks.json')).hooks.afterFileEdit[0].command,
    json(path.join(project, '.kiro/hooks/ecu.json')).hooks[0].then.command,
  ];
  const original = 'int  main( ){return 0;}\n';
  for (const [index, command] of commands.entries()) {
    const [bin, ...args] = command.split(' ');
    assert.equal(bin, 'node');
    for (const rel of ['main.cpp', '../outside.cpp', blocked]) {
      const file = path.resolve(project, rel);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, original);
      const input = JSON.stringify(index ? { filePath: file } : { file_path: file });
      const proc = spawnSync(process.execPath, args, { cwd: project, input, encoding: 'utf8', timeout: 15000 });
      assert.equal(proc.status, 0, proc.stderr);
      assert.equal(read(file), rel === 'main.cpp' ? 'int main() { return 0; }\n' : original);
    }
  }
});

test('workspace context hooks are opt-in, idempotent and limited to Unreal projects', async (t) => {
  const { project, local } = lab(t);
  await local('install', '--native', '--target', 'openclaw,hermes');
  fs.writeFileSync(path.join(project, 'package.json'), '{"type":"module"}');
  const { default: handler } = await import(pathToFileURL(path.join(project, 'hooks/ecu/handler.js')));
  const event = { type: 'agent', action: 'bootstrap', context: { workspaceDir: project, bootstrapFiles: [] } };
  handler(event);
  handler(event);
  assert.equal(event.context.bootstrapFiles.length, 1);
  assert.match(event.context.bootstrapFiles[0].content, /ecu-doctor/);
  event.context = { workspaceDir: path.dirname(project), bootstrapFiles: [] };
  handler(event);
  assert.deepEqual(event.context.bootstrapFiles, []);
  const python = spawnSync(
    process.platform === 'win32' ? 'python' : 'python3',
    [
      '-I',
      '-B',
      '-c',
      [
        'import runpy',
        'plugin = runpy.run_path(".hermes/plugins/ecu/__init__.py")',
        'assert plugin["project_context"]() is None',
        'assert "ecu-doctor" in plugin["project_context"](is_first_turn=True)["context"]',
      ].join('\n'),
    ],
    { cwd: project, encoding: 'utf8', windowsHide: true, timeout: 10000 },
  );
  if (python.error?.code !== 'ENOENT') assert.equal(python.status, 0, python.stderr);
});

test('a formatting event cannot redirect an installed adapter to a different Unreal project', async (t) => {
  if (spawnSync('clang-format', ['--version']).error) return t.skip('clang-format unavailable');
  const { project, local } = lab(t);
  const neighbor = path.join(path.dirname(project), 'Neighbor');
  makeUnrealProject(neighbor);
  const { skillRoots } = await local('install', '--target', 'cursor,kiro,opencode,pi', '--native');
  const original = 'int  main( ){return 0;}\n';
  for (const folder of [project, neighbor]) {
    fs.writeFileSync(path.join(folder, '.clang-format'), 'BasedOnStyle: LLVM\n');
    fs.writeFileSync(path.join(folder, 'main.cpp'), original);
  }
  for (const [id, folder] of Object.entries(skillRoots)) {
    const entry = path.join(folder, 'ecu-unreal-standards/cli/native/runtime.mjs');
    const { format } = await import(pathToFileURL(entry));
    format(neighbor, 'main.cpp');
    assert.equal(read(path.join(neighbor, 'main.cpp')), original, id);
    const file = path.join(project, 'main.cpp');
    assert.equal(read(file), original, id);
    format(project, 'main.cpp');
    assert.equal(read(file), 'int main() { return 0; }\n', id);
    fs.writeFileSync(file, original);
  }
});

test('Pi and both OpenCode APIs receive edit events from installed extensions', async (t) => {
  const { project, local } = lab(t);
  await local('install', '--native', '--target', 'opencode,pi');
  fs.writeFileSync(path.join(project, 'package.json'), '{"type":"module"}');
  const load = async (id, query = '') =>
    (await import(pathToFileURL(path.join(project, nativePaths(id)[0])).href + query)).default;
  const on = {};
  const pi = await load('pi');
  pi({
    on: (event, callback) => {
      on[event] = callback;
    },
  });
  const event = { toolName: 'write', input: { path: blocked } };
  const ctx = { cwd: project };
  assert.match(on.before_agent_start({ systemPrompt: 'base' }, ctx).systemPrompt, /base\nECU/);
  assert.equal(on.tool_call(event, ctx).block, true);
  assert.equal(on.tool_call({ ...event, toolName: 'read' }, ctx), undefined);
  on.tool_result({ ...event, isError: true }, ctx);
  const legacy = await (await load('opencode'))({});
  const args = { filePath: blocked };
  await assert.rejects(legacy['tool.execute.before']({ tool: 'write' }, { args }), /generated/);
  const sdk = path.join(project, 'node_modules/@opencode/plugin');
  fs.mkdirSync(sdk, { recursive: true });
  fs.writeFileSync(path.join(sdk, 'package.json'), '{"type":"module","exports":"./index.js"}');
  fs.writeFileSync(path.join(sdk, 'index.js'), 'export const Plugin = { define: (spec) => spec };');
  const v2 = await load('opencode', '?v2');
  await v2.setup({
    tool: {
      hook: (name, callback) => {
        on[name] = callback;
      },
    },
  });
  assert.throws(() => on['execute.before']({ tool: 'edit', input: args }), /generated/);
  on['execute.after']({ status: 'error', tool: 'edit', input: args });
});
