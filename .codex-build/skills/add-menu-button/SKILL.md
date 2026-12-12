---
name: add-menu-button
description: Add a menu entry or toolbar button to the Unreal Editor (Tools menu, level editor toolbar, Content Browser right-click menu) that runs an action from an editor plugin.
---

# Add a menu entry or toolbar button

Usage: `$ecu:add-menu-button <where: tools-menu | toolbar | asset-menu | folder-menu> <label> [what it does]`

Request: the text given after the skill name

1. **Find the target.** Run `node "<ecu>/scripts/ue-env.mjs"`, and find the plugin's Editor module (one with `"Type": "Editor"` in its `.uplugin`). If there is none, offer the `ecu:add-module` skill or the `ecu:new-editor-plugin` skill.
2. **Read** the "Menu entry" and "Toolbar button" sections of `<ecu>/.codex-build/skills/unreal-standards/references/editor-extensions.md`.
3. **Pick the menu name.**
   - Tools menu: `LevelEditor.MainMenu.Tools`
   - Level toolbar: `LevelEditor.LevelEditorToolBar.PlayToolBar`, section `PluginTools`
   - Asset right-click: `ContentBrowser.AssetContextMenu`
   - Folder right-click: `ContentBrowser.FolderContextMenu`

   For any other place, find the real name with the MCP's Slate inspection, rather than guessing.
4. **Test first.** Put the action's logic in a plain function or subsystem method, and write an automation test for it (`ue_test_writer`). For a Content Browser action, the test passes in asset data rather than relying on the current selection.
5. **Register** in `RegisterMenus()`, called from `UToolMenus::RegisterStartupCallback`, inside an `FToolMenuOwnerScoped`. In `ShutdownModule`, call `UToolMenus::UnRegisterStartupCallback(this)` and `UToolMenus::UnregisterOwner(this)`.
   - Labels and tooltips are `LOCTEXT`.
   - The action is undoable when it changes anything (`FScopedTransaction` + `Modify()`).
   - It shows a notification when it finishes or fails.
6. **Dependencies.** Make sure `ToolMenus`, `Slate` and `SlateCore` are in `Build.cs`. For Content Browser menus, also add `ContentBrowser` and `ContentBrowserData`, and `AssetRegistry` if you query assets.
7. **Build** (`<ecu>/.codex-build/skills/build/SKILL.md`). New code in headers needs a full build, which the `ecu:build` skill runs from a terminal or hands off inside the editor.
8. **Check** through the Unreal MCP (`<ecu>/.codex-build/skills/unreal-mcp/SKILL.md`):
   - use Slate inspection to find the entry by its label;
   - run the tests;
   - scan the log.

   Only trigger the action itself through the MCP if it is harmless, or the user agrees.

---

**Using ECU in Codex:**

- `<ecu>` is the ECU plugin folder. The ECU session-start message gives its path. Without that message, it is three folders above this SKILL.md: the folder that holds `.codex-plugin/`, `scripts/` and `hooks/`.
- ECU's agents (`ue_build_resolver`, `ue_cpp_reviewer`, `ue_planner`, `ue_test_writer`) are Codex custom agents, added to a project by $ecu:install-agents. If one isn't installed, start a subagent with `<ecu>/.codex-build/agents/<agent>.md` as its instructions. If subagents aren't available, follow that file yourself, in a separate pass.
- When you start an ECU agent, put the ECU plugin folder's path in its task.
