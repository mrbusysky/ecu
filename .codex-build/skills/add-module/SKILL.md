---
name: add-module
description: "Add a C++ module (Editor or Runtime) to an existing Unreal plugin, with the right type, loading phase and Build.cs dependencies."
---

# Add a module

Usage: `$ecu:add-module <PluginFolder or .uplugin> <ModuleName> [Type] [LoadingPhase]`

Request: the text given after the skill name

1. Read `<ecu>/.codex-build/skills/unreal-standards/references/plugin-structure.md` (module types, loading phases, dependency rules) and `modularity.md` in the same folder (when a new module is worth it).
   - Check there's a real reason for a new module: different load rules, reuse, heavy dependencies or build time. If there isn't, say so, and suggest a feature folder in an existing module instead.
2. Pick the type from what the module is for, and explain the choice in one line:
   - Editor tooling: `Editor`.
   - Types or logic the packaged game needs: `Runtime`.

   If the user's choice would put editor code in a `Runtime` module, or make a Runtime module depend on an Editor one, say so and propose a split.
3. Run `node "<ecu>/scripts/add-module.mjs" --plugin "<plugin>" --name <ModuleName> --type <Type> --phase <Phase> --author "<Author>"`. It writes the module's files and adds it to the `.uplugin`, and it refuses duplicates and existing files.
4. Wire it up:
   - Add the new module to the `Build.cs` dependencies of any module that uses it.
   - Put types other modules use in `Public/`, with the `<MODULENAME>_API` export macro.
5. Run `node "<ecu>/scripts/module-graph.mjs" --path "<plugin>"` and fix anything it reports: a Runtime module depending on an Editor one, or a cycle.
6. Build (`<ecu>/.codex-build/skills/build/SKILL.md`). A new module always needs a full build and never loads through Live Coding, so inside the editor the `ecu:build` skill hands it off.
7. Check that the starter test `<Plugin>.<Module>.Module.IsLoaded` passes (`<ecu>/.codex-build/skills/test/SKILL.md`).

---

**Using ECU in Codex:**

- `<ecu>` is the ECU plugin folder. The ECU session-start message gives its path. Without that message, it is three folders above this SKILL.md: the folder that holds `.codex-plugin/`, `scripts/` and `hooks/`.
- ECU's agents (`ue_build_resolver`, `ue_cpp_reviewer`, `ue_planner`, `ue_test_writer`) are Codex custom agents, added to a project by $ecu:install-agents. If one isn't installed, start a subagent with `<ecu>/.codex-build/agents/<agent>.md` as its instructions. If subagents aren't available, follow that file yourself, in a separate pass.
- When you start an ECU agent, put the ECU plugin folder's path in its task.
