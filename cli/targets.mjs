// Discovery is advisory. Only explicitly selected targets receive files.
const catalog = {
  claude: { name: 'Claude Code', plugin: '.claude-plugin', agents: 'included' },
  codex: { name: 'Codex', plugin: '.codex-plugin', agents: 'optional install' },
  antigravity: { name: 'Antigravity', plugin: '.antigravity-plugin', agents: 'included', executables: ['agy'] },
  kimi: { name: 'Kimi Code', home: '.kimi-code', bundle: 'kimi.plugin.json', hooks: 'context, edit guard' },
  cursor: {
    name: 'Grok Build editor / Cursor',
    home: '.cursor',
    executables: ['cursor', 'cursor-agent'],
    files: ['.cursor/hooks.json'],
    hooks: 'context, edit guard, format',
  },
  opencode: {
    name: 'OpenCode',
    home: '.config/opencode',
    project: '.opencode',
    files: ['.opencode/plugins/ecu.js'],
    hooks: 'edit guard, format',
  },
  gemini: { name: 'Gemini CLI', home: '.gemini', bundle: 'gemini-extension.json', hooks: 'context, edit guard' },
  copilot: {
    name: 'GitHub Copilot',
    home: '.copilot',
    project: '.github',
    files: ['.github/hooks/ecu.json'],
    hooks: 'edit guard',
  },
  grok: { name: 'Grok Build terminal', home: '.grok', files: ['.grok/hooks/ecu.json'], hooks: 'edit guard' },
  qwen: { name: 'Qwen Code', home: '.qwen', files: ['.qwen/settings.json'], hooks: 'context, edit guard' },
  'mistral-vibe': {
    name: 'Mistral Vibe',
    home: '.vibe',
    executables: ['vibe'],
    files: ['.vibe/hooks.toml'],
    hooks: 'context, edit guard',
  },
  zed: { name: 'Zed (shared Agent Skills)', home: '.agents' },
  codebuddy: {
    name: 'CodeBuddy',
    home: '.codebuddy',
    bundle: '.codebuddy-plugin/plugin.json',
    hooks: 'context, edit guard',
  },
  joycode: { name: 'JoyCode', home: '.joycode' },
  hermes: {
    name: 'Hermes Agent',
    home: '.hermes',
    files: ['.hermes/plugins/ecu/plugin.yaml', '.hermes/plugins/ecu/__init__.py'],
    hooks: 'context',
  },
  openclaw: {
    name: 'OpenClaw',
    home: '.openclaw',
    project: '',
    files: ['hooks/ecu/HOOK.md', 'hooks/ecu/handler.js'],
    hooks: 'context',
  },
  adal: { name: 'AdaL', home: '.adal' },
  kiro: {
    name: 'Kiro',
    home: '.kiro',
    executables: ['kiro', 'kiro-cli'],
    files: ['.kiro/hooks/ecu.json'],
    hooks: 'format',
  },
  qoder: {
    name: 'Qoder',
    home: '.qoder',
    executables: ['qodercli', 'qoder'],
    bundle: '.qoder-plugin/plugin.json',
    hooks: 'context',
  },
  trae: { name: 'Trae', home: '.trae' },
  deepseek: { name: 'DeepSeek Harness', home: '.dsh', executables: ['dsh'] },
  pi: {
    name: 'Pi Coding Agent',
    home: '.pi/agent',
    project: '.pi',
    files: ['.pi/extensions/ecu.js'],
    hooks: 'context, edit guard, format',
  },
};

function capability(id, entry) {
  return Object.freeze({
    ...entry,
    executables: Object.freeze(entry.executables ?? [id]),
    scopes: Object.freeze(entry.plugin ? ['user'] : ['user', 'project']),
    agents: entry.agents ?? 'role guides',
    mcp: 'manual',
    hooks: entry.plugin ? 'included' : (entry.hooks ?? 'none'),
    files: Object.freeze(entry.files ?? []),
  });
}

export const clients = Object.freeze(
  Object.fromEntries(Object.entries(catalog).map(([id, entry]) => [id, capability(id, entry)])),
);
export const targets = Object.keys(clients);
export const clientName = (id) => clients[id].name;
export const isPortable = (id) => Object.hasOwn(clients, id) && !clients[id].plugin;
const plugins = targets.filter((id) => clients[id].plugin);
export const portable = targets.filter(isPortable);
export const isBundle = (id) => isPortable(id) && Boolean(clients[id].bundle);
export const nativeTargets = portable.filter((id) => isBundle(id) || clients[id].files.length);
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
  const { home, project: local = home } = clients[name];
  const prefix = project ? local : home;
  return prefix ? prefix + '/skills' : 'skills';
}
