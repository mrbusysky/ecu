---
description: Create a new Unreal Engine editor plugin in the current project - plan, scaffold, tests first, first feature, build, check it in the running editor through the Unreal MCP, and review. Use when asked to make a new Unreal editor plugin or editor tool.
argument-hint: "<PluginName> [what the tool should do]"
---

# New editor plugin

Request: `$ARGUMENTS`

Make a task list of these steps, and tick them off as you go.

## 1. Look before building

- Reuse current project details or run `node "${ECU_ROOT}/scripts/ue-env.mjs"`. Stop and explain if there is no `.uproject`. Note `problem` if the engine wasn't found, because you can still write code but can't build yet.
- **Core reading** — `${ECU_ROOT}/skills/unreal-standards/SKILL.md` and `${ECU_ROOT}/skills/unreal-standards/references/plugin-structure.md`. Use only the matching sections of `modularity.md` and `editor-extensions.md` when designing the layout and building the feature.
- Check what already exists:
  - the project's `Plugins/`;
  - the engine's `Engine/Plugins/` (for example, an engine plugin may already do this);
  - whether a few Unreal MCP calls would meet a one-off need without a plugin.

  If they would, say so and ask before building a plugin.
- If no name was given, propose one (PascalCase, letters and digits, for example `AssetAuditor`) and ask. Ask also what the tool should do, if that's missing.

## 2. Plan

Use only the planning steps of the plan skill (`${ECU_ROOT}/skills/plan/SKILL.md`), which uses the `ecu:ue-planner` agent. Give it the request, the `ue-env` output and anything found in step 1. Show the user the plan:

- modules, their types and what each depends on;
- feature folders and classes, each with one job;
- entry points (a menu, toolbar button, tab or details panel);
- the tests;
- how it will be checked in the editor.

For anything more than a single menu action, wait for approval before scaffolding. Do not ask again for an unchanged, approved plan.

## 3. Scaffold

1. Get the author name from `git config user.name`, or ask.
2. Dry run: `node "${ECU_ROOT}/scripts/scaffold-plugin.mjs" --project "<projectDir>" --name <PluginName> --author "<Author>" --dry-run`.
3. Then run it without `--dry-run`. It refuses to overwrite anything. If the plugin folder already exists, stop and ask.
4. For a Runtime module, run `node "${ECU_ROOT}/scripts/add-module.mjs" --plugin "<pluginDir>" --name <Name>Core --type Runtime`.

## 4. Tests first

Use the `ecu:ue-test-writer` agent to write automation tests for the planned behavior (named `<PluginName>.<Module>.<Feature>.<Behavior>`). Each test must fail or not compile yet, which is expected.

## 5. Build the feature

- Follow the matching pattern in `editor-extensions.md`. For menu buttons, tabs and details panels, use only design and implementation steps from the `add-menu-button`, `add-editor-tab` and `add-details-customization` skills. This workflow owns planning, tests, build, verification and review. Pass the target module and completed steps along.
- Add every module you use to `Build.cs`, and any plugin you depend on to the `.uplugin` `Plugins` list.
- Keep logic in plain classes or a subsystem that the tests can call. Keep widgets thin.
- Put files in feature folders (`Private/<Feature>/`), one main type per file. No `Utils` or `Helpers` grab-bags.
- Run `node "${ECU_ROOT}/scripts/module-graph.mjs" --path "<pluginDir>"` once after the last `Build.cs` or `.uplugin` change.

## 6. Build

Follow `${ECU_ROOT}/skills/build/SKILL.md`. A new plugin always needs a full build, which can't run while the editor has it open:

- **From a terminal:** ask the user before closing the editor, then build.
- **Inside the editor** (`inEditor: true`): finish writing tests and code, then perform step 8 as a pre-build review. Include its pending verification in a single build handoff. The in-editor checks (step 7) run in the next session, after the user rebuilds and reopens the editor.

## 7. Check it in the editor

Follow the "Standard checks after a change" in `${ECU_ROOT}/skills/unreal-mcp/SKILL.md`: the plugin loaded, the UI exists, the tests pass, and the log is clean. If MCP is unavailable, mark the UI checks unverified. Run the test skill headless only when the editor is closed.

## 8. Review

Follow `${ECU_ROOT}/skills/review/SKILL.md`. Supply verification results from steps 6–7. Let review handle fixes and affected rechecks. If review ran before handoff, repeat it only for subsequent changes.

## 9. Report

Report briefly:

- what was created (folders, modules, classes);
- how the user opens the tool;
- test results;
- what was checked in the editor and what wasn't;
- anything left to decide.

Don't commit unless asked. If asked, follow `${ECU_ROOT}/skills/unreal-standards/references/git-workflow.md`, with a message such as `feat: add AssetAuditor editor plugin`.
