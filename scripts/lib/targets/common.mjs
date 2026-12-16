/** Shared runtime files and converters for plugin and portable builds. */
import fs from 'node:fs';
import path from 'node:path';
import {
  convertText,
  parseFrontmatter,
  withFrontmatter,
  commandFor,
  agentFor,
  skillDirFor,
  skillPathFor,
  CODEX_DIR,
  TOOL_NAMES,
} from './text.mjs';

/** Skills that only make sense in Claude Code. */
const CLAUDE_ONLY_SKILLS = new Set(['install-rules']);
/** Runtime folders copied into every build, minus build-only and Claude-only files. */
const RUNTIME_DIRS = ['scripts', 'hooks/scripts', 'templates'];
const EXCLUDED = new Set([
  'scripts/build-targets.mjs',
  'scripts/install-rules.mjs',
  'scripts/install-antigravity.mjs',
  'scripts/install-codex-agents.mjs',
]);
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
  return fs
    .readdirSync(path.join(root, 'skills'), { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
}

/** The agent names in the source (ue-planner...). */
export function sourceAgents(root) {
  return fs
    .readdirSync(path.join(root, 'agents'))
    .filter((n) => n.endsWith('.md'))
    .map((n) => n.slice(0, -3))
    .sort();
}

const portableNote = [
  '`<skills>` is this skill folder’s parent. `<ecu>` is `<skills>/' +
    skillDirFor('portable', 'unreal-standards') +
    '`.',
  'Run helpers by absolute path from the project. Follow `<ecu>/agents/<role>.md` in a separate pass.',
  'Check `.agents/plans/ecu-handoff.md` on resume. Verify edits manually even when hooks are enabled.',
  'Never close the editor from Unreal Assistant or if the host is unclear.',
].join(' ');

function pathNote(harness, agents) {
  const tool = TOOL_NAMES[harness];
  if (harness === 'codex') {
    const lines = [
      '',
      '---',
      '',
      `**Using ECU in ${tool}:**`,
      '',
      '- Use the session-start plugin root for `<ecu>`, or resolve `../../..` from the directory containing this SKILL.md.',
    ];
    if (agents.length) {
      const guides = agents.map((role) => `\`<ecu>/${CODEX_DIR}/agents/${role}.md\``).join(', ');
      lines.push(
        `- Pass the plugin root to agents. For roles missing from ${commandFor(harness, 'install-agents')}, give a subagent the matching guide or follow it in a separate pass. Use ${guides}.`,
      );
    }
    return [...lines, ''].join('\n');
  }
  return [
    '',
    '---',
    '',
    `**Using ECU in ${tool}:**`,
    '',
    '- `<ecu>` is the ECU plugin folder. The ECU session-start message gives its path. Without that message, it is two folders above this SKILL.md: the folder that holds `skills/`, `scripts/` and `agents/`.',
    `- ECU's agents (${agents.map((a) => `\`${a}\``).join(', ')}) are subagents bundled with the ECU plugin.`,
    "- When you start an ECU agent, put the ECU plugin folder's path in its task.",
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
  const manual = data['disable-model-invocation'] === true;
  if (manual && harness !== 'codex') frontmatter['disable-model-invocation'] = true;
  if (harness === 'portable') {
    const guard = manual ? 'Run only on explicit request. ' : '';
    frontmatter.description = guard + frontmatter.description;
    converted = guard + portableNote + '\n\n' + converted.trim() + '\n';
  } else {
    const roles = harness === 'codex' ? ctx.agents.filter((role) => body.includes('ecu:' + role)) : ctx.agents;
    converted = `${converted.trimEnd()}\n${pathNote(harness, roles)}`;
  }
  return { text: withFrontmatter(frontmatter, converted), implicit: !manual };
}

export function manualPolicy(dir) {
  return { path: `${dir}/agents/openai.yaml`, content: 'policy:\n  allow_implicit_invocation: false\n' };
}

/** [{ path, content }] for each skill, its references and any invocation policy. */
export function skillFiles(root, harness, ctx) {
  const out = [];
  for (const name of ctx.skills.filter((n) => !CLAUDE_ONLY_SKILLS.has(n))) {
    const skill = convertSkill(root, name, harness, ctx);
    const dir = skillPathFor(harness, name);
    out.push({ path: `${dir}/SKILL.md`, content: skill.text });
    const refs = path.join(root, 'skills', name, 'references');
    if (fs.existsSync(refs)) {
      for (const file of fs.readdirSync(refs).filter((n) => n.endsWith('.md'))) {
        const rel = `skills/${name}/references/${file}`;
        out.push({
          path: `${dir}/references/${file}`,
          content: convertText(fs.readFileSync(path.join(root, rel), 'utf8'), {
            harness,
            file: rel,
            skills: ctx.skills,
          }),
        });
      }
    }
    // Codex can discover portable skills through a shared skills directory.
    if (!skill.implicit && (harness === 'codex' || harness === 'portable')) out.push(manualPolicy(dir));
  }
  return out;
}

/** { data, body } of a source agent, with the body converted. */
export function convertAgent(root, name, harness, ctx, { pathNote: withNote = true } = {}) {
  const rel = `agents/${name}.md`;
  const { data, body } = parseFrontmatter(fs.readFileSync(path.join(root, rel), 'utf8'));
  const note =
    'Replace `<ecu>` with the active ECU plugin folder from the parent task or session-start message. If missing or conflicting, request it from the parent before reading files.';
  const converted = convertText(body, { harness, file: rel, skills: ctx.skills }).replace(/^\n+/, '');
  return { data, body: withNote ? `${note}\n\n${converted}` : converted };
}

export { withFrontmatter, commandFor, agentFor, skillDirFor, CODEX_DIR };
