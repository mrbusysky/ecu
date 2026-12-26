import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { claudeText, parseFrontmatter, convertText } from '../scripts/lib/targets/text.mjs';
import { makeTempDir, makeUnrealProject, removeDir } from './helpers.mjs';
import { digest, snapshot } from '../cli/files.mjs';
import { isBundle, nativeTargets, portable, targets } from '../cli/targets.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const node = (args, options = {}) => spawnSync(process.execPath, args, { encoding: 'utf8', ...options });
let out;
let fresh;
let codex;
let antigravity;

before(() => {
  out = makeTempDir('build-');
  fresh = path.join(out, 'codex');
  const built = node([path.join(ROOT, 'scripts/build-targets.mjs'), '--out', fresh]);
  assert.equal(built.status, 0, built.stderr);
  codex = path.join(out, 'managed', 'current');
  for (const [rel, content] of Object.entries(snapshot(ROOT, ['codex']).files)) {
    const file = path.join(out, 'managed', rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from(content, 'base64'));
  }
  antigravity = path.join(out, 'antigravity', 'ecu');
  const installed = node([path.join(ROOT, 'scripts/install-antigravity.mjs'), '--out', antigravity]);
  assert.equal(installed.status, 0, installed.stderr);
});
after(() => removeDir(out));

const codexSkills = () => path.join(codex, '.codex-build', 'skills');

test('Fab installation links resolve in generated plugins and preserve the local diagnosis handoff', () => {
  for (const [dir, prefix, command] of [[codex, '.codex-build/skills/', '$ecu:'], [antigravity, 'skills/ecu-', '/ecu-']]) {
    const guide = prefix + 'unreal-mcp/references/fab-install.md';
    for (const name of ['fab', 'unreal-mcp']) {
      const entry = fs.readFileSync(path.join(dir, prefix + name, 'SKILL.md'), 'utf8');
      assert.ok(entry.includes('<ecu>/' + guide), guide);
    }
    assert.ok(fs.readFileSync(path.join(dir, guide), 'utf8').includes(command + 'diagnose-missing-assets'));
  }
});

function filesUnder(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? filesUnder(full) : [full];
  });
}

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const textFiles = (dir) => filesUnder(dir).filter((f) => /\.(md|json|toml|yaml)$/.test(f));

test('the Antigravity README distinguishes Blueprint inspection and explicit material requests', () => {
  const readme = fs.readFileSync(path.join(antigravity, 'README.md'), 'utf8');
  assert.match(readme, /\/ecu-blueprint[^.]*read-only/i);
  assert.match(readme, /approv[^.]*creat[^.]*one Actor Blueprint/i);
  assert.match(readme, /\/ecu-inspect-material-shaders[^.]*explicit[^.]*supplied/i);
});

test('safety templates ship once per layout without embedding their instructions elsewhere', () => {
  const standard = snapshot(ROOT, [...targets, 'unreal']).files;
  const native = snapshot(ROOT, nativeTargets, nativeTargets).files;
  function check(file, bytes, fragments) {
    const portableFile = 'ecu-unreal-standards/' + file;
    function checkCopies(files, expected) {
      const copies = Object.keys(files).filter((key) => {
        const content = Buffer.from(files[key], 'base64');
        return fragments.some((part) => content.includes(part));
      });
      assert.deepEqual(copies.sort(), expected.sort(), file);
      for (const key of expected) assert.equal(files[key], bytes.toString('base64'), key);
    }
    checkCopies(standard, [
      'current/' + file, 'agy/' + file, 'Skills/ECU/' + portableFile,
      ...portable.map((id) => id + '/skills/' + portableFile),
    ]);
    checkCopies(native, nativeTargets.map((id) => id + (isBundle(id) ? '/bundle/' : '/skills/') + portableFile));
  }

  // Pin both the original material safety paragraph and the full instructions used in guarded trials.
  const material = 'templates/MaterialInspection.md.tmpl';
  const materialBytes = fs.readFileSync(path.join(ROOT, material));
  const paragraphs = materialBytes.toString('utf8').trimEnd().split('\n\n');
  assert.equal(digest(paragraphs[0] + '\n'), 'e515b9f10c7a60287a57f9bd1690b214e87a37f3d8ebabee3e233c0f96cac821');
  assert.equal(digest(materialBytes), 'd4fe9b46c91db8bec46857dd26595ee171148d7a76f48f414762023a9990f724');
  check(material, materialBytes, paragraphs);

  const rdg = 'templates/RDGInspection.md.tmpl';
  const rdgBytes = fs.readFileSync(path.join(ROOT, rdg));
  assert.equal(digest(rdgBytes), '6a682cbeb95200cd4013ddf84d21f5b2a56cbd492e28feebe3c23b7497ad5ef0');
  check(rdg, rdgBytes, rdgBytes.toString('utf8').trimEnd().split('. '));
});

test('rendered project commands select only the intended client, including archive conversions', () => {
  const files = snapshot(ROOT, ['claude', 'codex', 'antigravity', 'zed']).files;
  for (const [client, prefix] of Object.entries({
    claude: 'current/skills/', codex: 'current/.codex-build/skills/', antigravity: 'agy/skills/', portable: 'zed/',
  })) {
    const hits = [];
    for (const [name, bytes] of Object.entries(files)) {
      if (!name.startsWith(prefix) || !name.endsWith('.md')) continue;
      const text = Buffer.from(bytes, 'base64').toString();
      for (const [, args] of text.matchAll(/\/scripts\/ue-env\.mjs"([^`\n]*)/g)) {
        assert.equal(args.split('--harness').length, 2, name);
        assert.ok(args.startsWith(' --harness ' + client), name);
        hits.push(name);
      }
    }
    for (const task of ['plan', 'doctor', 'upgrade-engine']) {
      assert.ok(hits.some((file) => file.endsWith(task + '/SKILL.md')), client + ' ' + task);
    }
  }
  const file = 'skills/upgrade-engine/SKILL.md';
  const original = fs.readFileSync(path.join(ROOT, file), 'utf8');
  for (const harness of ['codex', 'antigravity', 'portable']) {
    const opts = { harness, file, skills: ['upgrade-engine'] };
    const fromArchive = convertText(claudeText(original), opts);
    assert.equal(fromArchive, convertText(original, opts));
    assert.ok(fromArchive.includes('ue-env.mjs" --harness ' + harness + ' --project "<projectDir>"'));
  }
});

test('Codex reviewer references resolve to the converted role guide', () => {
  const file = path.join(codexSkills(), 'unreal-standards/references/engine-practices.md');
  assert.ok(fs.readFileSync(file, 'utf8').includes('<ecu>/.codex-build/agents/ue-cpp-reviewer.md'));
});

test('the generated plugin files match the source (run scripts/build-targets.mjs after edits)', () => {
  const generated = filesUnder(fresh).map((f) => path.relative(fresh, f)).sort();
  for (const rel of generated) {
    const base = rel.startsWith('.codex-build') ? codex : ROOT;
    assert.deepEqual(fs.readFileSync(path.join(base, rel)), fs.readFileSync(path.join(fresh, rel)), `${rel} is out of date`);
  }
  const installed = filesUnder(path.join(codex, '.codex-build')).map((f) => path.relative(codex, f)).sort();
  assert.deepEqual(installed, generated.filter((rel) => rel.startsWith('.codex-build')), 'managed and manual builds match');
});

test('Antigravity metadata sits beside the other manifests and matches the converted install', () => {
  const dir = path.join(fresh, '.antigravity-plugin');
  assert.deepEqual(fs.readdirSync(dir).sort(), ['hooks.json', 'plugin.json']);
  const manifest = readJson(path.join(dir, 'plugin.json'));
  const installed = readJson(path.join(antigravity, 'plugin.json'));
  assert.equal(manifest.version, readJson(path.join(ROOT, 'package.json')).version);
  assert.equal(manifest.logo, 'assets/icon.png');
  assert.deepEqual(fs.readFileSync(path.join(ROOT, manifest.logo)), fs.readFileSync(path.join(antigravity, installed.logo)));
  assert.deepEqual(manifest, installed);
  assert.deepEqual(readJson(path.join(fresh, 'hooks.json')), readJson(path.join(antigravity, 'hooks.json')));
  assert.deepEqual(readJson(path.join(dir, 'hooks.json')), readJson(path.join(antigravity, 'hooks.json')));
});

test('shared agent tool lists parse as arrays for Antigravity without changing role permissions', () => {
  const roles = {
    'ue-build-resolver': ['Read', 'Edit', 'Write', 'Grep', 'Glob', 'Bash'],
    'ue-cpp-reviewer': ['Read', 'Grep', 'Glob'],
    'ue-planner': ['Read', 'Grep', 'Glob', 'Bash', 'WebSearch', 'WebFetch'],
    'ue-test-writer': ['Read', 'Edit', 'Write', 'Grep', 'Glob', 'Bash'],
  };
  for (const [name, tools] of Object.entries(roles)) {
    const agent = fs.readFileSync(path.join(ROOT, 'agents', name + '.md'), 'utf8');
    assert.deepEqual(JSON.parse(parseFrontmatter(agent).data.tools), tools);
  }
});

test('every skill has a name matching its folder, a description, and only known frontmatter keys', () => {
  for (const [dir, allowed] of [[codexSkills(), ['name', 'description']], [path.join(antigravity, 'skills'), ['name', 'description', 'disable-model-invocation']]]) {
    const skills = fs.readdirSync(dir);
    assert.ok(skills.length >= 15, dir);
    assert.ok(!skills.includes('ecu-install-rules') && !skills.includes('install-rules'), 'Claude-only skill left out');
    for (const name of skills) {
      const { data } = parseFrontmatter(fs.readFileSync(path.join(dir, name, 'SKILL.md'), 'utf8'));
      assert.equal(data.name, name);
      assert.match(name, dir === codexSkills() ? /^[a-z0-9]+(-[a-z0-9]+)*$/ : /^ecu-[a-z0-9]+(-[a-z0-9]+)*$/);
      assert.ok(data.description.length > 0 && data.description.length <= 1024, name);
      assert.deepEqual(Object.keys(data).filter((k) => !allowed.includes(k)), [], name);
    }
  }
});

test('no Claude Code names or variables are left in the generated text', () => {
  const codexText = [...textFiles(path.join(codex, '.codex-build')), path.join(codex, '.codex-plugin', 'plugin.json'), path.join(codex, 'hooks', 'codex-hooks.json')];
  for (const file of [...codexText, ...textFiles(antigravity)]) {
    const text = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(text, /ECU_ROOT|CLAUDE_PLUGIN_ROOT|\$ARGUMENTS|\/ecu:|ecu:ue-|\.claude\/|\bClaude\b/, file);
  }
});

test('every <ecu>/... path in the generated text exists in that build', () => {
  for (const [dir, files] of [[codex, textFiles(path.join(codex, '.codex-build'))], [antigravity, textFiles(antigravity)]]) {
    for (const file of files) {
      for (const [, rel] of fs.readFileSync(file, 'utf8').matchAll(/<ecu>\/([\w./-]+[\w])/g)) {
        if (rel.includes('<')) continue;
        assert.ok(fs.existsSync(path.join(dir, rel)), `${path.relative(out, file)} points to missing ${rel}`);
      }
    }
  }
});

test('the Codex build has a valid manifest, marketplace, hooks and agents', () => {
  const manifest = readJson(path.join(codex, '.codex-plugin', 'plugin.json'));
  assert.equal(manifest.name, 'ecu');
  assert.ok(fs.existsSync(path.join(codex, manifest.skills)));
  assert.doesNotMatch(manifest.description, /Claude/);
  const hooks = readJson(path.join(codex, manifest.hooks));
  for (const groups of Object.values(hooks.hooks)) {
    for (const handler of groups.flatMap((g) => g.hooks)) {
      const script = /hooks\/scripts\/[\w-]+\.mjs/.exec(handler.command)[0];
      assert.ok(fs.existsSync(path.join(codex, script)), script);
      assert.match(handler.command, /^node "\$\{PLUGIN_ROOT\}\/.+" --harness codex$/);
    }
  }
  assert.equal(hooks.hooks.PreToolUse[0].matcher, 'apply_patch|Edit|Write');
  const market = readJson(path.join(codex, '.agents', 'plugins', 'marketplace.json'));
  assert.equal(market.plugins[0].source.path, './');
  assert.ok(fs.existsSync(path.join(codex, manifest.interface.logo)));
  const reviewer = fs.readFileSync(path.join(codex, '.codex-build', 'codex-agents', 'ue_cpp_reviewer.toml'), 'utf8');
  assert.match(reviewer, /^name = "ue_cpp_reviewer"$/m);
  assert.match(reviewer, /^\[features\]\nshell_tool = false$/m);
  assert.doesNotMatch(fs.readFileSync(path.join(codex, '.codex-build', 'codex-agents', 'ue_planner.toml'), 'utf8'), /shell_tool/);
  assert.match(fs.readFileSync(path.join(codexSkills(), 'build', 'agents', 'openai.yaml'), 'utf8'), /allow_implicit_invocation: false/);
  assert.ok(!fs.existsSync(path.join(codexSkills(), 'plan', 'agents')));
});

test('the Antigravity build has an allowed manifest, hooks, agents and a glob rule', () => {
  const manifest = readJson(path.join(antigravity, 'plugin.json'));
  const allowed = ['$schema', 'name', 'displayName', 'description', 'version', 'logo', 'author', 'suggestedPrompts', 'skills', 'disabled', 'homepage', 'repository', 'license', 'keywords', 'extensions'];
  assert.deepEqual(Object.keys(manifest).filter((k) => !allowed.includes(k)), []);
  assert.match(manifest.name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.ok(manifest.description.length >= 120 && manifest.description.length <= 160, String(manifest.description.length));
  assert.ok(manifest.suggestedPrompts.length <= 3);
  assert.ok(fs.existsSync(path.join(antigravity, manifest.logo)));
  const hooks = readJson(path.join(antigravity, 'hooks.json'));
  const events = ['SessionStart', 'PreInvocation', 'PostInvocation', 'PreToolUse', 'PostToolUse', 'Stop'];
  for (const [event, entries] of Object.entries(hooks.ecu).filter(([k]) => k !== 'enabled')) {
    assert.ok(events.includes(event), event);
    for (const handler of entries.flatMap((e) => e.hooks ?? [e])) {
      const script = /^node \.\/(hooks\/scripts\/[\w-]+\.mjs) --harness antigravity$/.exec(handler.command)[1];
      assert.ok(fs.existsSync(path.join(antigravity, script)), script);
    }
  }
  const reviewer = parseFrontmatter(fs.readFileSync(path.join(antigravity, 'agents', 'ue-cpp-reviewer.md'), 'utf8')).data;
  assert.equal(reviewer.commandExecutionPolicy, 'off');
  assert.equal(reviewer.mainAgent, false);
  const rule = parseFrontmatter(fs.readFileSync(path.join(antigravity, 'rules', 'ecu-unreal-standards.md'), 'utf8')).data;
  assert.equal(rule.trigger, 'glob');
  assert.ok(rule.globs.includes('**/Content/Python/**/*.py'));
  assert.ok(!rule.globs.split(', ').includes('**/*.py'));
  assert.match(rule.globs, /^\*\*\/\*\.h, /);
  assert.equal(parseFrontmatter(fs.readFileSync(path.join(antigravity, 'skills', 'ecu-build', 'SKILL.md'), 'utf8')).data['disable-model-invocation'], true);
  for (const script of ['install-codex-agents.mjs', 'install-antigravity.mjs', 'build-targets.mjs', 'install-rules.mjs']) {
    assert.ok(!fs.existsSync(path.join(antigravity, 'scripts', script)), script);
  }
});

test('Antigravity runs hooks from the plugin folder, so relative hook paths work there', (t) => {
  const project = makeTempDir();
  t.after(() => removeDir(project));
  makeUnrealProject(project);
  const hooks = readJson(path.join(antigravity, 'hooks.json'));
  const guard = hooks.ecu.PreToolUse[0].hooks[0].command.split(' ');
  const input = { conversationId: 'x', workspacePaths: [project], toolCall: { name: 'write_file', args: { Path: path.join(project, 'Binaries', 'a.txt'), Content: '' } } };
  const result = node(guard.slice(1), { cwd: antigravity, input: JSON.stringify(input), env: { ...process.env, CLAUDE_PLUGIN_DATA: project } });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).decision, 'deny');
});

test('convertText renames commands, agents and skill paths, and fails when an override stops matching', () => {
  const skills = ['plan', 'refactor', 'refactor-clean', 'test', 'build', 'unreal-mcp'];
  const text = 'Run /ecu:refactor-clean, use the `ecu:ue-planner` agent, read `${CLAUDE_PLUGIN_ROOT}/skills/unreal-mcp/SKILL.md`, then the `build` and `test` skills and the plan skill. Claude Code saves to .claude/plans/.';
  const codexText = convertText(text, { harness: 'codex', file: 'x.md', skills });
  assert.equal(codexText, 'Run $ecu:refactor-clean, use the `ue_planner` agent, read `<ecu>/.codex-build/skills/unreal-mcp/SKILL.md`, then the `ecu:build` and `ecu:test` skills and the `ecu:plan` skill. Codex saves to .agents/plans/.');
  const antigravityText = convertText(text, { harness: 'antigravity', file: 'x.md', skills });
  assert.match(antigravityText, /^Run \/ecu-refactor-clean, use the `ue-planner` agent, read `<ecu>\/skills\/ecu-unreal-mcp\/SKILL\.md`, then the `ecu-build` and `ecu-test` skills and the `ecu-plan` skill\. Antigravity saves/);
  assert.match(convertText('Use `mcp__unreal-mcp__list_toolsets`.', { harness: 'antigravity', file: 'x.md', skills }), /the Unreal MCP `list_toolsets` tool/);
  assert.throws(() => convertText('nothing here', { harness: 'codex', file: 'skills/doctor/SKILL.md', skills }), /no longer matches/);
});

test('Codex agent installs are relocatable and protect changed files', (t) => {
  const project = makeTempDir();
  const home = makeTempDir('home-');
  t.after(() => { removeDir(project); removeDir(home); });
  const script = path.join(codex, 'scripts', 'install-codex-agents.mjs');
  const dry = JSON.parse(node([script, '--project', project, '--dry-run']).stdout);
  assert.deepEqual(dry.files, ['ue_build_resolver.toml', 'ue_cpp_reviewer.toml', 'ue_planner.toml', 'ue_test_writer.toml']);
  assert.equal(node([script, '--project', project]).status, 0);
  const planner = path.join(project, '.codex', 'agents', 'ue_planner.toml');
  const text = fs.readFileSync(planner, 'utf8');
  assert.ok(text.includes('<ecu>/.codex-build/skills/unreal-standards/SKILL.md'));
  assert.ok(!text.includes(codex));
  assert.match(text, /session.start/i);
  const relocated = path.join(out, 'relocated ECU');
  fs.cpSync(codex, relocated, { recursive: true });
  const again = node([path.join(relocated, 'scripts', 'install-codex-agents.mjs'), '--project', project]);
  assert.equal(again.status, 0, again.stderr);
  assert.deepEqual(JSON.parse(again.stdout).written, []);
  assert.equal(fs.readFileSync(planner, 'utf8'), text);
  const start = node([path.join(relocated, 'hooks/scripts/session-start.mjs'), '--harness', 'codex'], {
    input: JSON.stringify({ cwd: project }), env: { ...process.env, CLAUDE_PLUGIN_DATA: home },
  });
  assert.ok(JSON.parse(start.stdout).hookSpecificOutput.additionalContext.includes(relocated));
  for (const file of dry.files) {
    const agent = fs.readFileSync(path.join(project, '.codex', 'agents', file), 'utf8');
    assert.ok(!agent.includes(codex) && !agent.includes(relocated), file);
    for (const [, rel] of agent.matchAll(/<ecu>\/([\w./-]+[\w])/g)) {
      assert.ok(fs.existsSync(path.join(relocated, rel)), file + ' -> ' + rel);
    }
  }
  fs.writeFileSync(planner, 'name = "mine"\n');
  const refused = node([script, '--project', project]);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /--force/);
  assert.equal(node([script, '--project', project, '--force']).status, 0);
  const user = node([script, '--user'], { env: { ...process.env, HOME: home, USERPROFILE: home } });
  assert.equal(user.status, 0, user.stderr);
  assert.equal(fs.readFileSync(path.join(home, '.codex', 'agents', 'ue_planner.toml'), 'utf8'), text);
});

test('install-antigravity replaces an earlier ECU install but never another folder', (t) => {
  const mine = makeTempDir();
  t.after(() => removeDir(mine));
  fs.writeFileSync(path.join(mine, 'keep.txt'), 'mine');
  const refused = node([path.join(ROOT, 'scripts/install-antigravity.mjs'), '--out', mine]);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /isn't an ECU install/);
  assert.equal(fs.readFileSync(path.join(mine, 'keep.txt'), 'utf8'), 'mine');
  fs.writeFileSync(path.join(antigravity, 'stale.txt'), 'old');
  assert.equal(node([path.join(ROOT, 'scripts/install-antigravity.mjs'), '--out', antigravity]).status, 0);
  assert.ok(!fs.existsSync(path.join(antigravity, 'stale.txt')));
  const dry = JSON.parse(node([path.join(ROOT, 'scripts/install-antigravity.mjs'), '--dry-run'], { env: { ...process.env, HOME: mine, USERPROFILE: mine } }).stdout);
  assert.equal(dry.dir, path.join(mine, '.gemini', 'config', 'plugins', 'ecu'));
  assert.ok(!fs.existsSync(dry.dir));
});

test('Claude resolves the neutral root in a checkout and receives native variables in distributions', (t) => {
  const project = makeTempDir();
  t.after(() => removeDir(project));
  makeUnrealProject(project);
  const start = node([path.join(ROOT, 'hooks/scripts/session-start.mjs')], {
    input: JSON.stringify({ cwd: project }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: project, CLAUDE_PLUGIN_DATA: project, ECU_IN_EDITOR: '1' },
  });
  const context = JSON.parse(start.stdout).hookSpecificOutput.additionalContext;
  assert.ok(context.includes('${ECU_ROOT}') && context.includes(ROOT));
  for (const dir of ['skills', 'agents']) {
    for (const source of textFiles(path.join(ROOT, dir))) {
      const rel = path.relative(ROOT, source);
      const shared = fs.readFileSync(source, 'utf8');
      const installed = fs.readFileSync(path.join(codex, rel), 'utf8');
      // Only the plugin root and the explicit client selector may differ.
      const unscoped = (text) => text.replaceAll('/scripts/ue-env.mjs" --harness claude', '/scripts/ue-env.mjs"');
      assert.equal(unscoped(installed), unscoped(shared).replaceAll('${ECU_ROOT}', '${CLAUDE_PLUGIN_ROOT}'), rel);
      assert.doesNotMatch(installed, /\$\{ECU_ROOT\}/);
    }
  }
});

test('Claude distribution remains a valid source for rules and converted clients', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  makeUnrealProject(root);
  const rules = node([path.join(codex, 'scripts/install-rules.mjs'), '--project', root]);
  assert.equal(rules.status, 0, rules.stderr);
  for (const file of textFiles(path.join(root, '.claude', 'rules'))) {
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /\$\{(?:ECU_ROOT|CLAUDE_PLUGIN_ROOT)\}/, file);
  }
  const targets = ['antigravity', 'zed'];
  assert.deepEqual(snapshot(codex, targets).files, snapshot(ROOT, targets).files);
});
