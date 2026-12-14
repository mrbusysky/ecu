---
description: Run a plugin's Unreal automation tests - in the open editor through the Unreal MCP, or headless with UnrealEditor-Cmd - and report each result.
argument-hint: "[test filter, e.g. MyTool or MyTool.Editor.Naming]"
---

# Run automation tests

Filter: `$ARGUMENTS`. If it's empty, use the plugin's name, from the plugin you're working on or the only plugin under `Plugins/`.

Map affected consumers to known checks. Preserve the requested suite. Report gaps without guessing filters. Reuse matching evidence for unchanged inputs.

1. Reuse current project, engine, configuration and host facts or run `node "${ECU_ROOT}/scripts/ue-env.mjs"`.
2. **Editor open:** use the automation toolset and filter per `${ECU_ROOT}/skills/unreal-mcp/SKILL.md`. If disconnected, report the gap. Discover registrations once per session, check listing limits and refresh once on mismatch. Keep expected registrations separate from the requested run.
3. **Editor closed:** run `node "${ECU_ROOT}/scripts/run-tests.mjs" --filter <filter>` in the background. Add `--expected <file.json>` with an independently reviewed JSON array of full paths for the requested run, e.g. `["MyTool.Editor.Naming"]`. Keep MCP regex anchors out of CLI filters. Wait for its JSON. If missing, check this run in `Saved/Logs/<Project>.log`.
4. **Report** a table of test name, result and the first error line. Give counts for passed, failed and not run. Use a fresh folder for each `--report`. Check the process exit code and the requested tests. Empty, partial, stale or unreadable results and abnormal editor exits cannot establish a pass.
5. **For failures:** fix the code, not the test, unless the test is wrong, and say which. If a test passes but has never failed (it was written after the code), say so.

Verify each expected full path appears once. Report missing, duplicate or unexpected results as incomplete. Without an expected list, label coverage unknown. A focused run establishes only those cases. Verify interactive behavior separately.
