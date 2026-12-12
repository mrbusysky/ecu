---
name: test
description: "Run a plugin's Unreal automation tests - in the open editor through the Unreal MCP, or headless with UnrealEditor-Cmd - and report each result."
---

# Run automation tests

Usage: `$ecu:test [test filter, e.g. MyTool or MyTool.Editor.Naming]`

Filter: the text given after the skill name. If it's empty, use the plugin's name, from the plugin you're working on or the only plugin under `Plugins/`.

1. Run `node "<ecu>/scripts/ue-env.mjs"`. Read the "Running them" section of `<ecu>/.codex-build/skills/unreal-standards/references/build-and-test.md`.
2. **Editor open (the MCP answers):** use the automation-test toolset through the Unreal MCP (`<ecu>/.codex-build/skills/unreal-mcp/SKILL.md`). Run only the filter, and keep each call short.
3. **Editor closed:** run `node "<ecu>/scripts/run-tests.mjs" --filter <filter>`. It runs the editor headless, waits, and prints JSON with each test's state and first error. Run it in the background (a run can take many minutes) and read its output when it finishes. If it reports no report file, read `Saved/Logs/<Project>.log`.
4. **Report** a table of test name, result and the first error line. Give counts for passed, failed and not run. Use a fresh folder for each `--report`. Check the process exit code and the requested tests. Empty, partial, stale or unreadable results and abnormal editor exits cannot establish a pass.
5. **For failures:** fix the code, not the test, unless the test is wrong, and say which. If a test passes but has never failed (it was written after the code), say so.

---

**Using ECU in Codex:**

- `<ecu>` is the ECU plugin folder. The ECU session-start message gives its path. Without that message, it is three folders above this SKILL.md: the folder that holds `.codex-plugin/`, `scripts/` and `hooks/`.
- ECU's agents (`ue_build_resolver`, `ue_cpp_reviewer`, `ue_planner`, `ue_test_writer`) are Codex custom agents, added to a project by $ecu:install-agents. If one isn't installed, start a subagent with `<ecu>/.codex-build/agents/<agent>.md` as its instructions. If subagents aren't available, follow that file yourself, in a separate pass.
- When you start an ECU agent, put the ECU plugin folder's path in its task.
