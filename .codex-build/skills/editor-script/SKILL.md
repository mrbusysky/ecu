---
name: editor-script
description: "Preview and run a scoped editor-only Python batch in Unreal Editor for asset audits, imports, naming or repetitive content work. Use an existing MCP tool first when it covers the operation. Keep runtime gameplay in C++."
---

# Run an editor batch

Usage: `$ecu:editor-script <editor task> [content folder] [preview or apply]`

Requested task — the text given after the skill name

Read `<ecu>/.codex-build/skills/unreal-standards/references/python.md` and `<ecu>/.codex-build/skills/unreal-mcp/SKILL.md`. Start in **preview**. A request to build an ECU skill or to explain a workflow does not authorize acting on a project.

1. Identify the requested result, content root and selected assets. For gameplay or packaged execution, stop the Python path and plan C++ instead. Prefer an existing focused MCP tool. Use `$ecu:add-commandlet` for a repeatable headless task.
2. Inspect the actual editor capabilities. If Python or the required tool is unavailable, report the missing prerequisite and offer the native editor route or a reviewed script for later. Never enable a plugin, restart the editor or install packages implicitly.
3. Build a read-only inventory using asset metadata. Normalize package paths, verify folder boundaries and exclude everything outside the agreed scope. Present a stable table of original path, proposed result, reason and conflict. Include counts and a sample for large batches. A report-only task ends here.
4. Before applying, show which operations support undo, which need a backup and which packages would be saved. Obtain approval for the exact changes and any saves. If targets or destinations changed since preview, stop and refresh the plan.
5. Execute only the approved, conflict-free rows in bounded batches on the editor thread. Check each result. On cancellation or partial failure stop further writes, preserve the successful list and report remaining work. Never retry the full batch blindly.
6. Query the editor again. Compare actual results with the plan, check references, report dirty packages and repeat the preview. Previously completed changes should disappear. List unresolved conflicts, failed items and recovery steps. Never claim an edit based on script output alone.

Example — `$ecu:editor-script preview Static Mesh names under /Game/Props`. The first response is a proposed rename table and has zero writes.

---

**Using ECU in Codex:**

- `<ecu>` is the ECU plugin folder. The ECU session-start message gives its path. Without that message, it is three folders above this SKILL.md: the folder that holds `.codex-plugin/`, `scripts/` and `hooks/`.
- ECU's agents (`ue_build_resolver`, `ue_cpp_reviewer`, `ue_planner`, `ue_test_writer`) are Codex custom agents, added to a project by $ecu:install-agents. If one isn't installed, start a subagent with `<ecu>/.codex-build/agents/<agent>.md` as its instructions. If subagents aren't available, follow that file yourself, in a separate pass.
- When you start an ECU agent, put the ECU plugin folder's path in its task.
