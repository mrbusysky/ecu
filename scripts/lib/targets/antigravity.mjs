/**
 * The Antigravity build: one plugin folder with `plugin.json`, `skills/`, `agents/`, `rules/` and
 * `hooks.json` at its root. Antigravity runs hook commands from the plugin folder, so hook paths
 * are relative.
 */
import {
  runtimeFiles,
  sourceSkills,
  sourceAgents,
  skillFiles,
  convertAgent,
  readJson,
  commandFor,
  withFrontmatter,
} from './common.mjs';
import { convertText, parseFrontmatter } from './text.mjs';
import { antigravityReadme } from './readmes.mjs';
import fs from 'node:fs';
import path from 'node:path';

const HARNESS = 'antigravity';
const EDIT_TOOLS = 'write_file|edit_file';
const RULE_GLOBS =
  '**/*.h, **/*.hpp, **/*.cpp, **/*.inl, **/*.cs, **/*.uplugin, **/*.uproject, **/Content/Python/**/*.py';

function hook(script, timeout = 10) {
  return { type: 'command', command: `node ./hooks/scripts/${script} --harness antigravity`, timeout };
}

export function antigravityHooks() {
  return {
    ecu: {
      enabled: true,
      SessionStart: [hook('session-start.mjs')],
      PreToolUse: [
        { matcher: EDIT_TOOLS, hooks: [hook('guard-paths.mjs')] },
        { matcher: 'call_mcp_tool', hooks: [hook('mcp-health.mjs')] },
      ],
      PostToolUse: [{ matcher: EDIT_TOOLS, hooks: [hook('format-cpp.mjs', 30)] }],
      Stop: [hook('check-debug.mjs', 30)],
    },
  };
}

/** The manifest, with only the fields Antigravity's schema allows. */
function manifest(source) {
  return {
    name: 'ecu',
    displayName: 'ECU',
    description:
      "Unreal Engine 5.9 C++ and editor plugins: plan, scaffold, build, test and review, following Epic's coding standard, with the editor's Unreal MCP.",
    version: source.version,
    logo: 'assets/icon.png',
    author: { name: source.author?.name ?? 'mrbusysky' },
    license: source.license,
    keywords: source.keywords,
    suggestedPrompts: [
      `${commandFor(HARNESS, 'doctor')} check this Unreal project is ready`,
      `${commandFor(HARNESS, 'plan')} a new editor tool`,
      `${commandFor(HARNESS, 'review')} my Unreal C++ changes`,
    ],
  };
}

/** agy reads the manifest in the provider folder but discovers hooks and assets at the root. */
export function antigravityMetadata(root) {
  const source = readJson(root, '.claude-plugin/plugin.json');
  const json = (value) => JSON.stringify(value, null, 2) + '\n';
  const hooks = json(antigravityHooks());
  return [
    { path: '.antigravity-plugin/plugin.json', content: json(manifest(source)) },
    { path: '.antigravity-plugin/hooks.json', content: hooks },
    { path: 'hooks.json', content: hooks },
    { path: 'assets/icon.png', content: fs.readFileSync(path.join(root, '.claude-plugin/icon.png')) },
  ];
}

function agentFile(root, name, ctx) {
  const { data, body } = convertAgent(root, name, HARNESS, ctx);
  const noShell = !/\bBash\b/.test(String(data.tools ?? ''));
  const frontmatter = {
    name,
    description: data.description,
    mainAgent: false,
    subagent: true,
    model: 'inherit',
    ...(noShell ? { commandExecutionPolicy: 'off' } : {}),
  };
  return withFrontmatter(frontmatter, body);
}

function standardsRule(root, ctx) {
  const rel = 'skills/unreal-standards/SKILL.md';
  const { body } = parseFrontmatter(fs.readFileSync(path.join(root, rel), 'utf8'));
  const note = '`<ecu>` is the ECU plugin folder; the ECU session-start message gives its path.\n\n';
  const frontmatter = {
    trigger: 'glob',
    globs: RULE_GLOBS,
    description: 'ECU standards for Unreal source, Build.cs, descriptors and editor Python',
  };
  return withFrontmatter(
    frontmatter,
    note + convertText(body, { harness: HARNESS, file: rel, skills: ctx.skills }),
  );
}

/** [{ path, from } | { path, content }] relative to the Antigravity plugin folder. */
export function antigravityFiles(root) {
  const source = readJson(root, '.claude-plugin/plugin.json');
  const ctx = { skills: sourceSkills(root), agents: sourceAgents(root) };
  return [
    ...runtimeFiles(root),
    { path: 'plugin.json', content: `${JSON.stringify(manifest(source), null, 2)}\n` },
    { path: 'hooks.json', content: `${JSON.stringify(antigravityHooks(), null, 2)}\n` },
    ...skillFiles(root, HARNESS, ctx),
    ...ctx.agents.map((name) => ({ path: `agents/${name}.md`, content: agentFile(root, name, ctx) })),
    { path: 'rules/ecu-unreal-standards.md', content: standardsRule(root, ctx) },
    { path: 'README.md', content: antigravityReadme(source.version, ctx) },
  ];
}
