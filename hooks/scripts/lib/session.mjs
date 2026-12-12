/** Builds the context ECU adds when a session starts inside an Unreal project. */
import path from 'node:path';

const PING_TIMEOUT_MS = 1500;
const MAX_SHOWN_LENGTH = 260;
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);
const PRINTABLE = /^[\x20-\x7E]+$/;
const HIDDEN = '(unusual value, not shown)';
const MAX_URL_PATH_LENGTH = 64;
const PLUGINS_STEP = 'In the editor, enable the Unreal MCP and All Toolsets plugins';
const SETUP_HINTS = Object.freeze({
  claude: `${PLUGINS_STEP}, then run the console command \`ModelContextProtocol.GenerateClientConfig ClaudeCode\` and restart Claude Code in the project folder.`,
  codex: `${PLUGINS_STEP}, then run the console command \`ModelContextProtocol.GenerateClientConfig Codex\` (it writes .codex/config.toml, and won't overwrite an existing one) and restart Codex in the project folder.`,
  antigravity: `${PLUGINS_STEP}, then add an \`unreal-mcp\` server with \`"serverUrl": "http://127.0.0.1:8000/mcp"\` to Antigravity's MCP config (Manage MCP Servers > View raw config) and start a new session.`,
});

/** How to connect the agent tool to the editor's MCP server. */
export function setupHint(harness = 'claude') {
  return SETUP_HINTS[harness] ?? SETUP_HINTS.claude;
}

/** True for http:// URLs on 127.0.0.1, localhost or ::1: the only place the editor's MCP listens. */
export function isLoopbackHttpUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' && LOOPBACK_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

/** EngineAssociation as it may be shown to the agent: short, printable, one line. Anything else is hidden. */
export function safeAssociation(association) {
  if (!association) return '';
  return association.length <= MAX_SHOWN_LENGTH && PRINTABLE.test(association) ? association : HIDDEN;
}

function isConnectionRefused(error) {
  const code = error?.cause?.code ?? error?.code;
  return code === 'ECONNREFUSED' || /ECONNREFUSED/.test(String(error?.cause?.message ?? error?.message ?? ''));
}

/**
 * 'up' if anything answers HTTP at a loopback `url`, 'down' if the connection is refused (nothing is
 * listening), 'unknown' otherwise (timeout, not loopback). Never contacts other hosts; never throws.
 */
export async function probeServer(url, { fetchImpl = globalThis.fetch, timeoutMs = PING_TIMEOUT_MS } = {}) {
  if (!isLoopbackHttpUrl(url)) return 'unknown';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    await fetchImpl(url, { method: 'GET', signal: controller.signal });
    return 'up';
  } catch (error) {
    // A refused "localhost" may only mean IPv6 vs IPv4 (the editor listens on 127.0.0.1), so it stays unclear.
    return isConnectionRefused(error) && new URL(url).hostname !== 'localhost' ? 'down' : 'unknown';
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

/** True only when the server answered. */
export async function isServerUp(url, options) {
  return (await probeServer(url, options)) === 'up';
}

/** Origin and a short path only: no query or fragment, so the URL can't carry free text into the agent's context. */
export function shownUrl(url) {
  const parsed = new URL(url);
  return parsed.origin + parsed.pathname.slice(0, MAX_URL_PATH_LENGTH);
}

function engineLine(association, engineDir) {
  const shown = safeAssociation(association);
  if (engineDir) return `Engine: ${shown || 'custom'} at ${engineDir}.`;
  return `Engine: not found (EngineAssociation "${shown}"). Set UE_ENGINE_DIR to the engine folder before building.`;
}

const IN_EDITOR_LINES = [
  'ECU mode: in-editor. This session runs inside the Unreal Editor (the Unreal Assistant panel or its Terminal).',
  '- Never close, restart or exit the editor, and never ask to: that ends this session.',
  '- The editor gives this session its Unreal MCP tools directly; no config file is needed. Their server name may differ from `unreal-mcp`: use the tools named list_toolsets, describe_toolsets, describe_tools and call_tool.',
  '- Compile function-body changes with Live Coding through the MCP (LiveCodingToolset.CompileLiveCoding). Hand full builds to the user, as the ECU build skill says.',
];

function mcpLine({ mcpUrl, mcpUp, mcpProblem, mcpSource, harness, inEditor }) {
  if (inEditor) return null;
  const file = mcpSource ? path.basename(mcpSource) : '.mcp.json';
  if (mcpProblem) {
    return `Unreal MCP: the ${file} that configures it is not valid JSON. Fix it, or set it up again: ${setupHint(harness)}`;
  }
  if (!mcpUrl) return `Unreal MCP: not configured for this project. ${setupHint(harness)}`;
  if (!isLoopbackHttpUrl(mcpUrl)) {
    return `Unreal MCP: the unreal-mcp entry in ${file} is not a local address, so ECU did not contact it. The editor only listens on 127.0.0.1; check that file.`;
  }
  if (mcpUp) return `Unreal MCP: ${shownUrl(mcpUrl)} is reachable, so the editor is open.`;
  return `Unreal MCP: ${shownUrl(mcpUrl)} is not reachable (the editor is closed, or the MCP plugin is off). Code and builds still work; in-editor checks wait until the editor is open.`;
}

/** Plain text for SessionStart additionalContext. */
function handoffLine(handoff) {
  if (!handoff) return null;
  return `ECU handoff waiting: ${handoff}. An earlier session stopped there for a full build. Read it, check the build result, and continue its steps. When done, rename it to ecu-handoff-done-<date>.md.`;
}

export function buildSessionContext({
  uproject, association, engineDir, mcpUrl, mcpUp, mcpProblem = null, mcpSource = null, harness = 'claude', inEditor = false, handoff = null,
}) {
  return [
    `ECU: this is the Unreal project ${path.basename(uproject)} (${uproject}).`,
    ...(inEditor ? IN_EDITOR_LINES : []),
    engineLine(association, engineDir),
    mcpLine({ mcpUrl, mcpUp, mcpProblem, mcpSource, harness, inEditor }),
    handoffLine(handoff),
    'Use the ecu skills for Unreal work; they load the Unreal standards and the MCP workflow. Send Unreal MCP calls one at a time.',
  ].filter(Boolean).join('\n');
}
