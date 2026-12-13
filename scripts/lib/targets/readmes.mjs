/** The short README inside the Antigravity plugin folder. */
import { commandFor } from './text.mjs';

const COMMANDS = [
  'doctor',
  'plan',
  'new-editor-plugin',
  'add-module',
  'build',
  'test',
  'review',
  'fix-bug',
  'refactor',
  'add-backend-service',
  'editor-script',
  'fix-crash',
  'profile',
  'upgrade-engine',
];

function commandList(harness) {
  return COMMANDS.map((name) => `\`${commandFor(harness, name)}\``).join(', ');
}

const SHARED = [
  '## What it does',
  '',
  'ECU helps an AI agent build Unreal Engine 5.9 editor plugins and C++ the way Epic writes them: plan first, tests first, build, check in the running editor through the Unreal MCP, then an independent review. Gameplay stays in C++. Python is available for editor-only automation.',
  '',
  "The full documentation is in the ECU repository's main README.",
  '',
];

export function antigravityReadme(version) {
  return [
    `# ECU ${version} for Antigravity`,
    '',
    ...SHARED,
    '## Install and update',
    '',
    "This folder is made by ECU's installer. To install or update, run it from the ECU folder, then start a new session:",
    '',
    '```powershell',
    'node C:\\ecu\\scripts\\install-antigravity.mjs',
    '```',
    '',
    '## Use',
    '',
    `Run a skill with \`/\`: ${commandList('antigravity')}. ECU's agents are included as subagents, and its Unreal standards load automatically as a rule on C++, Build.cs, descriptor files and editor scripts under Content/Python/.`,
    '',
    'For the Unreal MCP, add an `unreal-mcp` server with `"serverUrl": "http://127.0.0.1:8000/mcp"` in Manage MCP Servers > View raw config.',
    '',
  ].join('\n');
}
