import { context, edit, guard, format } from './runtime.mjs';

export default function ecu(pi) {
  pi.on('before_agent_start', (event, ctx) => {
    const note = context(ctx.cwd);
    if (note) return { systemPrompt: event.systemPrompt + '\n' + note };
  });
  pi.on('tool_call', (event, ctx) => {
    const reason = guard(ctx.cwd, edit(event.toolName, event.input));
    if (reason) return { block: true, reason };
  });
  pi.on('tool_result', (event, ctx) => {
    if (!event.isError) format(ctx.cwd, edit(event.toolName, event.input)?.file);
  });
}
