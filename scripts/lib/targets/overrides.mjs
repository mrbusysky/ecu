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
  "The project's `.mcp.json` should have an `unreal-mcp` entry, usually `http://127.0.0.1:8000/mcp`. The editor writes it when you run the console command `ModelContextProtocol.GenerateClientConfig ClaudeCode`.";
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

const MVVM_EVIDENCE = [
  [
    'Use the row labels below. If a fact is unknown, remove any claim in the answer that assumes it is true or false. In every row, snapshots identify the source only at the recorded times. A missed broadcast rules out only that delivery.',
    'If an event is unknown, remove any claim that it happened or never happened.',
  ],
  [
    'Follow only the supplied path and stop at its root. Name the winning request and state any parent request as given. Report the committed mode as unknown if unlogged, without confirming or excluding any mode.',
    'Name the winning request.',
  ],
  [
    `| Before respawn | List the resolver result and the widget display separately. | Neither observation establishes the field value or listener. A later sample confirms only the value when sampled. It cannot establish the earlier field value or listener. Use \`field value = unknown\` and \`listener = unknown\`. Replace each only with its own evidence recorded then. |
| After respawn | List the subsystem result, view source, subscription, field values and display at this time. | Leave other notifications, intermediate display values and the cause of the final display unknown without direct evidence. |
| Notifications | Use one clause per recorded event. For each broadcast, report only whether it can reach the recorded subscription.`,
    '| Notifications | Compare subsystem and view sources. Can each broadcast reach the recorded object and field subscription?',
  ],
  [
    `A broadcast that missed the subscription still occurred. Without records, leave other notifications, binding execution and other writes unknown. |
| Setter | The current field value at the call and the argument alone determine equality. No earlier sample is needed. | `,
    '',
  ],
  [' Never place an undated report before or after a runtime event.', ''],
  [' Without independent evidence, do not rank possible causes.', ''],
  [
    'The view could switch to a different source and back. A claim of no reassignment requires complete history.',
    'The view could switch to a different source and back.',
  ],
];

const RIGGING_REPORT = [
  `

## Report the evidence

Open every retargeting diagnosis, including a proposed fix review, with these findings. Omit UAF if the records never mention it.

- **Skeletons.** State whether each limb path resolves on the source mesh and on the target mesh, even when the skeletons differ. Report this separately from chain mappings.
- **Solver.** Say when the parent runs its solve. Without per-limb samples, report each limb’s result as unknown throughout the answer. Never assume the solver handled every limb.
- **UAF.** If mentioned only in a preview, identify the Experimental integrations and mark both build inclusion and runtime use unknown.`,
  '',
];

const OVERRIDES = {
  'skills/unreal-standards/references/animation-rigging.md': () => [RIGGING_REPORT],
  'skills/unreal-standards/references/gameplay-ui.md': () => MVVM_EVIDENCE,
  'skills/doctor/SKILL.md': (h) => [
    [
      'For Claude Code, run `ModelContextProtocol.GenerateClientConfig ClaudeCode` in the editor console, then restart Claude Code in the project folder',
      'For this client, ' + MCP_SETUP[h],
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
  'skills/unreal-standards/references/animation-rigging.md': [RIGGING_REPORT],
  'skills/unreal-standards/references/gameplay-ui.md': MVVM_EVIDENCE,
  'skills/doctor/SKILL.md': [
    ['scripts and hooks', 'scripts'],
    [
      'For Claude Code, run `ModelContextProtocol.GenerateClientConfig ClaudeCode` in the editor console, then restart Claude Code in the project folder.',
      'Check client support for HTTP MCP and follow `<skills>/ecu-unreal-mcp/SKILL.md`.',
    ],
  ],
  'skills/unreal-mcp/SKILL.md': [
    [
      CLAUDE_MCP_LINE,
      'Check whether the client supports HTTP MCP. Confirm the editor endpoint (usually `http://127.0.0.1:8000/mcp`) with the user before connecting. Leave existing settings intact.',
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
