---
name: new-editor-plugin
description: Create a new Unreal Engine editor plugin in the current project - plan, scaffold, tests first, first feature, build, check it in the running editor through the Unreal MCP, and review. Use when asked to make a new Unreal editor plugin or editor tool.
---

# New editor plugin

Usage: `$ecu:new-editor-plugin <PluginName> [what the tool should do]`

Request: the text given after the skill name

Make a task list of these steps, and tick them off as you go.

## 1. Look before building

- Run `node "<ecu>/scripts/ue-env.mjs"`. Stop and explain if there is no `.uproject`. Note `problem` if the engine wasn't found, because you can still write code but can't build yet.
- Read `<ecu>/.codex-build/skills/unreal-standards/SKILL.md`, then `references/plugin-structure.md`, `references/modularity.md` and `references/editor-extensions.md`.
- Check what already exists:
  - the project's `Plugins/`;
  - the engine's `Engine/Plugins/` (for example, an engine plugin may already do this);
  - whether a few Unreal MCP calls would meet a one-off need without a plugin.

  If they would, say so and ask before building a plugin.
- If no name was given, propose one (PascalCase, letters and digits, for example `AssetAuditor`) and ask. Ask also what the tool should do, if that's missing.

## 2. Plan

Follow the `ecu:plan` skill (`<ecu>/.codex-build/skills/plan/SKILL.md`), which uses the `ue_planner` agent. Give it the request, the `ue-env` output and anything found in step 1. Show the user the plan:

- modules, their types and what each depends on;
- feature folders and classes, each with one job;
- entry points (a menu, toolbar button, tab or details panel);
- the tests;
- how it will be checked in the editor.

For anything more than a single menu action, **wait for the user's OK**.

## 3. Scaffold

1. Get the author name from `git config user.name`, or ask.
2. Dry run: `node "<ecu>/scripts/scaffold-plugin.mjs" --project "<projectDir>" --name <PluginName> --author "<Author>" --dry-run`.
3. Then run it without `--dry-run`. It refuses to overwrite anything. If the plugin folder already exists, stop and ask.
4. For a Runtime module, run `node "<ecu>/scripts/add-module.mjs" --plugin "<pluginDir>" --name <Name>Core --type Runtime`.

## 4. Tests first

Use the `ue_test_writer` agent to write automation tests for the planned behavior (named `<PluginName>.<Module>.<Feature>.<Behavior>`). Each test must fail or not compile yet, which is expected.

## 5. Build the feature

- Follow the matching pattern in `editor-extensions.md`. For menu buttons, tabs and details panels, the `ecu:add-menu-button`, `ecu:add-editor-tab` and `ecu:add-details-customization` skills have the step-by-step versions.
- Add every module you use to `Build.cs`, and any plugin you depend on to the `.uplugin` `Plugins` list.
- Keep logic in plain classes or a subsystem that the tests can call. Keep widgets thin.
- Put files in feature folders (`Private/<Feature>/`), one main type per file. No `Utils` or `Helpers` grab-bags.
- Run `node "<ecu>/scripts/module-graph.mjs" --path "<pluginDir>"` after changing any `Build.cs` or the `.uplugin`.

## 6. Build

Follow `<ecu>/.codex-build/skills/build/SKILL.md`. A new plugin always needs a full build, which can't run while the editor has it open:

- **From a terminal:** ask the user before closing the editor, then build.
- **Inside the editor** (`inEditor: true`): finish the code, tests and review first, then hand the build off as the `ecu:build` skill says. The in-editor checks (step 7) run in the next session, after the user rebuilds and reopens the editor.

## 7. Check it in the editor

Follow the "Standard checks after a change" in `<ecu>/.codex-build/skills/unreal-mcp/SKILL.md`: the plugin loaded, the UI exists, the tests pass, and the log is clean. If the MCP isn't reachable, run the tests headless (see the `ecu:test` skill), and list the UI checks as not done.

## 8. Review

Follow `<ecu>/.codex-build/skills/review/SKILL.md`. Fix every CRITICAL and HIGH finding, rebuild, and re-check.

## 9. Report

Report briefly:

- what was created (folders, modules, classes);
- how the user opens the tool;
- test results;
- what was checked in the editor and what wasn't;
- anything left to decide.

Don't commit unless asked. If asked, follow `<ecu>/.codex-build/skills/unreal-standards/references/git-workflow.md`, with a message such as `feat: add AssetAuditor editor plugin`.

---

**Using ECU in Codex:**

- `<ecu>` is the ECU plugin folder. The ECU session-start message gives its path. Without that message, it is three folders above this SKILL.md: the folder that holds `.codex-plugin/`, `scripts/` and `hooks/`.
- ECU's agents (`ue_build_resolver`, `ue_cpp_reviewer`, `ue_planner`, `ue_test_writer`) are Codex custom agents, added to a project by $ecu:install-agents. If one isn't installed, start a subagent with `<ecu>/.codex-build/agents/<agent>.md` as its instructions. If subagents aren't available, follow that file yourself, in a separate pass.
- When you start an ECU agent, put the ECU plugin folder's path in its task.
