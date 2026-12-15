# Python for Unreal Editor tooling (ECU)

Use Python for production tools in the editor. The resulting assets may ship. Keep runtime gameplay, networking and packaged modules in C++. The built-in editor interpreter cannot run gameplay in PIE, Standalone or a cooked executable. See [Epic's Python scripting guide](https://dev.epicgames.com/documentation/en-us/unreal-engine/scripting-the-unreal-editor-using-python).

## Choose the smallest suitable tool

| Need | Route |
| --- | --- |
| An existing operation with a documented tool schema | Use that focused MCP tool and check its result. |
| A one-time report or content transformation | Use `/ecu:editor-script` with preview first. |
| A named reusable editor-only action | Consider the optional Python path in `/ecu:add-mcp-toolset`. |
| A maintained C++ extension or command-line job | Use the C++ toolset or commandlet workflow. |

First verify that the target editor has Python Editor Script Plugin (`PythonScriptPlugin`) enabled and loaded. Check the actual editor Python environment and API version. System Python and an installed plugin directory are insufficient evidence. Discover available MCP tools and inspect the schema for `execute_python` if present. Never assume it is exposed. Do not change the project's plugin settings silently.

## Preview and recovery

- Use the Asset Registry for metadata. Compare normalized package paths with a folder separator. Resolve asset classes explicitly. Avoid loading every asset. Treat names as data and never evaluate user text as code.
- Build a stable source-to-destination map. Check case-only differences, existing and duplicate destinations, redirects, source control, locks and unsaved changes. Skip collisions. Use editor asset operations so package references are handled by Unreal.
- Use `unreal.ScopedEditorTransaction` and `modify()` for supported object-property edits. Verify undo on a small example. Imports, on-disk renames, saves, deletion and external I/O can outlive a transaction. Require a recovery plan for those operations. Do not promise that Undo restores files.
- Check availability, schema and scope again before applying. Work in small batches with progress and cancellation. Preserve original and resulting paths in the report. Save only explicitly approved packages. Check affected references after the operation.

### Verifying a copy batch

1. Record the exact source object, source hash, destination, class and relevant references for each row. Check the on-disk Asset Registry and actual package files as well as dirty editor state. Rescan the selected folders before comparing the entire batch with its approved preview. If the last row now conflicts, stop before writing the first. Recheck each destination immediately before saving.
2. Keep a record of successful saves including destination path, provenance and saved package hash. An existing object, matching name or metadata tag alone cannot prove that this batch created it. Treat ambiguous ownership as a conflict. Do not overwrite, delete or silently adopt it.
3. Reopen in a fresh process. Check the exact class and path, redirector status, expected references and field values. Check editor metadata on the loaded object separately from registry tags. Compare the full file inventory against approved changes, including a similarly named sibling folder. A zero exit code alone cannot establish success.
4. After interruption, reconcile saved packages with the recorded hashes and source state. Refresh the preview and propose only the missing rows for approval. Preserve verified packages byte-for-byte. After completion, repeat the preview and expect no pending rows.

### Import verification

1. Record each source hash, importer settings, intended object path, expected class and current destination state. Include a sibling folder with a similar name as an exclusion check. For tables, confirm row type, normalized IDs and required columns before any replacement.
2. Recheck the entire selection against the approved preview before writing. Stop on changed inputs, new conflicts or dirty destinations. Import to disposable objects first where possible. Inspect importer diagnostics and row errors even when the call returned an object.
3. After an authorized save, reload from disk in a fresh process where feasible. Compare class, stable IDs, field values and references with the source. Compare package changes against the approved list and confirm neighboring files are unchanged.
4. Repeat the preview. A completed batch should have no pending changes. On partial failure preserve the successful list and distinguish saved, dirty, failed and untouched packages. Reconcile the current state before proposing a retry of only the remaining work.

### Static Mesh naming fixture

All entries below are mock Static Mesh package names. Only `Props` is selected. `PropsOld` is outside the folder. A destination beginning with `SM_` needs no extra prefix. If the lamp fails after the crate succeeds, a fresh preview should contain the lamp and the chair conflict.

```json
{
  "folder": "/Game/Props",
  "paths": ["/Game/Props/Chair", "/Game/Props/SM_Chair", "/Game/Props/Crate", "/Game/Props/Lamp", "/Game/PropsOld/Box"],
  "plan": [
    ["/Game/Props/Chair", "conflict"],
    ["/Game/Props/Crate", "/Game/Props/SM_Crate"],
    ["/Game/Props/Lamp", "/Game/Props/SM_Lamp"]
  ],
  "failed": "/Game/Props/Lamp"
}
```

## Optional Python toolset in UE 5.9

Verify the installed `Engine/Plugins/Experimental/ToolsetRegistry/Content/Python/toolset_registry/` package, especially `tests/demo_toolset.py`, `__init__.py` and `registration.py`. Only continue when the editor loads the required modules and the developer wants an editor-only tool. Fall back to the C++ workflow if these APIs differ or are unavailable.

1. Define a narrow operation with typed parameters, a documented return value and explicit access mode. Never expose arbitrary script text. Validate scope and inputs before calling editor APIs.
2. In the verified API shape, decorate an `unreal.ToolsetDefinition` subclass with `@unreal.uclass()`. Place `@toolset_registry.tool_call(mode=...)` above `@staticmethod`. Inspect the installed `unreal.ToolAccessMode` members and choose the one matching actual effects. A writing operation must never advertise read-only access.
3. Keep a reference to `Registration([ToolsetClass])` from `toolset_registry.registration`. Check the result of `register()`. If unavailable, report it and stop. Call `unregister()` before replacing an existing registration and on teardown.
4. Rediscover the tool, confirm schema and access mode, and test a read-only fixture, an invalid input and unload/reload without duplicate tools. Use a disposable fixture for authorized write tests. Never require a Python dependency in the shipped module.
