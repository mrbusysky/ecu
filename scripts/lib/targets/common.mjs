/**
 * What the Codex and Antigravity builds share: the runtime files copied as they are, the skills and
 * agents converted from the Claude Code source, and the notes added for each tool.
 */
import fs from 'node:fs';
import path from 'node:path';
import { convertText, parseFrontmatter, withFrontmatter, commandFor, agentFor, skillDirFor, skillPathFor, CODEX_DIR, TOOL_NAMES } from './text.mjs';

/** Skills that only make sense in Claude Code. */
const CLAUDE_ONLY_SKILLS = new Set(['install-rules']);
/** Runtime folders copied into every build, minus build-only and Claude-only files. */
const RUNTIME_DIRS = ['scripts', 'hooks/scripts', 'templates'];
const EXCLUDED = new Set(['scripts/build-targets.mjs', 'scripts/install-rules.mjs', 'scripts/install-antigravity.mjs', 'scripts/install-codex-agents.mjs']);
const EXCLUDED_DIRS = new Set(['scripts/lib/targets']);

function listFiles(root, rel) {
  const dir = path.join(root, rel);
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const child = path.posix.join(rel, entry.name);
    if (entry.isDirectory() && !EXCLUDED_DIRS.has(child)) out.push(...listFiles(root, child));
    if (entry.isFile() && !EXCLUDED.has(child)) out.push(child);
  }
  return out;
}

export function readJson(root, rel) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
}

/** [{ path, from }] for files copied unchanged. */
export function runtimeFiles(root) {
  return [
    ...RUNTIME_DIRS.flatMap((dir) => listFiles(root, dir)).map((rel) => ({ path: rel, from: rel })),
    { path: 'LICENSE', from: 'LICENSE' },
    { path: 'assets/icon.png', from: '.claude-plugin/icon.png' },
  ];
}

/** The ECU skill folder names in the source, Claude-only ones included. */
export function sourceSkills(root) {
  return fs.readdirSync(path.join(root, 'skills'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
}

/** The agent names in the source (ue-planner...). */
export function sourceAgents(root) {
  return fs.readdirSync(path.join(root, 'agents')).filter((n) => n.endsWith('.md')).map((n) => n.slice(0, -3)).sort();
}

const portableNote = [
  'Resolve `<skills>` to the parent of this skill directory and `<ecu>` to `<skills>/ecu-unreal-standards`.',
  'Use absolute paths and run helpers from the Unreal project. Read sibling skills by their SKILL.md path.',
  'For any ECU agent role, read `<ecu>/agents/<role>.md` and perform a separate pass yourself.',
  'No ECU hooks are installed. Check for `.agents/plans/ecu-handoff.md` when resuming.',
  'Never close the editor from Unreal Assistant. If the host is uncertain, treat it as in-editor.',
].join(' ');

function pathNote(harness, agents) {
  const tool = TOOL_NAMES[harness];
  const agentLine = harness === 'codex'
    ? `- ECU's agents (${agents.map((a) => `\`${agentFor(harness, a)}\``).join(', ')}) are Codex custom agents, added to a project by ${commandFor(harness, 'install-agents')}. If one isn't installed, start a subagent with \`<ecu>/${CODEX_DIR}/agents/<agent>.md\` as its instructions. If subagents aren't available, follow that file yourself, in a separate pass.`
    : `- ECU's agents (${agents.map((a) => `\`${a}\``).join(', ')}) are subagents bundled with the ECU plugin.`;
  return [
    '',
    '---',
    '',
    `**Using ECU in ${tool}:**`,
    '',
    harness === 'codex'
      ? '- `<ecu>` is the ECU plugin folder. The ECU session-start message gives its path. Without that message, it is three folders above this SKILL.md: the folder that holds `.codex-plugin/`, `scripts/` and `hooks/`.'
      : '- `<ecu>` is the ECU plugin folder. The ECU session-start message gives its path. Without that message, it is two folders above this SKILL.md: the folder that holds `skills/`, `scripts/` and `agents/`.',
    agentLine,
    '- When you start an ECU agent, put the ECU plugin folder\'s path in its task.',
    '',
  ].join('\n');
}

function usageLine(harness, name, hint) {
  return hint ? `\nUsage: \`${commandFor(harness, name)} ${hint}\`\n` : '';
}

/** Converted SKILL.md text for one skill, plus whether the model may start it on its own. */
export function convertSkill(root, name, harness, ctx) {
  const rel = `skills/${name}/SKILL.md`;
  const { data, body } = parseFrontmatter(fs.readFileSync(path.join(root, rel), 'utf8'));
  let converted = convertText(body, { harness, file: rel, skills: ctx.skills });
  converted = converted.replace(/^(# .+\n)/m, (h1) => `${h1}${usageLine(harness, name, data['argument-hint'])}`);
  const frontmatter = { name: skillDirFor(harness, name), description: data.description };
  if (harness === 'portable') {
    const manual = data['disable-model-invocation'] === true;
    const guard = manual ? 'Only run on an explicit request from the user. ' : '';
    if (manual) {
      frontmatter['disable-model-invocation'] = true;
      frontmatter.description = guard + frontmatter.description;
    }
    return { text: withFrontmatter(frontmatter, guard + portableNote + '\n\n' + converted.trim() + '\n'), implicit: !manual };
  }
  if (harness === 'antigravity' && data['disable-model-invocation'] === true) frontmatter['disable-model-invocation'] = true;
  return {
    text: withFrontmatter(frontmatter, `${converted.trimEnd()}\n${pathNote(harness, ctx.agents)}`),
    implicit: data['disable-model-invocation'] !== true,
  };
}

/** [{ path, content }] for every skill folder: SKILL.md plus converted reference files. */
export function skillFiles(root, harness, ctx, extraFiles = () => []) {
  const out = [];
  for (const name of ctx.skills.filter((n) => !CLAUDE_ONLY_SKILLS.has(n))) {
    const skill = convertSkill(root, name, harness, ctx);
    const dir = skillPathFor(harness, name);
    out.push({ path: `${dir}/SKILL.md`, content: skill.text });
    const refs = path.join(root, 'skills', name, 'references');
    if (fs.existsSync(refs)) {
      for (const file of fs.readdirSync(refs).filter((n) => n.endsWith('.md'))) {
        const rel = `skills/${name}/references/${file}`;
        out.push({ path: `${dir}/references/${file}`, content: convertText(fs.readFileSync(path.join(root, rel), 'utf8'), { harness, file: rel, skills: ctx.skills }) });
      }
    }
    out.push(...extraFiles(name, skill));
  }
  return out;
}

/** { data, body } of a source agent, with the body converted. */
export function convertAgent(root, name, harness, ctx, { pathNote: withNote = true } = {}) {
  const rel = `agents/${name}.md`;
  const { data, body } = parseFrontmatter(fs.readFileSync(path.join(root, rel), 'utf8'));
  const note = '`<ecu>` below is the ECU plugin folder. Its path is in your task; if it isn\'t, ask for it rather than guessing.';
  const converted = convertText(body, { harness, file: rel, skills: ctx.skills }).replace(/^\n+/, '');
  return { data, body: withNote ? `${note}\n\n${converted}` : converted };
}

export { withFrontmatter, commandFor, agentFor, skillDirFor, CODEX_DIR };
