import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { execute } from '../cli/ecu.mjs';
import { parseFrontmatter } from '../scripts/lib/targets/text.mjs';

const clients = {
  kimi: ['.kimi-code', '.kimi-code'],
  cursor: ['.cursor', '.cursor'],
  opencode: ['.config/opencode', '.opencode'],
  gemini: ['.gemini', '.gemini'],
  copilot: ['.copilot', '.github'],
  grok: ['.grok', '.grok'],
  qwen: ['.qwen', '.qwen'],
  'mistral-vibe': ['.vibe', '.vibe'],
  zed: ['.agents', '.agents'],
  codebuddy: ['.codebuddy', '.codebuddy'],
  joycode: ['.joycode', '.joycode'],
  hermes: ['.hermes', '.hermes'],
  openclaw: ['.openclaw', '.'],
  adal: ['.adal', '.adal'],
  kiro: ['.kiro', '.kiro'],
  qoder: ['.qoder', '.qoder'],
  trae: ['.trae', '.trae'],
  pi: ['.pi/agent', '.pi'],
};

function lab(t) {
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ecu skill user ')));
  t.after(() => fs.rmSync(home, { recursive: true, force: true, maxRetries: 4 }));
  const project = path.join(home, 'Game project');
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, 'Game.uproject'), '{"EngineAssociation":"5.9"}');
  const run = (...args) => execute([...args, '--offline'], { home });
  const local = (...args) => run(...args, '--project', project);
  return { home, project, run, local };
}

for (const [target, [globalDir, projectDir]] of Object.entries(clients)) {
  test(target + ' receives self-contained skills and role guides in both scopes', async (t) => {
    const { home, project, run, local } = lab(t);
    const folder = path.join(home, globalDir, 'skills');
    const preview = await run('install', '--target', target, '--dry-run');
    assert.deepEqual(preview.clientCommands, []);
    assert.deepEqual(fs.readdirSync(home), ['Game project']);
    assert.deepEqual((await run('install', '--target', target)).changes, preview.changes);
    const skills = fs.readdirSync(folder);
    assert.equal(skills.length, 27);
    assert.ok(!skills.includes('ecu-install-rules'));
    const runtime = path.join(folder, 'ecu-unreal-standards');
    assert.equal(fs.readdirSync(path.join(runtime, 'agents')).length, 4);
    for (const name of skills) {
      const { data } = parseFrontmatter(fs.readFileSync(path.join(folder, name, 'SKILL.md'), 'utf8'));
      assert.equal(data.name, name);
      assert.match(name, /^ecu-[a-z0-9-]+$/);
      assert.ok(data.description.length > 0 && data.description.length <= 1024);
    }
    for (const file of fs.readdirSync(folder, { recursive: true }).filter((f) => f.endsWith('.md'))) {
      const body = fs.readFileSync(path.join(folder, file), 'utf8');
      assert.doesNotMatch(
        body,
        /CLAUDE_PLUGIN_ROOT|\$ARGUMENTS|ecu:|\.claude\/|mcp__unreal-mcp__|Antigravity|undefined|Manage MCP Servers/,
        file,
      );
      for (const [, base, rel] of body.matchAll(/<(ecu|skills)>\/([a-z0-9./_-]+\.(?:mjs|md))/gi))
        assert.ok(fs.existsSync(path.join(base === 'ecu' ? runtime : folder, rel)), file + ' -> ' + rel);
    }
    const build = fs.readFileSync(path.join(folder, 'ecu-build/SKILL.md'), 'utf8');
    assert.match(build, /explicit request/);
    assert.match(build, /Never close, restart or exit the editor/);
    const result = spawnSync(process.execPath, [path.join(runtime, 'scripts/ue-env.mjs')], {
      cwd: project,
      env: { ...process.env, ECU_IN_EDITOR: '1' },
      encoding: 'utf8',
      timeout: 15000,
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).inEditor, true);
    const status = await run('doctor');
    assert.equal(status.skillRoots[target], folder);
    assert.deepEqual(status.problems, []);
    assert.deepEqual((await run('update')).changes, []);
    await local('setup', '--target', target);
    assert.equal((await local('status')).skillRoots[target], path.join(project, projectDir, 'skills'));
    await local('uninstall');
    assert.ok(fs.existsSync(path.join(folder, 'ecu-plan/SKILL.md')));
    assert.ok(!fs.existsSync(path.join(project, projectDir, 'skills/ecu-plan/SKILL.md')));
    await run('uninstall');
    assert.ok(!fs.existsSync(path.join(folder, 'ecu-plan/SKILL.md')));
  });
}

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
  await assert.rejects(local('install', '--target', 'portable'), /unmanaged/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'owned by user');
  assert.deepEqual(fs.readdirSync(project).sort(), ['.kimi-code', 'Game.uproject']);
});

test('adding skills keeps the legacy clients intact and rollback restores that selection', async (t) => {
  const { home, run } = lab(t);
  const existing = ['claude', 'codex', 'antigravity'];
  const original = await run('install', '--target', existing.join(','));
  assert.deepEqual((await run('setup', '--target', 'all', '--dry-run')).targets, existing);
  const extra = await run('install', '--target', 'portable');
  assert.deepEqual(extra.targets, [...existing, ...Object.keys(clients)]);
  assert.deepEqual((await run('install', '--target', 'portable', '--dry-run')).changes, []);
  assert.ok(extra.changes.every((key) => Object.hasOwn(clients, key.split('/')[0])));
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
  await local('setup', '--target', 'cursor,cursor', '--checks', 'off');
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
