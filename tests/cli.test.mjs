import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeTempDir, makeUnrealProject, removeDir } from './helpers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function run(script, args = [], { input, env = {}, cwd } = {}) {
  return spawnSync(process.execPath, [path.join(ROOT, script), ...args], {
    input,
    cwd,
    encoding: 'utf8',
    env: { ...process.env, UE_ENGINE_DIR: '', ...env },
  });
}

function makeFakeEngine(t) {
  const engine = makeTempDir('ue-engine-');
  t.after(() => removeDir(engine));
  fs.mkdirSync(path.join(engine, 'Engine', 'Build'), { recursive: true });
  fs.writeFileSync(path.join(engine, 'Engine', 'Build', 'Build.version'), '{"MajorVersion":5,"MinorVersion":9}');
  return engine;
}

function unrealProject(t, options) {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  makeUnrealProject(root, options);
  return root;
}

test('scaffold-plugin creates the plugin under Plugins/ and refuses a second run', (t) => {
  const root = unrealProject(t);
  const first = run('scripts/scaffold-plugin.mjs', ['--project', root, '--name', 'MyTool', '--author', 'Ada']);
  assert.equal(first.status, 0, first.stderr);
  const report = JSON.parse(first.stdout);
  assert.equal(report.pluginDir, path.join(root, 'Plugins', 'MyTool'));
  assert.ok(fs.existsSync(path.join(root, 'Plugins/MyTool/MyTool.uplugin')));
  assert.ok(fs.existsSync(path.join(root, 'Plugins/MyTool/Source/MyToolEditor/MyToolEditor.Build.cs')));

  const second = run('scripts/scaffold-plugin.mjs', ['--project', root, '--name', 'MyTool']);
  assert.notEqual(second.status, 0);
  assert.match(second.stderr, /already exists/);
});

test('scaffold-plugin --dry-run lists files without writing them', (t) => {
  const root = unrealProject(t);
  const result = run('scripts/scaffold-plugin.mjs', ['--project', root, '--name', 'MyTool', '--dry-run']);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).files.length, 6);
  assert.equal(fs.existsSync(path.join(root, 'Plugins')), false);
});

test('scaffold-plugin explains bad input', (t) => {
  const root = unrealProject(t);
  const noName = run('scripts/scaffold-plugin.mjs', ['--project', root]);
  assert.notEqual(noName.status, 0);
  assert.match(noName.stderr, /--name/);

  const notUnreal = makeTempDir();
  t.after(() => removeDir(notUnreal));
  const noProject = run('scripts/scaffold-plugin.mjs', ['--project', notUnreal, '--name', 'MyTool']);
  assert.notEqual(noProject.status, 0);
  assert.match(noProject.stderr, /\.uproject/);
});

test('add-module adds a Runtime module to an existing plugin', (t) => {
  const root = unrealProject(t);
  run('scripts/scaffold-plugin.mjs', ['--project', root, '--name', 'MyTool']);
  const pluginDir = path.join(root, 'Plugins', 'MyTool');
  const result = run('scripts/add-module.mjs', ['--plugin', pluginDir, '--name', 'MyToolCore', '--type', 'Runtime']);
  assert.equal(result.status, 0, result.stderr);
  const descriptor = JSON.parse(fs.readFileSync(path.join(pluginDir, 'MyTool.uplugin'), 'utf8'));
  assert.deepEqual(descriptor.Modules.map((m) => m.Name), ['MyToolEditor', 'MyToolCore']);
  assert.ok(fs.existsSync(path.join(pluginDir, 'Source/MyToolCore/MyToolCore.Build.cs')));

  const again = run('scripts/add-module.mjs', ['--plugin', pluginDir, '--name', 'MyToolCore', '--type', 'Runtime']);
  assert.notEqual(again.status, 0);
});

test('add-module explains a missing plugin descriptor', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const result = run('scripts/add-module.mjs', ['--plugin', root, '--name', 'X2', '--type', 'Runtime']);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /\.uplugin/);
});

test('ue-env reports the project and engine as JSON', (t) => {
  const root = unrealProject(t, {
    mcp: { mcpServers: { 'unreal-mcp': { type: 'http', url: 'http://127.0.0.1:8000/mcp' } } },
  });
  const engine = makeFakeEngine(t);
  const result = run('scripts/ue-env.mjs', ['--project', root], { env: { UE_ENGINE_DIR: engine } });
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.uproject, path.join(root, 'Demo.uproject'));
  assert.equal(report.engineDir, engine);
  assert.equal(report.mcpUrl, 'http://127.0.0.1:8000/mcp');
  assert.ok(report.tools.build);
});

test('ue-env separates overlapping client configs and skips managed config for portable skills', (t) => {
  const endpoint = (port) => 'http://127.0.0.1:' + port + '/mcp';
  const root = unrealProject(t, { mcp: { 'unreal-mcp': { url: endpoint(8123) } } });
  fs.mkdirSync(path.join(root, '.codex'));
  fs.mkdirSync(path.join(root, '.agents'));
  const toml = path.join(root, '.codex/config.toml');
  fs.writeFileSync(toml, '[mcp_servers.unreal-mcp]\nurl = "' + endpoint(8111) + '"');
  fs.writeFileSync(path.join(root, '.agents/mcp_config.json'), JSON.stringify({ 'unreal-mcp': { serverUrl: endpoint(8188) } }));
  function probe(harness) {
    const args = harness ? ['--harness', harness] : [];
    const result = run('scripts/ue-env.mjs', [...args, '--project', root], { env: { ECU_IN_EDITOR: '0' } });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  }
  assert.equal(probe().mcpUrl, endpoint(8123));
  assert.equal(probe('claude').mcpUrl, endpoint(8123));
  assert.equal(probe('codex').mcpUrl, endpoint(8111));
  assert.equal(probe('antigravity').mcpUrl, endpoint(8188));
  const portable = probe('portable');
  assert.equal(portable.mcpUrl, null);
  assert.equal(portable.mcpSource, null);
  assert.equal(portable.inEditor, false);
  fs.unlinkSync(toml);
  assert.equal(probe('codex').mcpUrl, null);
});

test('ue-env explains a missing engine and gives no tool paths', (t) => {
  const root = unrealProject(t);
  const result = run('scripts/ue-env.mjs', ['--project', root], { env: { UE_ENGINE_DIR: path.join(root, 'nope') } });
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.engineDir, null);
  assert.equal(report.tools, null);
  assert.match(report.problem, /Build\.version/);
});

test('ue-env fails clearly outside an Unreal project', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const result = run('scripts/ue-env.mjs', ['--project', root]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /\.uproject/);
});

test('guard hook blocks a write into Intermediate with exit code 2', (t) => {
  const root = unrealProject(t);
  const input = JSON.stringify({ tool_name: 'Write', tool_input: { file_path: path.join(root, 'Intermediate', 'a.h') } });
  const result = run('hooks/scripts/guard-paths.mjs', [], { input, env: { CLAUDE_PROJECT_DIR: root } });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Intermediate/);
});

test('guard hook allows source edits and tolerates bad input', (t) => {
  const root = unrealProject(t);
  const ok = JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: path.join(root, 'Source', 'a.cpp') } });
  assert.equal(run('hooks/scripts/guard-paths.mjs', [], { input: ok, env: { CLAUDE_PROJECT_DIR: root } }).status, 0);
  assert.equal(run('hooks/scripts/guard-paths.mjs', [], { input: 'not json' }).status, 0);
});

test('session hook is silent outside Unreal projects', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const result = run('hooks/scripts/session-start.mjs', [], { input: '{}', env: { CLAUDE_PROJECT_DIR: root } });
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), '');
});

test('session hook keeps project context when fetch blocks port 9 before connecting', (t) => {
  const root = unrealProject(t, {
    mcp: { mcpServers: { 'unreal-mcp': { type: 'http', url: 'http://127.0.0.1:9/mcp' } } },
  });
  const result = run('hooks/scripts/session-start.mjs', [], { input: '{}', env: { CLAUDE_PROJECT_DIR: root } });
  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(result.stdout);
  assert.equal(output.hookSpecificOutput.hookEventName, 'SessionStart');
  assert.match(output.hookSpecificOutput.additionalContext, /Demo\.uproject/);
  assert.match(output.hookSpecificOutput.additionalContext, /inconclusive/);
  assert.doesNotMatch(output.hookSpecificOutput.additionalContext, /connection refused|editor is closed/i);
});

test('format hook never fails the edit', (t) => {
  const root = unrealProject(t);
  const file = path.join(root, 'a.cpp');
  fs.writeFileSync(file, 'int  main( ){return 0;}\n');
  const input = JSON.stringify({ tool_name: 'Write', tool_input: { file_path: file } });
  assert.equal(run('hooks/scripts/format-cpp.mjs', [], { input, env: { CLAUDE_PROJECT_DIR: root } }).status, 0);
  assert.equal(fs.readFileSync(file, 'utf8'), 'int  main( ){return 0;}\n', 'no .clang-format, so no change');
  assert.equal(run('hooks/scripts/format-cpp.mjs', [], { input: '' }).status, 0);
});

test('format hook runs clang-format when the project has a config', (t) => {
  const probe = spawnSync('clang-format', ['--version']);
  if (probe.error) {
    t.skip('clang-format is not installed here');
    return;
  }
  const root = unrealProject(t);
  fs.writeFileSync(path.join(root, '.clang-format'), 'BasedOnStyle: LLVM\n');
  const file = path.join(root, 'a.cpp');
  fs.writeFileSync(file, 'int  main( ){return 0;}\n');
  const input = JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: file } });
  assert.equal(run('hooks/scripts/format-cpp.mjs', [], { input, env: { CLAUDE_PROJECT_DIR: root } }).status, 0);
  assert.equal(fs.readFileSync(file, 'utf8'), 'int main() { return 0; }\n');
});

test('add-module accepts a .uplugin path, a loading phase and an author', (t) => {
  const root = unrealProject(t);
  run('scripts/scaffold-plugin.mjs', ['--project', root, '--name', 'MyTool']);
  const descriptorPath = path.join(root, 'Plugins', 'MyTool', 'MyTool.uplugin');
  const result = run('scripts/add-module.mjs', [
    '--plugin', descriptorPath, '--name', 'MyToolNodes', '--type', 'UncookedOnly', '--phase', 'PreDefault', '--author', 'Ada',
  ]);
  assert.equal(result.status, 0, result.stderr);
  const descriptor = JSON.parse(fs.readFileSync(descriptorPath, 'utf8'));
  assert.deepEqual(descriptor.Modules[1], { Name: 'MyToolNodes', Type: 'UncookedOnly', LoadingPhase: 'PreDefault' });
  const header = fs.readFileSync(path.join(root, 'Plugins/MyTool/Source/MyToolNodes/Private/MyToolNodesModule.h'), 'utf8');
  assert.match(header, /Copyright Ada\./);
});

test('add-module writes nothing when the .uplugin is read-only', (t) => {
  if (process.getuid?.() === 0) {
    t.skip('root ignores file permissions');
    return;
  }
  const root = unrealProject(t);
  run('scripts/scaffold-plugin.mjs', ['--project', root, '--name', 'MyTool']);
  const pluginDir = path.join(root, 'Plugins', 'MyTool');
  fs.chmodSync(path.join(pluginDir, 'MyTool.uplugin'), 0o444);
  const result = run('scripts/add-module.mjs', ['--plugin', pluginDir, '--name', 'MyToolCore']);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /read-only|cannot write/i);
  assert.equal(fs.existsSync(path.join(pluginDir, 'Source', 'MyToolCore')), false);
});

test('ue-env reports a malformed .mcp.json as a problem', (t) => {
  const root = unrealProject(t);
  fs.writeFileSync(path.join(root, '.mcp.json'), '{ nope');
  const report = JSON.parse(run('scripts/ue-env.mjs', ['--project', root]).stdout);
  assert.equal(report.mcpUrl, null);
  assert.match(report.mcpProblem, /not valid JSON/);
});
