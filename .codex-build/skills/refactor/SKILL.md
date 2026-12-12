---
name: refactor
description: "Restructure Unreal C++ without changing what it does - tests green first, small steps with a build and test after each, CoreRedirects for renamed reflected code, then review. Use for moving logic out of Actors or widgets, splitting files or functions, or renaming."
---

# Refactor (behavior stays the same)

Usage: `$ecu:refactor <what to restructure, and why>`

Goal: the text given after the skill name

1. **Plan it first.** Follow `<ecu>/.codex-build/skills/plan/SKILL.md`, and wait for the user's OK. The plan lists every rename and move.
2. **Get a safety net.**
   - Build, and run all of the plugin's tests. **They must pass before you start.** If some fail already, stop and report them, because a refactor can't be judged against a broken base.
   - If the code you will touch has no tests, add characterization tests that pin what it does today (`ue_test_writer`). See them pass.
3. **Check what depends on it.** Run `node "<ecu>/scripts/reflected-symbols.mjs" --path <module folder>`. For every reflected symbol you will rename, move or remove, note its "used outside C++" reasons:
   - **Saved in assets**, or **Blueprint**: renaming needs a CoreRedirect. Removing it needs proof that no asset uses it (see the `ecu:refactor-clean` skill).
   - **Config**: also update the matching `.ini` keys.
   - **Console command**: tell the user the command name changes.
   - **Delegate binding by name**: search the code for the old name in `AddDynamic`, `BindUFunction` and `FName` strings.
   **Inside the editor** (`inEditor: true` from `ue-env`): renames and moves of reflected code need full builds, and each full build is a handoff that ends the session. Suggest running the refactor from a terminal session. If the user stays in the panel, group the steps so one handoff covers them, and use Live Coding for steps that only change function bodies.
4. **Change in small steps.** One move or rename per step. After each step, build and run the tests. If a test fails, undo or fix that step before going on. Never change behavior and structure in the same step.
5. **Rename reflected code with its redirect, in the same step.** Assets loaded without the redirect lose their class or property values, and if they are then saved, that data is gone for good. So for each reflected rename or move:
   1. Get the redirect line, **before** any build, test run or editor launch:

      ```text
      node "<ecu>/scripts/core-redirect.mjs" --kind <kind> --module <Module> --old <Old> --new <New> [--owner <Class|Struct|Enum>] [--new-module <Module>] [--plugin <PluginName>]
      ```

   2. Ask the user where it goes:
      - the plugin's own `Config/Default<Plugin>.ini`, for code the plugin owns and shares with other projects; or
      - the project's `Config/DefaultEngine.ini`.

      Add it under `[CoreRedirects]`.
   3. Make the rename in code. Then build and run the tests.
   4. Open the editor, and check through the Unreal MCP that assets using the old name load without warnings, and that the log shows no redirect errors.
   5. **Don't save any assets until that check passes.** Tell the user the same.

   The kinds are `class`, `interface`, `struct`, `enum`, `enum-value`, `property` and `function`. For a dynamic delegate (kind `delegate` in the symbol list), there is no ready-made redirect. Ask the user before renaming it.
6. **Typical moves toward UE6-friendly code** (`<ecu>/.codex-build/skills/unreal-standards/references/ue6-readiness.md`):
   - Move computation out of Actors, Components and widgets into a namespace, an `F` class or a subsystem.
   - Leave the adapter calling the new code.
   - Point the tests at the new code.

   **Typical moves toward modular code** (`<ecu>/.codex-build/skills/unreal-standards/references/modularity.md`):
   - split a class that does several jobs;
   - break up `Utils`/`Helpers` files by what each piece does;
   - regroup files into feature folders;
   - break a module cycle by moving shared code down a layer, or by replacing one direction with a delegate or interface. Run `module-graph.mjs` before and after.
7. **Review** (`<ecu>/.codex-build/skills/review/SKILL.md`), and tell the reviewer that behavior must not change.
8. **Report:**
   - what moved where;
   - the redirects added;
   - the test results before and after (the same tests, all passing);
   - anything left for later.

   If asked to commit, use `refactor: <what changed>`.

---

**Using ECU in Codex:**

- `<ecu>` is the ECU plugin folder. The ECU session-start message gives its path. Without that message, it is three folders above this SKILL.md: the folder that holds `.codex-plugin/`, `scripts/` and `hooks/`.
- ECU's agents (`ue_build_resolver`, `ue_cpp_reviewer`, `ue_planner`, `ue_test_writer`) are Codex custom agents, added to a project by $ecu:install-agents. If one isn't installed, start a subagent with `<ecu>/.codex-build/agents/<agent>.md` as its instructions. If subagents aren't available, follow that file yourself, in a separate pass.
- When you start an ECU agent, put the ECU plugin folder's path in its task.
