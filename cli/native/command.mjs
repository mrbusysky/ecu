import { readHookInput } from '../../hooks/scripts/lib/input.mjs';
import { context, edit, format, guard } from './runtime.mjs';

const [client, phase] = process.argv.slice(2);
const data = readHookInput() ?? {};
const folder = data.workspaceRoot ?? data.workspace_roots?.[0] ?? data.cwd;
const root = typeof folder === 'string' && folder ? folder : process.cwd();

function session(message) {
  if (!message) return;
  if (client === 'cursor') return { additional_context: message };
  if (client === 'mistral-vibe') return { hook_specific_output: { additional_context: message } };
  return { hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: message } };
}

function decision(reason) {
  if (client === 'cursor') {
    return reason ? { permission: 'deny', user_message: reason, agent_message: reason } : { permission: 'allow' };
  }
  if (!reason) return;
  if (client === 'copilot') return { permissionDecision: 'deny', permissionDecisionReason: reason };
  if (['grok', 'mistral-vibe', 'gemini'].includes(client)) return { decision: 'deny', reason };
  process.stderr.write(reason + '\n');
  process.exitCode = 2;
}

function input() {
  const raw = data.tool_input ?? data.toolInput ?? data.toolArgs ?? data.input;
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function run() {
  if (phase === 'start') return session(context(root));
  if (phase === 'format') return format(root, data.file_path ?? data.filePath);
  if (phase === 'before') return decision(guard(root, edit(data.tool_name ?? data.toolName, input())));
}

const reply = run();
if (reply) process.stdout.write(JSON.stringify(reply));
