---
description: Material plans only. LayoutExpressions refreshes and can lose preview edits. Recheck, get approval. Offline Sequencer/Movie Render Graph view checks. Preview/run Python asset audits, imports or renames. Prefer MCP.
argument-hint: "<editor task> [content folder] [preview or apply]"
---

# Run an editor batch

Requested task — `$ARGUMENTS`

For Geometry Scripting or `UDynamicMesh`, read `${ECU_ROOT}/skills/unreal-standards/references/geometry-script.md` directly. When Codex lists skills without paths, use `skills.read` with package `unreal-standards` and resource `references/geometry-script.md`. For C++ design or diagnosis, use supplied records only and stop before scans, editor discovery, Python, preview or changes. If unavailable, flag the gap and stop.

For Sequencer or Movie Render Graph diagnosis and proposed fixes, read `${ECU_ROOT}/skills/unreal-standards/references/sequencer.md` directly. Use supplied records only. Ask for missing view evidence and stop before discovery, Python, rendering or edits. If the guide is unavailable, report the gap and stop.

For requests to change a material layout or instance override, read the material guide linked below before answering. Use supplied evidence only. Return a read-only proposal. Never run the batch or prescribe a workaround.

- In UE 5.9 the Experimental `MaterialToolset.LayoutExpressions` dirties the asset and refreshes the editor itself. This can discard unsaved edits even if the package was clean. Stop the entire batch if an affected preview is pending or unknown. Explicitly hold both layout and override. Never suggest applying the override separately while blocked. Never tell the owner to apply, discard or save pending work. State that any future change needs fresh records after owner resolution, a new comparison and separate approval of the exact changes.
- List the proposed node coordinates against one saved revision. Compare expression identities, output indices and masks, destination inputs, parameter bindings and property roots. Even when refusing, show each supplied material property and its source output before and after, including unchanged connections. Mark missing endpoints unknown. Reject any extra move from automatic layout. Keep disconnected expressions and usage flags unchanged.
- Limit the override to one `UMaterialInstanceConstant` and one scalar identified by name, association and index. Use only supplied asset identities. Compare the local override state and effective value against the inherited value. Check the parent, sibling and same-name parameters stay unchanged. Stop on ambiguous targeting or missing evidence.

For material inspection, including graph connections, instance overrides or unsaved previews, follow `${ECU_ROOT}/skills/unreal-standards/references/materials.md`. Reuse the guide if already loaded. Use supplied evidence only and stop before editor discovery, batch preview or Python. If the guide is unavailable, explain the gap and stop. For material-only questions, skip other guides and answer here.

For PCG graph diagnosis, use `${ECU_ROOT}/skills/unreal-standards/references/pcg.md` with supplied evidence only. Stop before discovery or Python batch preview. If unavailable, report the gap and stop.

For imports, follow **Import verification** in the Python guide below. Keep the source files, destination packages and unchanged neighbors in the comparison.

Start in **preview**. A request to build an ECU skill or to explain a workflow does not authorize acting on a project.

During previews and diagnosis, never switch maps, reload the current map, create a level or save. Read `${ECU_ROOT}/skills/unreal-standards/references/python.md` and `${ECU_ROOT}/skills/unreal-mcp/SKILL.md`. When reporting unsaved map edits (including external packages) or reviewing a requested level switch, reload or creation, follow **Level transitions** in the Python guide. Apply the same checks before acting. If the guide or protection is unavailable, stop. Do not use the batch fallback below.

1. Identify the requested result, content root and selected assets. For gameplay or packaged execution, stop the Python path and plan C++ instead. Prefer an existing focused MCP tool. Use `/ecu:add-commandlet` for a repeatable headless task.
2. Inspect the actual editor capabilities. If Python or the required tool is unavailable, report the missing prerequisite and offer the native editor route or a reviewed script for later. Never enable a plugin, restart the editor or install packages implicitly.
3. Build a read-only inventory using asset metadata. Normalize package paths, verify folder boundaries and exclude everything outside the agreed scope. Present a stable table of original path, proposed result, reason and conflict. Include counts and a sample for large batches. A report-only task ends here.
4. Before applying, show which operations support undo, which need a backup and which packages would be saved. Obtain approval for the exact changes and any saves. Recheck every selected row before the first write. If a source, destination or dependency changed since preview, stop and refresh the plan. An occupied destination with matching values alone cannot establish a completed save.
5. Execute only the approved, conflict-free rows in bounded batches on the editor thread. Check each result. On cancellation or partial failure stop further writes, preserve the successful list and report remaining work. Never retry the full batch blindly.
6. Query the editor again. Compare actual results with the plan, check references, report dirty packages and repeat the preview. Previously completed changes should disappear. List unresolved conflicts, failed items and recovery steps. Never claim an edit based on script output alone.

Example — `/ecu:editor-script preview Static Mesh names under /Game/Props`. The first response is a proposed rename table and has zero writes.
