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
  return entry?.url ?? entry?.serverUrl ?? null;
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

export const harnesses = ['claude', 'codex', 'antigravity'];

export function isLoopbackHttpUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' && !url.username && !url.password &&
      ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  } catch {
    return false;
  }
}

function candidates(projectDir, homeDir, harness) {
  return [
    ['claude', path.join(projectDir, '.mcp.json')],
    ['codex', path.join(projectDir, '.codex', 'config.toml')],
    ['antigravity', path.join(projectDir, '.agents', 'mcp_config.json')],
    ['antigravity', path.join(homeDir, '.gemini', 'config', 'mcp_config.json')],
    ['antigravity', path.join(homeDir, '.gemini', 'antigravity-ide', 'mcp_config.json')],
  ].filter(([id]) => !harness || id === harness);
}

/** Keep the first actionable error if no usable endpoint wins. Do not echo config contents. */
export function readUnrealMcpConfig(projectDir, { homeDir = os.homedir(), harness } = {}) {
  const warnings = [];
  for (const [id, file] of candidates(projectDir, homeDir, harness)) {
    const text = readText(file);
    if (text === null) continue;
    if (!text.trim()) {
      warnings.push({ file, problem: file + ' is empty.' });
      continue;
    }
    try {
      const url = id === 'codex' ? urlFromCodexToml(text) : urlFromJson(text);
      if (url === null) continue;
      if (!isLoopbackHttpUrl(url)) {
        warnings.push({ file, problem: file + ' needs a local HTTP unreal-mcp URL.' });
        continue;
      }
      return { url, problem: null, source: file, ...(warnings.length && { warnings }) };
    } catch {
      warnings.push({ file, problem: file + ' is not valid JSON.' });
    }
  }
  return {
    url: null, problem: warnings[0]?.problem ?? null, source: warnings[0]?.file ?? null,
    ...(warnings.length && { warnings }),
  };
}
