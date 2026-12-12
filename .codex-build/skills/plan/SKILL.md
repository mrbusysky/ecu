---
name: plan
description: "Planning mode for Unreal C++ work - restate the request, check the project, list risks and write a step-by-step plan, then WAIT for the user's OK before touching any code. Use before any change bigger than a few lines, or when the user asks for a plan."
---

# Plan first

Usage: `$ecu:plan <what to build or change>`

Request: the text given after the skill name

Choose the workflow for each part of the request. Use `$ecu:add-backend-service` for durable shared state, `$ecu:editor-script` for a one-time editor batch, `$ecu:fix-crash` for crash evidence, `$ecu:profile` for measurements and `$ecu:upgrade-engine` for a version assessment. During planning only read their instructions. Keep the existing approval step.

**Do not edit, create or delete any project file until the user approves the plan.** Reading files and running read-only commands is fine. The one exception is saving the plan itself to `.agents/plans/` (step 5).

1. **Restate** the request in two or three sentences, in the user's terms. If something that changes the design is unclear, ask now. Ask a few short questions, not a list of twenty.
2. **Look at the project:**
   - Run `node "<ecu>/scripts/ue-env.mjs"`.
   - Read the code the change touches.
   - Run `node "<ecu>/scripts/module-graph.mjs" --path <projectDir>` to see the modules and how they depend on each other.
   - For anything that renames, moves or deletes reflected code, run `node "<ecu>/scripts/reflected-symbols.mjs" --path <folder>`. That shows what assets, config, console commands or Blueprints may depend on it.
3. **Plan** with the `ue_planner` agent. Give it the request, the `ue-env` output and what you found. For a small change, write the plan yourself, using the same headings.
4. **Show the plan:**
   - goal;
   - files to add or change, by feature folder;
   - the module layout: which module each piece goes in, any new module and why, and the dependencies (they only point one way);
   - classes, each with its one job, marked **adapter**, **logic** or **core**;
   - tests (names, and what each proves);
   - how it will be built and checked in the editor;
   - risks, including anything destructive, anything UE5-only, and any rename that needs a CoreRedirect;
   - numbered steps.

   Keep it to one screen where possible.
5. **Save it** to `<projectDir>/.agents/plans/<yyyy-mm-dd>-<short-name>.md`, so a later session can pick it up.
6. **Stop and ask:** "Go ahead with this plan?" Wait for the answer.
   - If the user wants changes, revise the plan and ask again.
   - Once they approve, follow the steps: tests first (`ue_test_writer`), then code, `build`, `test` and `review`. Tick each step off in the saved plan as you go.

---

**Using ECU in Codex:**

- `<ecu>` is the ECU plugin folder. The ECU session-start message gives its path. Without that message, it is three folders above this SKILL.md: the folder that holds `.codex-plugin/`, `scripts/` and `hooks/`.
- ECU's agents (`ue_build_resolver`, `ue_cpp_reviewer`, `ue_planner`, `ue_test_writer`) are Codex custom agents, added to a project by $ecu:install-agents. If one isn't installed, start a subagent with `<ecu>/.codex-build/agents/<agent>.md` as its instructions. If subagents aren't available, follow that file yourself, in a separate pass.
- When you start an ECU agent, put the ECU plugin folder's path in its task.
