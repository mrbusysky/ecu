---
description: Add a settings page for an Unreal editor plugin under Project Settings > Plugins (a UDeveloperSettings class), per user or shared with the team.
argument-hint: "<what the settings control>"
---

# Add a settings page

Request: `$ARGUMENTS`

1. Find the plugin's Editor module, or its Runtime module if the game reads the settings (run `node "${CLAUDE_PLUGIN_ROOT}/scripts/ue-env.mjs"` and look under `Plugins/`). Read the "Settings page" section of `${CLAUDE_PLUGIN_ROOT}/skills/unreal-standards/references/editor-extensions.md`.
2. **Ask who each setting belongs to**, because it decides where it's saved:
   - **Per person** (`config = EditorPerProjectUserSettings`): saved under `Saved/`, never committed. For preferences such as "show a summary when done".
   - **Shared with the team** (`config = Editor, defaultconfig`): saved in `Config/DefaultEditor.ini`, committed. For rules everyone must follow.

   Never put secrets in either.
3. **Tests first** (`ecu:ue-test-writer`): the code that reads each setting behaves correctly with its default and with a changed value. Change values on a test copy, never on the real defaults.
4. Write the code:
   - `U<Plugin>Settings final : public UDeveloperSettings`, in the feature's folder, with `GetCategoryName()` returning `"Plugins"` and a `DisplayName` in `meta`.
   - Each setting is a `UPROPERTY(config, EditAnywhere, Category = "...")` with a default member initializer, a JavaDoc comment (it becomes the tooltip), and `ClampMin`/`ClampMax` meta for numbers.
   - Read settings with `GetDefault<U<Plugin>Settings>()`, in the logic class that uses them, not in widgets.
5. Dependency: `DeveloperSettings` in `Build.cs`.
6. Build (`${CLAUDE_PLUGIN_ROOT}/skills/build/SKILL.md`). A new class needs a full build: from a terminal or, inside the editor, as a handoff.
7. Check through the Unreal MCP (`${CLAUDE_PLUGIN_ROOT}/skills/unreal-mcp/SKILL.md`): the page appears under **Project Settings > Plugins**, the defaults show, the tests pass, and the log is clean.
