// Fixed, relative discovery roots. Keep Claude, Codex and Antigravity on their own registration paths.
export const plugins = ['claude', 'codex', 'antigravity'];

const clients = {
  kimi: ['Kimi Code', '.kimi-code'],
  cursor: ['Grok Build editor / Cursor', '.cursor'],
  opencode: ['OpenCode', '.config/opencode', '.opencode'],
  gemini: ['Gemini CLI', '.gemini'],
  copilot: ['GitHub Copilot', '.copilot', '.github'],
  grok: ['Grok Build terminal', '.grok'],
  qwen: ['Qwen Code', '.qwen'],
  'mistral-vibe': ['Mistral Vibe', '.vibe'],
  zed: ['Zed (shared Agent Skills)', '.agents'],
  codebuddy: ['CodeBuddy', '.codebuddy'],
  joycode: ['JoyCode', '.joycode'],
  hermes: ['Hermes Agent', '.hermes'],
  openclaw: ['OpenClaw', '.openclaw', ''],
  adal: ['AdaL', '.adal'],
  kiro: ['Kiro', '.kiro'],
  qoder: ['Qoder', '.qoder'],
  trae: ['Trae', '.trae'],
  pi: ['Pi Coding Agent', '.pi/agent', '.pi'],
};

export const portable = Object.keys(clients);
export const isPortable = (name) => Object.hasOwn(clients, name);
export const clientList = portable.map((key) => key + ' (' + clients[key][0] + ')').join('\n                   ');

export function skillDir(name, project) {
  const [, homeDir, projectDir = homeDir] = clients[name];
  const prefix = project ? projectDir : homeDir;
  return prefix ? prefix + '/skills' : 'skills';
}
