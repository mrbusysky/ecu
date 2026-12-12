---
name: upgrade-engine
description: Assess an Unreal Engine version upgrade, inventory compatibility risks and prepare a staged migration and rollback plan. Read-only by default.
---

# Assess an engine upgrade

Usage: `$ecu:upgrade-engine <current version> to <target version> [platforms]`

Requested migration — the text given after the skill name

Read `<ecu>/.codex-build/skills/unreal-standards/references/ue6-readiness.md`, `<ecu>/.codex-build/skills/unreal-standards/references/platforms.md` and [Epic's upgrade guide](https://dev.epicgames.com/documentation/unreal-engine/updating-projects-to-newer-versions-of-unreal-engine).

1. **Start read-only.** Run `node "<ecu>/scripts/ue-env.mjs"` and `node "<ecu>/scripts/module-graph.mjs" --path "<projectDir>"`. Record source and target versions, installed or source build, supported platforms, toolchains, target files, descriptors, plugins, third-party binaries, generated bindings and test coverage.
2. **Verify each dependency.** Compare the exact target release notes, installed headers, deprecations and vendor compatibility statements. Separate existing build failures from target-only failures. Treat unconfirmed future engine changes as unknown. Never infer support from a matching major version.
3. **Return a matrix.** For each dependency list current version, target evidence, status (verified, blocked or unknown), proposed file changes, test and fallback. Identify the first blocking dependency. A missing vendor binary means compatibility is unknown until verified. End an assessment here with the original project unchanged.
4. **Only for an explicitly authorized migration**, preserve the working tree and baseline results. Use an isolated project copy with the original engine retained. Confirm recovery of code, binary assets and saved data first. Never convert the only copy or resave original assets. In a panel session hand off any restart or full rebuild.
5. **Stage the work.** Resolve toolchain and plugin prerequisites, compile one target at a time, address API changes in small groups and preserve reflected references. Test loading representative content on the copy, then editor automation, cook, package and smoke checks per requested target. Compare warnings and performance against baseline.
6. **Report** the versions actually tested, changes, failures and open items. For rollback return to the untouched original project and engine. Do not load newly converted assets in the earlier editor.

Example — an editor build passing on Windows leaves an untested Linux server target open. Record the gap before proposing adoption.

---

**Using ECU in Codex:**

- `<ecu>` is the ECU plugin folder. The ECU session-start message gives its path. Without that message, it is three folders above this SKILL.md: the folder that holds `.codex-plugin/`, `scripts/` and `hooks/`.
- ECU's agents (`ue_build_resolver`, `ue_cpp_reviewer`, `ue_planner`, `ue_test_writer`) are Codex custom agents, added to a project by $ecu:install-agents. If one isn't installed, start a subagent with `<ecu>/.codex-build/agents/<agent>.md` as its instructions. If subagents aren't available, follow that file yourself, in a separate pass.
- When you start an ECU agent, put the ECU plugin folder's path in its task.
