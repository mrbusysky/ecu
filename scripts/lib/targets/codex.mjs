/**
 * The Codex files, written into the ECU folder itself, so Codex installs ECU straight from it:
 * `.codex-plugin/plugin.json` (the manifest), `.agents/plugins/marketplace.json` (a local
 * marketplace whose plugin is this folder), `hooks/codex-hooks.json`, and `.codex-build/` with the
 * converted skills and ECU's agents as Codex custom-agent files. Scripts are shared with Claude Code.
 */
import {
  sourceSkills,
  sourceAgents,
  skillFiles,
  convertAgent,
  readJson,
  commandFor,
  agentFor,
  withFrontmatter,
  CODEX_DIR,
} from './common.mjs';

const HARNESS = 'codex';
const EDIT_TOOLS = 'apply_patch|Edit|Write';

function hook(script, timeout = 10) {
  return { type: 'command', command: `node "\${PLUGIN_ROOT}/hooks/scripts/${script}" --harness codex`, timeout };
}

export function codexHooks() {
  return {
    hooks: {
      SessionStart: [{ matcher: 'startup|resume|clear|compact', hooks: [hook('session-start.mjs')] }],
      PreToolUse: [
        { matcher: EDIT_TOOLS, hooks: [hook('guard-paths.mjs')] },
        { matcher: 'mcp__unreal-mcp__.*', hooks: [hook('mcp-health.mjs')] },
      ],
      PostToolUse: [{ matcher: EDIT_TOOLS, hooks: [hook('format-cpp.mjs', 30)] }],
      Stop: [{ hooks: [hook('check-debug.mjs', 30)] }],
    },
  };
}

function manifest(source) {
  const description = source.description.replace(/\bwith Claude\b/, 'in Codex');
  return {
    name: 'ecu',
    version: source.version,
    description,
    author: source.author,
    license: source.license,
    keywords: source.keywords,
    skills: `./${CODEX_DIR}/skills/`,
    hooks: './hooks/codex-hooks.json',
    interface: {
      displayName: 'ECU',
      shortDescription: 'Unreal Engine 5.9 C++ and editor plugins: plan, scaffold, build, test, review.',
      longDescription: description,
      developerName: source.author?.name ?? 'mrbusysky',
      category: 'Coding',
      capabilities: ['Interactive', 'Read', 'Write'],
      brandColor: '#2F6FEB',
      composerIcon: './.claude-plugin/icon.png',
      logo: './.claude-plugin/icon.png',
      defaultPrompt: [
        `Use ${commandFor(HARNESS, 'doctor')} to check this Unreal project is ready.`,
        `Use ${commandFor(HARNESS, 'plan')} to plan a new editor tool.`,
        `Use ${commandFor(HARNESS, 'review')} to review my Unreal C++ changes.`,
      ],
    },
  };
}

function marketplace(version) {
  return {
    name: 'ecu-local',
    interface: { displayName: 'ECU (local)' },
    plugins: [
      {
        name: 'ecu',
        version,
        source: { source: 'local', path: './' },
        policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' },
        category: 'Coding',
      },
    ],
  };
}

function tomlLiteral(text) {
  if (text.includes("'''")) throw new Error("Agent text can't contain ''' for a TOML literal string.");
  return `'''\n${text.trimEnd()}\n'''`;
}

function agentToml(root, name, ctx) {
  const { data, body } = convertAgent(root, name, HARNESS, ctx);
  const noShell = !/\bBash\b/.test(String(data.tools ?? ''));
  return [
    `name = ${JSON.stringify(agentFor(HARNESS, name))}`,
    `description = ${JSON.stringify(data.description)}`,
    `developer_instructions = ${tomlLiteral(body)}`,
    ...(noShell ? ['', '[features]', 'shell_tool = false'] : []),
    '',
  ].join('\n');
}

function installAgentsSkill(ctx) {
  const list = ctx.agents.map((a) => `\`${agentFor(HARNESS, a)}\``).join(', ');
  const body = [
    '# Install ECU agents',
    '',
    'Use the session-start plugin root for `<ecu>`, or resolve `../../..` from the directory containing this SKILL.md.',
    '',
    `Codex plugins can't include custom agents, so this adds ECU's agents (${list}) to a project.`,
    '',
    '1. Dry run: `node "<ecu>/scripts/install-codex-agents.mjs" --project "<projectDir>" --dry-run`. Show the user the files it would write.',
    '2. Ask whether to add them to this project (`.codex/agents/`, can be committed for the team) or for the user only (`--user`, in `~/.codex/agents/`).',
    '3. Run it without `--dry-run`. It refuses to overwrite changed agent files; re-run with `--force` only if the user agrees.',
    '4. Tell the user to start a new Codex session so the agents load.',
    '',
    'Pass the active ECU folder from session start or this skill to each agent. Moving ECU needs no rewrite. Refresh agents after instruction changes or to migrate older copies with fixed paths.',
  ].join('\n');
  const description =
    "Add ECU's Unreal agents (planner, C++ reviewer, build fixer, test writer) to this project or the user's Codex agents. Use once per project, or after updating ECU.";
  return withFrontmatter({ name: 'install-agents', description }, body);
}

const NO_IMPLICIT = 'policy:\n  allow_implicit_invocation: false\n';

/** The paths this build owns in the ECU folder; build-targets replaces exactly these. */
export const CODEX_OWNED = Object.freeze([
  '.codex-plugin/plugin.json',
  '.agents/plugins/marketplace.json',
  'hooks/codex-hooks.json',
  CODEX_DIR,
]);

/** [{ path, content }] relative to the ECU folder. */
export function codexMetadata(root) {
  const source = readJson(root, '.claude-plugin/plugin.json');
  const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
  return [
    { path: '.codex-plugin/plugin.json', content: json(manifest(source)) },
    { path: '.agents/plugins/marketplace.json', content: json(marketplace(source.version)) },
    { path: 'hooks/codex-hooks.json', content: json(codexHooks()) },
  ];
}

export function codexBuild(root) {
  const ctx = { skills: sourceSkills(root), agents: sourceAgents(root) };
  return [
    ...skillFiles(root, HARNESS, ctx, (name, skill) =>
      skill.implicit ? [] : [{ path: `${CODEX_DIR}/skills/${name}/agents/openai.yaml`, content: NO_IMPLICIT }],
    ),
    { path: `${CODEX_DIR}/skills/install-agents/SKILL.md`, content: installAgentsSkill(ctx) },
    { path: `${CODEX_DIR}/skills/install-agents/agents/openai.yaml`, content: NO_IMPLICIT },
    ...ctx.agents.map((name) => ({
      path: `${CODEX_DIR}/agents/${name}.md`,
      content: `${convertAgent(root, name, HARNESS, ctx).body.trimEnd()}\n`,
    })),
    ...ctx.agents.map((name) => ({
      path: `${CODEX_DIR}/codex-agents/${agentFor(HARNESS, name)}.toml`,
      content: agentToml(root, name, ctx),
    })),
  ];
}

export function codexFiles(root) {
  return [...codexMetadata(root), ...codexBuild(root)];
}
