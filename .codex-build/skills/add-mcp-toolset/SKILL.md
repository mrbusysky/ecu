---
name: add-mcp-toolset
description: "Add an Unreal MCP toolset to a plugin so agents (in the Unreal Assistant panel or a terminal) can call its features as tools - use a C++ Toolset Registry class by default or a verified Python toolset for editor-only automation."
---

# Add an MCP toolset

Usage: `$ecu:add-mcp-toolset <what agents should be able to do with the plugin>`

Request: the text given after the skill name

1. Read the "MCP toolset" section of `<ecu>/.codex-build/skills/unreal-standards/references/editor-extensions.md`, and `security.md` in the same folder. If the engine source is available (`engineDir` from `node "<ecu>/scripts/ue-env.mjs"`), grep `Engine/Plugins/Experimental/ToolsetRegistry` for `UToolsetDefinition` and `RegisterToolsetClass`, and follow what your engine version has.
2. **Check it's needed.** Agents can already use the shipped toolsets (find them with `list_toolsets`) and editor Python. Add a toolset when the plugin's own features should be callable, with a clear, safe interface.
3. **Design the tools with the user**, in a short list. For each tool:
   - its name (a verb, such as `FindOversizedTextures`);
   - its parameters;
   - what it returns;
   - its access mode: `Read`, `Write` or `Execute`.

   Prefer a few small, focused tools to one tool with many modes. Tools that delete, overwrite or save are `Write`, and say so in their description.
   For a one-off batch use `$ecu:editor-script`. For a reusable editor-only Python toolset, follow the registration, testing and cleanup steps in `<ecu>/.codex-build/skills/unreal-standards/references/python.md` and finish with step 10. Use steps 4–9 for the default C++ implementation.
4. **Where it goes:** a separate Editor module, such as `<Plugin>Toolsets`, that depends on the plugin's logic module, added with `<ecu>/.codex-build/skills/add-module/SKILL.md`. The tools call the plugin's existing logic classes. They don't duplicate logic.
5. **Tests first** (`ue_test_writer`): call each static tool function directly, with good and bad inputs. Check that errors are clear.
6. Write the code:
   - `U<Name>Toolset final : public UToolsetDefinition`, marked `UCLASS(BlueprintType, Hidden)`.
   - Each tool is a `static` `UFUNCTION(meta = (AICallable, AIAccessMode = "..."), Category = "...")`, with a JavaDoc comment for the tool and each parameter: this is what the agent reads.
   - Inputs are validated: paths must be inside `/Game` or the plugin's content, sizes and counts within limits. Write tools use `FScopedTransaction` and `Modify()`. No shell commands built from parameters.
   - Failures call `UE::ToolsetRegistry::RaiseScriptError(...)` with a message that says what to do next.
   - Register in `StartupModule` with `UToolsetRegistry::RegisterToolsetClass(...)`, and unregister in `ShutdownModule` with `UToolsetRegistry::UnregisterToolsetClass(...)`, both only when `UToolsetRegistry::IsAvailable()`. Use the `PostEngineInit` loading phase, or `FCoreDelegates::OnPostEngineInit`, if the registry isn't ready yet.
7. Dependencies: `ToolsetRegistry` in `Build.cs`, and `ToolsetRegistry` in the `.uplugin` `Plugins` list. Run `node "<ecu>/scripts/module-graph.mjs" --path "<pluginDir>"`.
8. Build (`<ecu>/.codex-build/skills/build/SKILL.md`). New `UFUNCTION`s always need a full build and an editor restart, so inside the editor this is a handoff.
9. After the editor restarts:
   - run `ModelContextProtocol.RefreshTools` in the editor console if the tools don't show;
   - find the toolset with `list_toolsets`;
   - read its schema with `describe_tools`;
   - call one `Read` tool on a test folder;
   - check `LogToolsetRegistry` for warnings.
10. Report: the toolset name, each tool with its access mode, and how an agent finds it.

---

**Using ECU in Codex:**

- `<ecu>` is the ECU plugin folder. The ECU session-start message gives its path. Without that message, it is three folders above this SKILL.md: the folder that holds `.codex-plugin/`, `scripts/` and `hooks/`.
- ECU's agents (`ue_build_resolver`, `ue_cpp_reviewer`, `ue_planner`, `ue_test_writer`) are Codex custom agents, added to a project by $ecu:install-agents. If one isn't installed, start a subagent with `<ecu>/.codex-build/agents/<agent>.md` as its instructions. If subagents aren't available, follow that file yourself, in a separate pass.
- When you start an ECU agent, put the ECU plugin folder's path in its task.
