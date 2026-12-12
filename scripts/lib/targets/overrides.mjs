/**
 * Claude-only sentences in ECU's text and what replaces them for each tool, by source file. Each
 * `from` must still appear in its file; the build fails when a source edit breaks an override.
 */

const MCP_SETUP = Object.freeze({
  codex: 'run `ModelContextProtocol.GenerateClientConfig Codex` in the editor console (it writes `.codex/config.toml`, and won\'t overwrite an existing one), then restart Codex in the project folder',
  antigravity: 'add an `unreal-mcp` server with `"serverUrl": "http://127.0.0.1:8000/mcp"` to Antigravity\'s MCP config (Manage MCP Servers > View raw config), then start a new session',
});

const MCP_CONFIG_LINE = Object.freeze({
  codex: 'The project\'s `.codex/config.toml` should have an `[mcp_servers.unreal-mcp]` entry, usually `url = "http://127.0.0.1:8000/mcp"`. The editor writes it when you run the console command `ModelContextProtocol.GenerateClientConfig Codex` (only if the file doesn\'t exist yet).',
  antigravity: 'Antigravity\'s MCP config should have an `unreal-mcp` server with `"serverUrl": "http://127.0.0.1:8000/mcp"` (Manage MCP Servers > View raw config). The editor doesn\'t write this file for Antigravity.',
});

const RECONNECT = Object.freeze({
  codex: 'Codex may need to reconnect. Ask the user to restart the Codex session in the project folder',
  antigravity: 'Antigravity may need to reconnect. Ask the user to refresh `unreal-mcp` in Manage MCP Servers',
});

const OVERRIDES = {
  'skills/doctor/SKILL.md': (h) => [
    ['run `ModelContextProtocol.GenerateClientConfig All` in the editor console, then restart Claude Code in the project folder', MCP_SETUP[h]],
    ['because the `.mcp.json` file is broken', 'because the MCP config file it names is broken'],
    ['or say that `/mcp` may need to reconnect if the editor is open', h === 'codex' ? 'or say that Codex may need a restart to reconnect if the editor is open' : 'or say that `unreal-mcp` may need a refresh in Manage MCP Servers if the editor is open'],
  ],
  'skills/unreal-mcp/SKILL.md': (h) => [
    ['The project\'s `.mcp.json` should have an `unreal-mcp` entry, usually `http://127.0.0.1:8000/mcp`. The editor writes it when you run the console command `ModelContextProtocol.GenerateClientConfig All`.', MCP_CONFIG_LINE[h]],
    ['Claude Code gives up on a call after about 120 seconds.', 'Long calls can time out.'],
    ['Claude Code may need to reconnect. Ask the user to run `/mcp` and reconnect `unreal-mcp`', RECONNECT[h]],
  ],
};

/** [[from, to]] replacements for `file` (relative to the ECU root) in `harness`. */
export function overridesFor(file, harness) {
  const make = OVERRIDES[file.split('\\').join('/')];
  return make ? make(harness) : [];
}
