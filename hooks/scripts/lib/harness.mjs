/**
 * One hook protocol for three tools. Each hook script is told which tool runs it (`--harness
 * codex|antigravity`; Claude Code is the default), reads the tool's input through `readEvent`, and
 * answers through the `reply*` functions, which write what that tool expects:
 * - Claude Code and Codex: Claude-style JSON on stdin; exit 2 with stderr denies a tool call;
 *   `decision: "block"` makes a Stop continue; `additionalContext` adds session context.
 * - Antigravity: `conversationId`, `workspacePaths` and `toolCall { name, args }` on stdin; every
 *   answer is a JSON object on stdout (exit codes are ignored); `decision: "deny"` denies a tool
 *   call, `decision: "continue"` makes a Stop continue, `injectSteps` adds session context.
 */
import path from 'node:path';
import { readHookInput } from './input.mjs';
import { parsePatch, findPatchText } from './patch.mjs';

export const HARNESSES = Object.freeze(['claude', 'codex', 'antigravity']);
const TOOL_NAMES = Object.freeze({ claude: 'Claude Code', codex: 'Codex', antigravity: 'Antigravity' });

/** The harness named by `--harness <name>` in argv, else 'claude'. */
export function harnessOf(argv = process.argv) {
  const at = argv.indexOf('--harness');
  const name = at === -1 ? 'claude' : String(argv[at + 1] ?? '').toLowerCase();
  return HARNESSES.includes(name) ? name : 'claude';
}

/** The product name to show the user: "Claude Code", "Codex" or "Antigravity". */
export function toolNameOf(harness) {
  return TOOL_NAMES[harness] ?? TOOL_NAMES.claude;
}

function codexCalls(raw, cwd) {
  const patch = findPatchText(raw.tool_input);
  if (!patch) return claudeCalls(raw);
  const resolve = (file) => path.resolve(cwd, file);
  return parsePatch(patch).flatMap((entry) => {
    const file = resolve(entry.file);
    if (entry.kind === 'delete') return [{ tool_name: 'Delete', tool_input: { file_path: file } }];
    const main = entry.kind === 'add'
      ? { tool_name: 'Write', tool_input: { file_path: file, content: entry.added.join('\n') } }
      : { tool_name: 'Edit', tool_input: { file_path: file, old_string: entry.removed.join('\n'), new_string: entry.added.join('\n') } };
    if (!entry.moveTo) return [main];
    return [main, { tool_name: 'Edit', tool_input: { file_path: resolve(entry.moveTo), old_string: '', new_string: main.tool_input.new_string ?? '' } }];
  });
}

function claudeCalls(raw) {
  const toolInput = raw.tool_input ?? {};
  const file = toolInput.file_path ?? toolInput.notebook_path;
  return typeof file === 'string' ? [{ tool_name: raw.tool_name, tool_input: { ...toolInput, file_path: file } }] : [];
}

function antigravityCalls(toolCall, cwd) {
  const args = toolCall?.args ?? {};
  const file = args.Path ?? args.path ?? args.TargetFile ?? args.AbsolutePath;
  if (typeof file !== 'string') return [];
  const filePath = path.resolve(cwd, file);
  if (toolCall.name === 'write_file') {
    return [{ tool_name: 'Write', tool_input: { file_path: filePath, content: String(args.Content ?? args.CodeContent ?? '') } }];
  }
  if (toolCall.name === 'edit_file') {
    return [{ tool_name: 'Edit', tool_input: { file_path: filePath, old_string: String(args.Target ?? args.TargetContent ?? ''), new_string: String(args.Replacement ?? args.ReplacementContent ?? '') } }];
  }
  return [];
}

function antigravityEvent(raw) {
  const workspace = Array.isArray(raw.workspacePaths) && typeof raw.workspacePaths[0] === 'string' ? raw.workspacePaths[0] : null;
  const cwd = typeof raw.cwd === 'string' ? raw.cwd : workspace ?? process.cwd();
  const toolName = raw.toolCall?.name ?? null;
  return {
    sessionId: typeof raw.conversationId === 'string' ? raw.conversationId : null,
    projectDir: workspace ?? cwd,
    cwd,
    stopHookActive: raw.continuationActive === true,
    toolName,
    mcpServer: toolName === 'call_mcp_tool' ? JSON.stringify(raw.toolCall?.args ?? {}) : null,
    calls: antigravityCalls(raw.toolCall, cwd),
  };
}

/**
 * { sessionId, projectDir, cwd, stopHookActive, toolName, mcpServer, calls } where `calls` lists the
 * file edits as Claude-style { tool_name: 'Edit'|'Write'|'MultiEdit'|'Delete', tool_input }.
 */
export function readEvent(harness, raw = readHookInput(), env = process.env) {
  if (harness === 'antigravity') return antigravityEvent(raw);
  const cwd = typeof raw.cwd === 'string' ? raw.cwd : process.cwd();
  const toolName = typeof raw.tool_name === 'string' ? raw.tool_name : null;
  return {
    sessionId: typeof raw.session_id === 'string' ? raw.session_id : null,
    projectDir: (harness === 'claude' && env.CLAUDE_PROJECT_DIR) || cwd,
    cwd,
    stopHookActive: raw.stop_hook_active === true,
    toolName,
    mcpServer: toolName?.startsWith('mcp__') ? toolName.split('__')[1] : null,
    calls: harness === 'codex' ? codexCalls(raw, cwd) : claudeCalls(raw),
  };
}

function writeJson(value) {
  process.stdout.write(JSON.stringify(value));
}

/** Denies a tool call before it runs. */
export function replyDeny(harness, reason) {
  if (harness === 'antigravity') {
    writeJson({ decision: 'deny', reason });
    return;
  }
  process.stderr.write(`${reason}\n`);
  process.exitCode = 2;
}

/** Lets a tool call run. Only Antigravity needs an answer. */
export function replyAllow(harness) {
  if (harness === 'antigravity') writeJson({ decision: 'allow' });
}

/** Ends a hook with nothing to say. Only Antigravity needs an answer. */
export function replyNothing(harness) {
  if (harness === 'antigravity') writeJson({});
}

/** Adds text to the session's context at start. */
export function replySessionContext(harness, text) {
  if (harness === 'antigravity') writeJson({ injectSteps: [{ systemMessage: text }] });
  else writeJson({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } });
}

/**
 * Answers a Stop: `blocking` messages make the agent continue. `advisory` messages are context in
 * Claude Code; Codex and Antigravity have no Stop context, so there they also continue, once.
 */
export function replyStop(harness, { blocking = [], advisory = [] }) {
  const all = [...blocking, ...advisory].join('\n\n');
  if (!all) {
    replyNothing(harness);
  } else if (harness === 'antigravity') {
    writeJson({ decision: 'continue', reason: all });
  } else if (harness === 'codex' || blocking.length > 0) {
    writeJson({ decision: 'block', reason: all });
  } else {
    writeJson({ hookSpecificOutput: { hookEventName: 'Stop', additionalContext: all } });
  }
}
