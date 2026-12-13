import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
const PLUGIN = readJson('.claude-plugin/plugin.json');

function markdownFiles(dir) {
  const full = path.join(ROOT, dir);
  return fs.readdirSync(full, { recursive: true })
    .filter((name) => name.endsWith('.md'))
    .map((name) => path.join(dir, name));
}

function frontmatter(rel) {
  const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!match) return null;
  return Object.fromEntries(
    match[1].split(/\r?\n/).filter((line) => line.includes(':')).map((line) => {
      const at = line.indexOf(':');
      return [line.slice(0, at).trim(), line.slice(at + 1).trim()];
    }),
  );
}

const skills = fs.readdirSync(path.join(ROOT, 'skills'));
const agents = fs.readdirSync(path.join(ROOT, 'agents')).map((file) => file.replace(/\.md$/, ''));
const contentFiles = [...markdownFiles('skills'), ...markdownFiles('agents'), 'README.md'];

test('the plugin name is kebab-case and matches the marketplace entry', () => {
  assert.match(PLUGIN.name, /^[a-z][a-z0-9-]*$/);
  const market = readJson('.claude-plugin/marketplace.json');
  assert.equal(market.plugins[0].name, PLUGIN.name);
  assert.equal(readJson('package.json').version, PLUGIN.version);
});

test('every skill has a SKILL.md with a description', () => {
  for (const skill of skills) {
    const meta = frontmatter(`skills/${skill}/SKILL.md`);
    assert.ok(meta?.description, `skills/${skill} needs a description`);
    assert.ok(meta.description.length <= 1024, `skills/${skill} description is too long`);
  }
});

test('every agent has a name matching its file, a description and a tool list', () => {
  for (const agent of agents) {
    const meta = frontmatter(`agents/${agent}.md`);
    assert.equal(meta?.name, agent);
    assert.ok(meta.description, `${agent} needs a description`);
    assert.ok(meta.tools, `${agent} needs an explicit tool list`);
    assert.doesNotMatch(meta.tools, /mcp__/, `${agent} must not call the Unreal MCP`);
  }
});

test('every plugin path mentioned in skills, agents and the README exists', () => {
  const pattern = /\$\{ECU_ROOT\}\/([\w./-]+)/g;
  for (const rel of contentFiles) {
    const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    if (rel !== 'README.md') assert.doesNotMatch(text, /CLAUDE_PLUGIN_ROOT/, rel);
    for (const [, target] of text.matchAll(pattern)) {
      const clean = target.replace(/[.`)]+$/, '');
      assert.ok(fs.existsSync(path.join(ROOT, clean)), `${rel} points at missing ${clean}`);
    }
  }
});

test('every plugin-scoped name refers to a real agent or skill', () => {
  // `ecu:allow-debug` is a code comment marker for the debug check, not a skill or agent.
  // `ecu:install-agents` is a skill that only the Codex build has (scripts/lib/targets/codex.mjs).
  const known = new Set([...agents, ...skills, 'allow-debug', 'install-agents']);
  const pattern = new RegExp(`\\b${PLUGIN.name}:([a-z0-9-]+)`, 'g');
  for (const rel of contentFiles) {
    const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const [, name] of text.matchAll(pattern)) {
      assert.ok(known.has(name), `${rel} mentions unknown ${PLUGIN.name}:${name}`);
    }
  }
});

test('every hook command points at a script that exists', () => {
  const { hooks } = readJson('hooks/hooks.json');
  for (const groups of Object.values(hooks)) {
    for (const group of groups) {
      for (const hook of group.hooks) {
        assert.equal(hook.command, 'node');
        for (const arg of hook.args) {
          const rel = arg.replace('${CLAUDE_PLUGIN_ROOT}/', '');
          assert.ok(fs.existsSync(path.join(ROOT, rel)), `missing hook script ${rel}`);
        }
      }
    }
  }
});

test('templates and scripts stay within the size limits', () => {
  const sources = ['scripts', 'hooks/scripts', 'templates'].flatMap((dir) =>
    fs.readdirSync(path.join(ROOT, dir), { recursive: true }).map((name) => path.join(dir, name)),
  );
  for (const rel of sources) {
    const full = path.join(ROOT, rel);
    if (fs.statSync(full).isDirectory()) continue;
    const lines = fs.readFileSync(full, 'utf8').split('\n').length;
    assert.ok(lines < 800, `${rel} has ${lines} lines`);
  }
});
