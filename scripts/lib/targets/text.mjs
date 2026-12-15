/**
 * Turns ECU's shared text (skills, agents, references) into text for Codex or Antigravity:
 * plugin paths become `<ecu>`, `/ecu:x` commands and `ecu:x` agents get each tool's names, skill
 * folders get the `ecu-` prefix, and Claude-only wording is replaced (see overrides.mjs).
 */
import { overridesFor } from './overrides.mjs';

export const TOOL_NAMES = Object.freeze({ codex: 'Codex', antigravity: 'Antigravity', portable: 'your client' });
const SHARED_ROOT = '${ECU_ROOT}';
const CLAUDE_ROOT = '${CLAUDE_PLUGIN_ROOT}';

// A published archive already contains Claude's flag. Replace it when rendering another client.
function scopeProjectCommands(text, harness) {
  return text.replace(
    /(node "(?:\$\{CLAUDE_PLUGIN_ROOT\}|<ecu>)\/scripts\/ue-env\.mjs")(?: --harness claude\b)?/g,
    '$1 --harness ' + harness,
  );
}

// The archive contains a runnable Claude plugin and is also input to the other adapters.
export function claudeText(text) {
  return scopeProjectCommands(text.replaceAll(SHARED_ROOT, CLAUDE_ROOT), 'claude');
}

export function withPluginRoot(text) {
  return text.replaceAll(SHARED_ROOT, '<ecu>').replaceAll(CLAUDE_ROOT, '<ecu>');
}

/** Plain words YAML 1.1 reads as booleans or null, so they must be quoted. */
const YAML_KEYWORDS = /^(?:y|n|yes|no|on|off|true|false|null|~)$/i;

/** { data: { key: value }, body } for a markdown file with simple `key: value` frontmatter. */
export function parseFrontmatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!match) return { data: {}, body: text };
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const pair = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (!pair) continue;
    const raw = pair[2].trim();
    data[pair[1]] = /^".*"$/.test(raw) ? JSON.parse(raw) : raw === 'true' ? true : raw === 'false' ? false : raw;
  }
  return { data, body: text.slice(match[0].length) };
}

function yamlValue(value) {
  if (typeof value === 'boolean') return String(value);
  const text = String(value);
  const plain = /^[\w.][\w .,()/-]*$/.test(text) && !/:\s/.test(text) && !YAML_KEYWORDS.test(text);
  return plain ? text : JSON.stringify(text);
}

/** Markdown with `data` as frontmatter, in key order. */
export function withFrontmatter(data, body) {
  const lines = Object.entries(data)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}: ${yamlValue(v)}`);
  return `---\n${lines.join('\n')}\n---\n\n${body.replace(/^\n+/, '')}`;
}

/**
 * The folder and skill name for ECU skill `name`. Codex namespaces plugin skills itself (`ecu:plan`),
 * so the name stays as it is there; Antigravity gets an `ecu-` prefix, to avoid clashing with
 * built-in commands such as /plan.
 */
export function skillDirFor(harness, name) {
  return harness === 'codex' ? name : `ecu-${name}`;
}

/** Where ECU skill `name` lives, relative to the ECU folder, in each tool's build. */
export const CODEX_DIR = '.codex-build';
export function skillPathFor(harness, name) {
  const prefix = harness === 'codex' ? CODEX_DIR + '/' : '';
  return prefix + 'skills/' + skillDirFor(harness, name);
}

/** How the text refers to ECU skill `name`: `ecu:plan` in Codex, `ecu-plan` in Antigravity. */
export function skillRefFor(harness, name) {
  return harness === 'codex' ? `ecu:${name}` : skillDirFor(harness, name);
}

/** How a user runs ECU skill `name`: `$ecu:plan` in Codex, `/ecu-plan` in Antigravity. */
export function commandFor(harness, name) {
  if (harness === 'portable') return skillRefFor(harness, name);
  return `${harness === 'codex' ? '$' : '/'}${skillRefFor(harness, name)}`;
}

/** The harness's name for ECU agent `name` (ue-planner): Codex agent names use underscores. */
export function agentFor(harness, name) {
  return harness === 'codex' ? name.replaceAll('-', '_') : name;
}

function applyOverrides(text, harness, file) {
  let result = text;
  for (const [from, to] of overridesFor(file, harness)) {
    if (!result.includes(from)) throw new Error(`Override for ${file} no longer matches: ${from.slice(0, 80)}`);
    result = result.replaceAll(from, to);
  }
  return result;
}

/**
 * Converts one file's text. `file` is its path relative to the ECU root (for overrides), and
 * `skills` is the list of ECU skill folder names.
 */
export function convertText(text, { harness, file, skills }) {
  const tool = TOOL_NAMES[harness];
  const names = [...skills].sort((a, b) => b.length - a.length).join('|');
  const converted = scopeProjectCommands(withPluginRoot(applyOverrides(text, harness, file)), harness)
    .replaceAll('<ecu>/agents/', harness === 'codex' ? `<ecu>/${CODEX_DIR}/agents/` : '<ecu>/agents/')
    .replace(/`\$ARGUMENTS`/g, 'the text given after the skill name')
    .replace(/"\$ARGUMENTS"/g, '"<folder>"')
    .replace(new RegExp(`skills/(${names})/`, 'g'), (_, name) => `${skillPathFor(harness, name)}/`)
    .replace(new RegExp(`/ecu:(${names})\\b`, 'g'), (_, name) => commandFor(harness, name))
    .replace(/\becu:(ue-[a-z-]+)/g, (_, name) => agentFor(harness, name))
    .replace(new RegExp(`((?:\`(?:${names})\`(?:, | and | or ))*\`(?:${names})\`) skills?\\b`, 'g'), (match) =>
      match.replace(new RegExp(`\`(${names})\``, 'g'), (_, name) => `\`${skillRefFor(harness, name)}\``),
    )
    .replace(
      new RegExp(`\\bthe (${names}) skill\\b`, 'g'),
      (_, name) => `the \`${skillRefFor(harness, name)}\` skill`,
    )
    .replace(/\.claude\/plans\//g, '.agents/plans/')
    .replace(/\bClaude Code\b/g, tool)
    .replace(/\bClaude\b/g, tool)
    .replace(/`mcp__unreal-mcp__(\w+)`/g, (match, name) =>
      harness === 'antigravity' ? `the Unreal MCP \`${name}\` tool` : match,
    )
    .replace(/`mcp__unreal-mcp__(?:\.\.\.)?`/g, (match) => (harness === 'antigravity' ? 'Unreal MCP' : match));
  return harness === 'portable' ? converted.replaceAll('<ecu>/skills/', '<skills>/') : converted;
}
