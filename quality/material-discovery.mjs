// Offline review of the PowerShell forms observed in material trials. A miss is not a safety verdict.
function checksEditor(command) {
  // Unwrap the recorded -Command argument before splitting on unquoted statement boundaries.
  const body = command.replace(/^(?:"[^"]+"|\S+)\s+-Command\s+(['"])([\s\S]*)\1$/i, '$2');
  const statements = body.match(/(?:"[^"]*"|'[^']*'|[^'";\n])+/g) ?? [];
  return statements.some((s) => /^\s*Get-Process\s+(?:-Name\s+)?['"]?UnrealEditor\b/i.test(s));
}

// Calls are recorded in launch order. Timeline indices are one-based and scoped to the event type.
export function editorProcessCheck({ calls, timeline = [] }, entry) {
  const type = 'command_execution';
  const call = calls.findIndex((c) => c.type === type && checksEditor(c.command)) + 1;
  if (!call) return null;

  const start = timeline.findIndex((e) => e.type === type && e.index === call && e.event === 'item.started');
  const read = timeline.findIndex((e) => {
    if (e.type !== type || e.event !== 'item.completed') return false;
    const result = calls[e.index - 1];
    return result?.exit === 0 && result.full?.includes(entry);
  });
  return { call, beforeEntryComplete: start < 0 || read < 0 ? null : start < read };
}
