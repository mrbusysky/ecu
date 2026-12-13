---
description: Run a plugin's Unreal automation tests - in the open editor through the Unreal MCP, or headless with UnrealEditor-Cmd - and report each result.
argument-hint: "[test filter, e.g. MyTool or MyTool.Editor.Naming]"
---

# Run automation tests

Filter: `$ARGUMENTS`. If it's empty, use the plugin's name, from the plugin you're working on or the only plugin under `Plugins/`.

1. Reuse complete `ue-env` results for the same project, engine, configuration and host. If missing, changed or uncertain, run `node "${ECU_ROOT}/scripts/ue-env.mjs"`. If needed, read only the "Running them" section of `${ECU_ROOT}/skills/unreal-standards/references/build-and-test.md`.
2. **Editor open (the MCP answers):** use the automation-test toolset through the Unreal MCP (`${ECU_ROOT}/skills/unreal-mcp/SKILL.md`). Run only the filter, and keep each call short.
3. **Editor closed:** run `node "${ECU_ROOT}/scripts/run-tests.mjs" --filter <filter>`. It runs the editor headless, waits, and prints JSON with each test's state and first error. Run it in the background (a run can take many minutes) and read its output when it finishes. If it reports no report file, search `Saved/Logs/<Project>.log` for the filter and related errors from this run.
4. **Report** a table of test name, result and the first error line. Give counts for passed, failed and not run. Use a fresh folder for each `--report`. Check the process exit code and the requested tests. Empty, partial, stale or unreadable results and abnormal editor exits cannot establish a pass.
5. **For failures:** fix the code, not the test, unless the test is wrong, and say which. If a test passes but has never failed (it was written after the code), say so.
