import { portable, skillDir } from './targets.mjs';
import { skillDirFor } from '../scripts/lib/targets/text.mjs';
import { guidance } from './native/runtime.mjs';

// Exact output names are also the allowlist for repair and rollback.
const projects = {
  cursor: '.cursor/hooks.json',
  grok: '.grok/hooks/ecu.json',
  copilot: '.github/hooks/ecu.json',
  qwen: '.qwen/settings.json',
  'mistral-vibe': '.vibe/hooks.toml',
  kiro: '.kiro/hooks/ecu.json',
  opencode: '.opencode/plugins/ecu.js',
  pi: '.pi/extensions/ecu.js',
  hermes: ['.hermes/plugins/ecu/plugin.yaml', '.hermes/plugins/ecu/__init__.py'],
  openclaw: ['hooks/ecu/HOOK.md', 'hooks/ecu/handler.js'],
};
const bundles = {
  kimi: 'kimi.plugin.json',
  gemini: 'gemini-extension.json',
  codebuddy: '.codebuddy-plugin/plugin.json',
  qoder: '.qoder-plugin/plugin.json',
};
export const isBundle = (id) => Object.hasOwn(bundles, id);
export const nativeTargets = portable.filter((id) => isBundle(id) || Object.hasOwn(projects, id));
export const bundleDir = (id) => '.ecu-plugins/' + id;

export function nativePaths(id) {
  if (!nativeTargets.includes(id)) throw new Error('Unsupported native target ' + id);
  if (!isBundle(id)) return [projects[id]].flat();
  const paths = [bundles[id]];
  if (id !== 'kimi') paths.push('hooks/hooks.json');
  return paths.map((p) => bundleDir(id) + '/' + p);
}

const base = skillDirFor('portable', 'unreal-standards');
const runtime = [
  'cli/native/runtime.mjs',
  ...['guard', 'config-guard', 'format', 'input'].map((name) => 'hooks/scripts/lib/' + name + '.mjs'),
];

function contextFiles(id, version) {
  if (id === 'hermes')
    return [
      'name: ecu\nversion: "' + version + '"\ndescription: Unreal project context\n',
      `from pathlib import Path

def project_context(is_first_turn=False, **kwargs):
    project = Path(__file__).resolve().parents[3]
    if is_first_turn and project == Path.cwd().resolve() and any(project.glob("*.uproject")):
        return {"context": "${guidance}"}

def register(ctx):
    ctx.register_hook("pre_llm_call", project_context)
`,
    ];
  return [
    `---
name: ecu
description: Unreal project context
metadata: {"openclaw":{"events":["agent:bootstrap"]}}
---

Adds a reminder to verify the Unreal project before building.
`,
    `import fs from 'node:fs';
import path from 'node:path';

export default function handler(event) {
  if (event.type !== 'agent' || event.action !== 'bootstrap') return;
  const { workspaceDir, bootstrapFiles } = event.context;
  if (!workspaceDir || !Array.isArray(bootstrapFiles)) return;
  if (!fs.readdirSync(workspaceDir).some((file) => file.endsWith('.uproject'))) return;
  const file = path.join(workspaceDir, 'hooks/ecu/HOOK.md');
  if (!bootstrapFiles.some((item) => item.path === file))
    bootstrapFiles.push({ name: 'ECU.md', path: file, missing: false, content: '${guidance}' });
}
`,
  ];
}

function commandHooks(id, run) {
  const command = (phase) => ({ type: 'command', command: run(phase) });
  const hooks = (phase) => [{ hooks: [command(phase)] }];
  switch (id) {
    case 'cursor':
      return {
        version: 1,
        hooks: {
          sessionStart: [{ command: run('start') }],
          preToolUse: [{ command: run('before') }],
          afterFileEdit: [{ command: run('format') }],
        },
      };
    case 'copilot':
      return {
        version: 1,
        hooks: {
          preToolUse: [{ type: 'command', bash: run('before'), powershell: run('before'), timeoutSec: 10 }],
        },
      };
    case 'kiro':
      return {
        version: 'v1',
        hooks: [
          {
            name: 'ecu-format',
            description: 'Format Unreal C++ with the project clang-format settings',
            enabled: true,
            when: { type: 'fileEdited', patterns: ['\\.(cpp|h|hpp|inl)$'] },
            then: command('format'),
            timeout: 25,
          },
        ],
      };
    case 'mistral-vibe':
      return [
        ['session_start', 'start'],
        ['pre_tool', 'before'],
      ]
        .map(
          ([event, phase]) =>
            '[[hooks]]\nname = "ecu-' + phase + '"\ntype = "' + event + '"\ncommand = "' + run(phase) + '"\n',
        )
        .join('\n');
    case 'grok':
      return { hooks: { PreToolUse: hooks('before') } };
    case 'gemini':
      return { hooks: { SessionStart: hooks('start'), BeforeTool: hooks('before') } };
    case 'qoder':
      return { hooks: { SessionStart: hooks('start') } };
    case 'qwen':
    case 'codebuddy':
      return { hooks: { SessionStart: hooks('start'), PreToolUse: hooks('before') } };
    default:
      throw new Error('Missing hook adapter ' + id);
  }
}

function plugin(id, version, script) {
  const manifest = { name: 'ecu', version, description: 'Unreal Engine workflows and editor checks' };
  if (id === 'kimi') {
    return [
      {
        ...manifest,
        skills: './skills/',
        hooks: [
          { event: 'SessionStart', command: 'node ./' + script + ' kimi start' },
          { event: 'PreToolUse', command: 'node ./' + script + ' kimi before' },
        ],
      },
    ];
  }
  const roots = {
    gemini: '${extensionPath}',
    qoder: '${QODER_PLUGIN_ROOT}',
    codebuddy: '${CODEBUDDY_PLUGIN_ROOT}',
  };
  const run = (phase) => 'node "' + roots[id] + '/' + script + '" ' + id + ' ' + phase;
  return [manifest, commandHooks(id, run)];
}

export function nativeFiles(id, version, read) {
  const paths = nativePaths(id);
  const dir = (isBundle(id) ? 'skills' : skillDir(id, true)) + '/' + base + '/';
  const contextOnly = id === 'hermes' || id === 'openclaw';
  const files = contextOnly ? [] : runtime.map((from) => ({ path: 'skills/' + base + '/' + from, from }));
  let contents;
  if (contextOnly) {
    contents = contextFiles(id, version);
  } else if (id === 'opencode' || id === 'pi') {
    const source = read('cli/native/' + id + '.mjs');
    contents = [source.replace("'./runtime.mjs'", "'../skills/" + base + "/cli/native/runtime.mjs'")];
  } else {
    const entry = 'cli/native/command.mjs';
    files.push({ path: 'skills/' + base + '/' + entry, from: entry });
    const run = (phase) => 'node ' + dir + entry + ' ' + id + ' ' + phase;
    contents = isBundle(id) ? plugin(id, version, dir + entry) : [commandHooks(id, run)];
  }
  if (paths.length !== contents.length) throw new Error('Incomplete native adapter ' + id);
  for (const [index, path] of paths.entries()) {
    const data = contents[index];
    files.push({
      path: 'native/' + path,
      content: typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n',
    });
  }
  return files;
}
