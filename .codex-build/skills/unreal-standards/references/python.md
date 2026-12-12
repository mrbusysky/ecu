# Python for Unreal Editor tooling (ECU)

Use Python for production tools in the editor. The resulting assets may ship. Keep runtime gameplay, networking and packaged modules in C++. The built-in editor interpreter cannot run gameplay in PIE, Standalone or a cooked executable. See [Epic's Python scripting guide](https://dev.epicgames.com/documentation/en-us/unreal-engine/scripting-the-unreal-editor-using-python).

## Choose the smallest suitable tool

| Need | Route |
| --- | --- |
| An existing operation with a documented tool schema | Use that focused MCP tool and check its result. |
| A one-time report or content transformation | Use `$ecu:editor-script` with preview first. |
| A named reusable editor-only action | Consider the optional Python path in `$ecu:add-mcp-toolset`. |
| A maintained C++ extension or command-line job | Use the C++ toolset or commandlet workflow. |

First verify that the target editor has Python Editor Script Plugin (`PythonScriptPlugin`) enabled and loaded. Check the actual editor Python environment and API version. System Python and an installed plugin directory are insufficient evidence. Discover available MCP tools and inspect the schema for `execute_python` if present. Never assume it is exposed. Do not change the project's plugin settings silently.

## Preview and recovery

- Use the Asset Registry for metadata. Compare normalized package paths with a folder separator. Resolve asset classes explicitly. Avoid loading every asset. Treat names as data and never evaluate user text as code.
- Build a stable source-to-destination map. Check case-only differences, existing and duplicate destinations, redirects, source control, locks and unsaved changes. Skip collisions. Use editor asset operations so package references are handled by Unreal.
- Use `unreal.ScopedEditorTransaction` and `modify()` for supported object-property edits. Verify undo on a small example. Imports, on-disk renames, saves, deletion and external I/O can outlive a transaction. Require a recovery plan for those operations. Do not promise that Undo restores files.
- Check availability, schema and scope again before applying. Work in small batches with progress and cancellation. Preserve original and resulting paths in the report. Save only explicitly approved packages. Check affected references after the operation.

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
