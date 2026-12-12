---
name: add-details-customization
description: "Customize how a class or struct appears in the Unreal Editor's Details panel (custom rows, buttons, grouped or hidden properties) from an editor plugin."
---

# Add a Details panel customization

Usage: `$ecu:add-details-customization <ClassOrStruct> [what should change in the Details panel]`

Request: the text given after the skill name

1. Find the type and the plugin's Editor module. A customization always lives in an **Editor** module, even when the type is in a Runtime module.
2. Read the "Details panel customization" section of `<ecu>/.codex-build/skills/unreal-standards/references/editor-extensions.md`.
3. Choose the kind:
   - A `UCLASS` (an asset, actor or settings object): `IDetailCustomization`, registered with `RegisterCustomClassLayout`.
   - A `USTRUCT` used as a property: `IPropertyTypeCustomization`, registered with `RegisterCustomPropertyTypeLayout`.
4. Check whether plain `UPROPERTY` metadata does the job first: `meta = (EditCondition = "bUseX", ClampMin = "0", DisplayName = "...")`, `Category`, `AdvancedDisplay`. If it does, use metadata instead. It's simpler and needs no editor code.
5. **Tests first** (`ue_test_writer`): test any logic behind buttons or computed values directly. The layout itself is checked in the editor in step 8.
6. Write the code:
   - `F<Type>Details` with a static `MakeInstance()`.
   - Hide or reorder properties with `DetailBuilder.HideProperty`, `EditCategory`, and `AddCustomRow` + `WholeRowContent()` / `NameContent()` + `ValueContent()`.
   - Buttons that change objects use `FScopedTransaction` + `Modify()`, and capture `TWeakObjectPtr`s.
   - Register in `StartupModule`, storing the type's `FName` in a member. Call `NotifyCustomizationModuleChanged()`. Unregister in `ShutdownModule`, guarded by `IsModuleLoaded("PropertyEditor")`.
7. Dependencies: `PropertyEditor`, `Slate` and `SlateCore`, plus the module that defines the type.
8. Build (`<ecu>/.codex-build/skills/build/SKILL.md`); it picks Live Coding, a full build or, inside the editor, a handoff. Then, through the Unreal MCP:
   - select or open an object of that type (ask before creating anything in the user's content; prefer a temporary asset or test map);
   - use Slate inspection to confirm the custom rows appear;
   - run the tests;
   - scan the log.

---

**Using ECU in Codex:**

- `<ecu>` is the ECU plugin folder. The ECU session-start message gives its path. Without that message, it is three folders above this SKILL.md: the folder that holds `.codex-plugin/`, `scripts/` and `hooks/`.
- ECU's agents (`ue_build_resolver`, `ue_cpp_reviewer`, `ue_planner`, `ue_test_writer`) are Codex custom agents, added to a project by $ecu:install-agents. If one isn't installed, start a subagent with `<ecu>/.codex-build/agents/<agent>.md` as its instructions. If subagents aren't available, follow that file yourself, in a separate pass.
- When you start an ECU agent, put the ECU plugin folder's path in its task.
