/**
 * Claude-only sentences in ECU's text and what replaces them for each tool, by source file. Each
 * `from` must still appear in its file; the build fails when a source edit breaks an override.
 */

const MCP_SETUP = Object.freeze({
  codex:
    "run `ModelContextProtocol.GenerateClientConfig Codex` in the editor console (it writes `.codex/config.toml`, and won't overwrite an existing one), then restart Codex in the project folder",
  antigravity:
    'add an `unreal-mcp` server with `"serverUrl": "http://127.0.0.1:8000/mcp"` to Antigravity\'s MCP config (Manage MCP Servers > View raw config), then start a new session',
});

const CLAUDE_MCP_LINE =
  "The project's `.mcp.json` should have an `unreal-mcp` entry, usually `http://127.0.0.1:8000/mcp`. The editor writes it when you run the console command `ModelContextProtocol.GenerateClientConfig All`.";
const MCP_CONFIG_LINE = Object.freeze({
  codex:
    'The project\'s `.codex/config.toml` should have an `[mcp_servers.unreal-mcp]` entry, usually `url = "http://127.0.0.1:8000/mcp"`. The editor writes it when you run the console command `ModelContextProtocol.GenerateClientConfig Codex` (only if the file doesn\'t exist yet).',
  antigravity:
    'Antigravity\'s MCP config should have an `unreal-mcp` server with `"serverUrl": "http://127.0.0.1:8000/mcp"` (Manage MCP Servers > View raw config). The editor doesn\'t write this file for Antigravity.',
});

const RECONNECT = Object.freeze({
  codex: 'Codex may need to reconnect. Ask the user to restart the Codex session in the project folder',
  antigravity: 'Antigravity may need to reconnect. Ask the user to refresh `unreal-mcp` in Manage MCP Servers',
});

const TIMEOUT = ['Claude Code gives up on a call after about 120 seconds.', 'Long calls can time out.'];

const OVERRIDES = {
  'skills/doctor/SKILL.md': (h) => [
    ['--harness claude', '--harness ' + h],
    [
      'run `ModelContextProtocol.GenerateClientConfig All` in the editor console, then restart Claude Code in the project folder',
      MCP_SETUP[h],
    ],
    ['because the `.mcp.json` file is broken', 'because the MCP config file it names is broken'],
    [
      'or say that `/mcp` may need to reconnect if the editor is open',
      h === 'codex'
        ? 'or say that Codex may need a restart to reconnect if the editor is open'
        : 'or say that `unreal-mcp` may need a refresh in Manage MCP Servers if the editor is open',
    ],
  ],
  'skills/unreal-mcp/SKILL.md': (h) => [
    [CLAUDE_MCP_LINE, MCP_CONFIG_LINE[h]],
    TIMEOUT,
    ['Claude Code may need to reconnect. Ask the user to run `/mcp` and reconnect `unreal-mcp`', RECONNECT[h]],
  ],
};

// Portable installs carry reference material, with no registration, MCP configuration or lifecycle hooks.
const PORTABLE = {
  'skills/doctor/SKILL.md': [
    [' --harness claude', ''],
    ['scripts and hooks', 'scripts'],
    [
      '`mcpUrl` is null: give the setup steps. Enable the **Unreal MCP** and **All Toolsets** plugins, run `ModelContextProtocol.GenerateClientConfig All` in the editor console, then restart Claude Code in the project folder.',
      'Look for the Unreal MCP `list_toolsets` tool first. If present, call it once and report the toolset count.',
    ],
    [
      '`mcpProblem` is set: show it, because the `.mcp.json` file is broken.',
      'The helper only recognizes some client configurations. A missing URL alone cannot establish whether your client is connected.',
    ],
    [
      "`mcpUrl` is set: if `mcp__unreal-mcp__list_toolsets` is available, call it once and report the toolset count. If it isn't available or doesn't connect, report the editor as closed, or say that `/mcp` may need to reconnect if the editor is open.",
      'If unavailable, follow `<skills>/ecu-unreal-mcp/SKILL.md` and report the connection as unverified.',
    ],
  ],
  'skills/unreal-mcp/SKILL.md': [
    [
      CLAUDE_MCP_LINE,
      'Check whether the client supports HTTP MCP. Confirm the editor endpoint (usually `http://127.0.0.1:8000/mcp`) with the user before connecting. Leave existing settings intact.',
    ],
    [
      "Its tools show up as `mcp__unreal-mcp__...`. If they aren't there, or calls fail to connect, the editor is closed or the server is off. Then:",
      'Look for `list_toolsets` using the names exposed by this client. If unavailable or disconnected:',
    ],
    TIMEOUT,
    [
      'the `mcp__unreal-mcp__` tools still fail, Claude Code may need to reconnect. Ask the user to run `/mcp` and reconnect `unreal-mcp`',
      'the Unreal MCP tools still fail, ask the user to reconnect the client to the editor',
    ],
  ],
  'skills/build/SKILL.md': [
    ['The next session sees the handoff file at start,', 'Ask the next session to read the handoff file so it'],
  ],
  'skills/unreal-standards/SKILL.md': [
    ['A hook warns when Claude goes over.', 'Check these limits manually.'],
    ['or the session-start message says so', 'or the user identifies the Assistant panel'],
  ],
  'skills/unreal-standards/references/coding-standard.md': [
    [" ECU's hook blocks new ones.", ''],
    [
      '**ECU checks this:** when Claude finishes, a hook checks the C++ code Claude changed in the session.',
      '**Before finishing**, check the C++ files changed in this session.',
    ],
  ],
  'skills/unreal-standards/references/engine-practices.md': [[" ECU's hook allows this pair.", '']],
  'skills/unreal-standards/references/modularity.md': [
    [
      '**When Claude finishes:** if it changed a `Build.cs`, `.uplugin` or `.uproject` this session, a hook runs the same check and reports only the problems the session added.',
      'After editing module or project descriptors, run the same check and report new problems.',
    ],
  ],
  'skills/unreal-standards/references/security.md': [[" (ECU's hook blocks Claude's own edits there.)", '']],
};

/** [[from, to]] replacements for `file` (relative to the ECU root) in `harness`. */
export function overridesFor(file, harness) {
  const key = file.replaceAll('\\', '/');
  if (harness === 'portable') return PORTABLE[key] ?? [];
  const make = OVERRIDES[key];
  return make ? make(harness) : [];
}
