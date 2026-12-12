---
description: Customize how a class or struct appears in the Unreal Editor's Details panel (custom rows, buttons, grouped or hidden properties) from an editor plugin.
argument-hint: "<ClassOrStruct> [what should change in the Details panel]"
---

# Add a Details panel customization

Request: `$ARGUMENTS`

1. Find the type and the plugin's Editor module. A customization always lives in an **Editor** module, even when the type is in a Runtime module.
2. Read the "Details panel customization" section of `${CLAUDE_PLUGIN_ROOT}/skills/unreal-standards/references/editor-extensions.md`.
3. Choose the kind:
   - A `UCLASS` (an asset, actor or settings object): `IDetailCustomization`, registered with `RegisterCustomClassLayout`.
   - A `USTRUCT` used as a property: `IPropertyTypeCustomization`, registered with `RegisterCustomPropertyTypeLayout`.
4. Check whether plain `UPROPERTY` metadata does the job first: `meta = (EditCondition = "bUseX", ClampMin = "0", DisplayName = "...")`, `Category`, `AdvancedDisplay`. If it does, use metadata instead. It's simpler and needs no editor code.
5. **Tests first** (`ecu:ue-test-writer`): test any logic behind buttons or computed values directly. The layout itself is checked in the editor in step 8.
6. Write the code:
   - `F<Type>Details` with a static `MakeInstance()`.
   - Hide or reorder properties with `DetailBuilder.HideProperty`, `EditCategory`, and `AddCustomRow` + `WholeRowContent()` / `NameContent()` + `ValueContent()`.
   - Buttons that change objects use `FScopedTransaction` + `Modify()`, and capture `TWeakObjectPtr`s.
   - Register in `StartupModule`, storing the type's `FName` in a member. Call `NotifyCustomizationModuleChanged()`. Unregister in `ShutdownModule`, guarded by `IsModuleLoaded("PropertyEditor")`.
7. Dependencies: `PropertyEditor`, `Slate` and `SlateCore`, plus the module that defines the type.
8. Build (`${CLAUDE_PLUGIN_ROOT}/skills/build/SKILL.md`); it picks Live Coding, a full build or, inside the editor, a handoff. Then, through the Unreal MCP:
   - select or open an object of that type (ask before creating anything in the user's content; prefer a temporary asset or test map);
   - use Slate inspection to confirm the custom rows appear;
   - run the tests;
   - scan the log.
