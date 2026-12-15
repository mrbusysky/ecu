/** Builds the context ECU adds when a session starts inside an Unreal project. */
import path from 'node:path';
import { isLoopbackHttpUrl } from '../../../scripts/lib/mcp-config.mjs';
export { isLoopbackHttpUrl };

const PING_TIMEOUT_MS = 1500;
const MAX_SHOWN_LENGTH = 260;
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
    await fetchImpl(url, { method: 'GET', signal: controller.signal, redirect: 'error' });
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
  '- Use the current Unreal MCP connection. Check supplied schemas for direct tools. Use list_toolsets only if available and needed. Terminal configuration is skipped here.',
  '- Check Live Coding with IsLiveCodingReady when available. Use CompileLiveCoding only for requested function-body builds. Hand full builds to the user.',
];

function mcpLine({ mcpUrl, mcpStatus, mcpProblem, mcpSource, harness, inEditor }) {
  if (inEditor) return null;
  const file = mcpSource ? path.basename(mcpSource) : '.mcp.json';
  if (mcpProblem) {
    const issue = mcpProblem.includes('is empty') ? 'is empty' :
      mcpProblem.includes('local HTTP') ? 'needs a local HTTP address' :
      file.endsWith('.toml') ? 'needs a valid URL' : 'is not valid JSON';
    return `Unreal MCP: the ${file} that configures it ${issue}. Fix it, or set it up again: ${setupHint(harness)}`;
  }
  if (!mcpUrl) return `Unreal MCP: not configured in the checked files. Check client tools before setup. ${setupHint(harness)}`;
  if (!isLoopbackHttpUrl(mcpUrl)) {
    return `Unreal MCP: the unreal-mcp entry in ${file} is not a local address, so ECU did not contact it. The editor only listens on 127.0.0.1; check that file.`;
  }
  const endpoint = shownUrl(mcpUrl);
  if (mcpStatus === 'up') return `Unreal MCP: HTTP endpoint ${endpoint} is reachable. Editor identity and tools remain unverified.`;
  if (mcpStatus === 'down') return `Unreal MCP: ${endpoint} is not reachable (connection refused). Check the endpoint and editor state separately.`;
  return `Unreal MCP: HTTP probe for ${endpoint} was inconclusive. Check client tools before using the editor.`;
}

/** Plain text for SessionStart additionalContext. */
function handoffLine(handoff) {
  if (!handoff) return null;
  return `ECU handoff waiting: ${handoff}. An earlier session stopped there for a full build. Read it, check the build result, and continue its steps. When done, rename it to ecu-handoff-done-<date>.md.`;
}

export function buildSessionContext({
  uproject, association, engineDir, mcpUrl, mcpUp, mcpStatus = mcpUp ? 'up' : 'unknown',
  mcpProblem = null, mcpSource = null, harness = 'claude', inEditor = false, handoff = null,
}) {
  return [
    `ECU: this is the Unreal project ${path.basename(uproject)} (${uproject}).`,
    ...(inEditor ? IN_EDITOR_LINES : []),
    engineLine(association, engineDir),
    mcpLine({ mcpUrl, mcpStatus, mcpProblem, mcpSource, harness, inEditor }),
    handoffLine(handoff),
    'Use the ecu skills for Unreal work; they load the Unreal standards and the MCP workflow. Send Unreal MCP calls one at a time.',
  ].filter(Boolean).join('\n');
}
