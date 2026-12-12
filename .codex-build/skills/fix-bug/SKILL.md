---
name: fix-bug
description: "Fix a bug in Unreal C++ the safe way - reproduce it as a failing automation test first, make the smallest fix, prove the test passes and nothing else broke, then review."
---

# Fix a bug

Usage: `$ecu:fix-bug <what goes wrong, and how to make it happen>`

Bug: the text given after the skill name

1. **Understand it.** You need three things: what happens, what should happen, and the steps that make it happen. If the steps are missing, ask for them, or read the log (`Saved/Logs/<Project>.log`) and the code to work them out. Say clearly what you are assuming.
2. **Find the cause.** Read the code path. Use the Unreal MCP only to look at the editor (follow `<ecu>/.codex-build/skills/unreal-mcp/SKILL.md`), never to change content while investigating. State the cause in one or two sentences before writing any fix.
3. **Reproduce it as a test.** Use `ue_test_writer` to write an automation test that shows the bug: `<Plugin>.<Module>.<Feature>.<Bug>`.
   - Build, run it (`<ecu>/.codex-build/skills/test/SKILL.md`), and **see it fail for the reason you stated**.
   - If you can't make a test fail, say why, and agree another check with the user before fixing.
4. **Fix it.**
   - Make the smallest change that removes the cause, not the symptom. Don't refactor at the same time.
   - If the fix belongs in an Actor, Component or widget, check whether the logic should move into plain C++ (see `<ecu>/.codex-build/skills/unreal-standards/references/ue6-readiness.md`). If it should, suggest that as a separate refactor.
5. **Prove it.** Build, then run:
   - the new test, which must pass;
   - all of the plugin's tests (`<PluginName>.`), so nothing else broke.

   Then check the editor log for new errors.
6. **Review** (`<ecu>/.codex-build/skills/review/SKILL.md`), and fix any CRITICAL or HIGH findings.
7. **Report:**
   - the cause;
   - the fix (files and lines);
   - the test that now guards it;
   - anything related that you noticed but didn't change.

   If asked to commit, use `fix: <what was wrong>`.

---

**Using ECU in Codex:**

- `<ecu>` is the ECU plugin folder. The ECU session-start message gives its path. Without that message, it is three folders above this SKILL.md: the folder that holds `.codex-plugin/`, `scripts/` and `hooks/`.
- ECU's agents (`ue_build_resolver`, `ue_cpp_reviewer`, `ue_planner`, `ue_test_writer`) are Codex custom agents, added to a project by $ecu:install-agents. If one isn't installed, start a subagent with `<ecu>/.codex-build/agents/<agent>.md` as its instructions. If subagents aren't available, follow that file yourself, in a separate pass.
- When you start an ECU agent, put the ECU plugin folder's path in its task.
