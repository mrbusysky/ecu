// Fixed, relative discovery roots. Keep Claude, Codex and Antigravity on their own registration paths.
const plugins = ['claude', 'codex', 'antigravity'];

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
export const clientName = (id) => clients[id][0];
export const targets = [...plugins, ...portable];
export const isPortable = (name) => Object.hasOwn(clients, name);
const groups = { all: plugins, portable };

export function clientMenu(project) {
  const lines = project ? [] : ['Plugins (all)      ' + plugins.join(', ')];
  const names = portable.map((id) => id + ' (' + clientName(id) + ')');
  lines.push('Skills (portable)  ' + names.join('\n                   '));
  lines.push('portable includes the shared ' + skillDir('zed', project) + ' folder.');
  return lines.join('\n');
}

export function selectTargets(value, project) {
  const names = value.split(',').flatMap((name) => {
    const id = name.trim();
    return Object.hasOwn(groups, id) ? groups[id] : id;
  });
  if (!names.every((id) => targets.includes(id))) throw new Error('Use --target with client IDs from ecu help');
  if (project && !names.every(isPortable)) throw new Error('Only skill clients support --project');
  return targets.filter((id) => names.includes(id));
}

export function skillDir(name, project) {
  const [, homeDir, projectDir = homeDir] = clients[name];
  const prefix = project ? projectDir : homeDir;
  return prefix ? prefix + '/skills' : 'skills';
}
