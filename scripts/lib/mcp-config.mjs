/**
 * Finds the Unreal MCP server's URL in the config file of whichever agent tool the project uses:
 * Claude Code (.mcp.json), Codex (.codex/config.toml) or Antigravity (.agents/mcp_config.json, then
 * Antigravity's user config). The first file with an `unreal-mcp` entry wins.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const UNREAL_MCP_SERVER = 'unreal-mcp';

function readText(file) {
  try {
    return fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  } catch {
    return null;
  }
}

/** The `unreal-mcp` URL in a JSON config (`url` or Antigravity's `serverUrl`); throws on bad JSON. */
function urlFromJson(text) {
  const config = JSON.parse(text);
  const servers = config?.mcpServers ?? config;
  const entry = servers?.[UNREAL_MCP_SERVER];
  const url = entry?.url ?? entry?.serverUrl;
  return typeof url === 'string' ? url : null;
}

/** The `url` in a Codex `[mcp_servers.unreal-mcp]` table, or null. */
export function urlFromCodexToml(text) {
  const header = /^\s*\[\s*mcp_servers\s*\.\s*(?:"unreal-mcp"|'unreal-mcp'|unreal-mcp)\s*\]\s*$/m.exec(text);
  if (!header) return null;
  const rest = text.slice(header.index + header[0].length);
  const body = rest.slice(0, rest.search(/^\s*\[/m) === -1 ? rest.length : rest.search(/^\s*\[/m));
  const url = /^\s*url\s*=\s*["']([^"'\n]+)["']/m.exec(body);
  return url ? url[1] : null;
}

function candidates(projectDir, homeDir) {
  return [
    { file: path.join(projectDir, '.mcp.json'), read: urlFromJson, fix: 'regenerate it with `ModelContextProtocol.GenerateClientConfig ClaudeCode` in the editor' },
    { file: path.join(projectDir, '.codex', 'config.toml'), read: urlFromCodexToml, fix: 'fix the [mcp_servers.unreal-mcp] entry' },
    { file: path.join(projectDir, '.agents', 'mcp_config.json'), read: urlFromJson, fix: 'fix the unreal-mcp entry' },
    { file: path.join(homeDir, '.gemini', 'config', 'mcp_config.json'), read: urlFromJson, fix: 'fix the unreal-mcp entry' },
    { file: path.join(homeDir, '.gemini', 'antigravity-ide', 'mcp_config.json'), read: urlFromJson, fix: 'fix the unreal-mcp entry' },
  ];
}

/**
 * { url, problem, source } for the first config with an `unreal-mcp` entry. All null when none has
 * one. A broken file stops the search, and `problem` says which file and how to fix it.
 */
export function readUnrealMcpConfig(projectDir, { homeDir = os.homedir() } = {}) {
  for (const { file, read, fix } of candidates(projectDir, homeDir)) {
    const text = readText(file);
    if (text === null) continue;
    try {
      const url = read(text);
      if (url) return { url, problem: null, source: file };
    } catch (error) {
      return { url: null, problem: `${file} is not valid JSON: ${error.message}. Fix the file, or ${fix}.`, source: file };
    }
  }
  return { url: null, problem: null, source: null };
}
