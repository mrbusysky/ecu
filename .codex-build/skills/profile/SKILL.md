---
name: profile
description: Measure Unreal performance with Unreal Insights, stat counters or a supplied capture. Compare CPU, GPU, frame time or memory against a repeatable baseline and report uncertainty.
---

# Measure a performance problem

Usage: `$ecu:profile <scenario and metric> [target or capture]`

Scenario — the text given after the skill name

Read `<ecu>/.codex-build/skills/unreal-standards/references/engine-practices.md` and [Epic's Timing Insights guide](https://dev.epicgames.com/documentation/unreal-engine/timing-insights-in-unreal-engine).

1. Agree on a metric, units, budget and workload. Record platform, hardware, resolution, scalability, build, map, player count, camera path, frame cap and warm-up. Keep editor and packaged samples separate.
2. Inspect an existing trace first. Otherwise discover supported counters or tracing tools in this build. Collect a short bounded capture with permission, stop any capture you start and restore settings. If no trace reader is available, request an exported timing table or report exactly what is missing. Avoid conclusions from binary filenames.
3. Repeat the same warmed-up interval at least three times where feasible. For frame time, report median and p95 in milliseconds, sample count and run-to-run spread. Compare game, render and GPU timelines for the same frames. Overlapping durations cannot be added to get frame time.
4. Identify the dominant measured cost and test one hypothesis. Stop after analysis unless a change was requested. If authorized, change one factor, run correctness tests and repeat the original workload with equivalent instrumentation.
5. Show the baseline and candidate side by side. For lower-is-better metrics with positive baseline, improvement is `(baseline - candidate) / baseline × 100`. Report raw values for zero baselines. Mark mismatched captures or changes within measurement noise **inconclusive**. Keep regressions visible.

Example — 20 ms to 16 ms is a 20% reduction in frame time. If the first run compiled shaders and the second did not, repeat under matching conditions before attributing it to the change.

---

**Using ECU in Codex:**

- `<ecu>` is the ECU plugin folder. The ECU session-start message gives its path. Without that message, it is three folders above this SKILL.md: the folder that holds `.codex-plugin/`, `scripts/` and `hooks/`.
- ECU's agents (`ue_build_resolver`, `ue_cpp_reviewer`, `ue_planner`, `ue_test_writer`) are Codex custom agents, added to a project by $ecu:install-agents. If one isn't installed, start a subagent with `<ecu>/.codex-build/agents/<agent>.md` as its instructions. If subagents aren't available, follow that file yourself, in a separate pass.
- When you start an ECU agent, put the ECU plugin folder's path in its task.
