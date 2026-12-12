---
name: review
description: "Independent review of Unreal C++ and plugin changes against the Unreal standards and security rules, with CRITICAL/HIGH/MEDIUM/LOW findings, then fix rounds until no CRITICAL or HIGH remain."
---

# Review

Usage: `$ecu:review [base branch or files to review]`

Scope: the text given after the skill name. If it's empty, review uncommitted changes plus commits not on the main branch.

1. Collect the change: `git diff` (and `git diff <base>...HEAD` if a base was given). Include the full text of new files.
2. Launch the `ue_cpp_reviewer` agent with:
   - the list of changed files;
   - the goal of the change in one or two sentences;
   - the plugin's `.uplugin` and `Build.cs` files;
   - the output of `node "<ecu>/scripts/module-graph.mjs" --path <projectDir>`, the module dependency check;
   - `engineDir` from `node "<ecu>/scripts/ue-env.mjs"`, so it can check engine headers. The reviewer has no shell.

   Don't pass your own opinion of the code, because the review must be independent.
3. If the change touches files, processes, network, the MCP server, Python execution, secrets or settings, ask the same agent for a separate security pass against `<ecu>/.codex-build/skills/unreal-standards/references/security.md`.
4. Fix every CRITICAL and HIGH finding, and the cheap MEDIUM ones. List LOW (style) findings for the user, but don't churn the code for them unless asked. If you disagree with a finding, say why, rather than ignoring it.
5. Rebuild and re-run the tests (`ecu:build` and `ecu:test` skills), then review again. Repeat until no CRITICAL or HIGH findings remain, for at most 3 rounds, then report what's left.
6. Report the findings table (severity · file:line · issue · fix · status) and the verdict: **APPROVE** (no CRITICAL or HIGH), **WARN** (HIGH remain) or **BLOCK** (CRITICAL remain).

---

**Using ECU in Codex:**

- `<ecu>` is the ECU plugin folder. The ECU session-start message gives its path. Without that message, it is three folders above this SKILL.md: the folder that holds `.codex-plugin/`, `scripts/` and `hooks/`.
- ECU's agents (`ue_build_resolver`, `ue_cpp_reviewer`, `ue_planner`, `ue_test_writer`) are Codex custom agents, added to a project by $ecu:install-agents. If one isn't installed, start a subagent with `<ecu>/.codex-build/agents/<agent>.md` as its instructions. If subagents aren't available, follow that file yourself, in a separate pass.
- When you start an ECU agent, put the ECU plugin folder's path in its task.
