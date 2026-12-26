---
description: Profile Unreal performance (CPU, GPU, frame time, memory) against a repeatable baseline with Unreal Insights, stat counters or captures. Assess material shader costs from supplied records only.
argument-hint: "<scenario and metric> [target or capture]"
---

# Measure a performance problem

Scenario — `$ARGUMENTS`

For rendering and lighting diagnosis involving Nanite, Lumen, Virtual Shadow Maps (VSM), MegaLights or MetaHuman groom cost, read `${ECU_ROOT}/skills/unreal-standards/references/rendering-lighting.md` first. Use supplied records only and stop before discovery, capture or changes. If unavailable, report the gap and stop.

For material shader permutations, appearance or cost, follow `${ECU_ROOT}/skills/unreal-standards/references/materials.md`. Use supplied evidence only and stop before discovery, capture or changes. If the guide is unavailable, explain the gap and stop. Keep general frame timing and Niagara visibility on their usual paths below.

For PCG graph diagnosis, use `${ECU_ROOT}/skills/unreal-standards/references/pcg.md` with supplied evidence only. Stop before discovery or capture. If unavailable, report the gap and stop.

For Niagara, use the matched lifecycle and camera checks in `${ECU_ROOT}/skills/unreal-standards/references/niagara.md`.

Read `${ECU_ROOT}/skills/unreal-standards/references/engine-practices.md` and [Epic's Timing Insights guide](https://dev.epicgames.com/documentation/unreal-engine/timing-insights-in-unreal-engine).

When asked to make existing game, plugin or other source code leaner or faster, first report ranked findings, each piece that must stay with every responsibility and behavior that would break without it (such as callers, state ownership and failure results), what goes stale if a change misses an event that must trigger an update, and how to measure each change. Then ask for approval before writing a patch, even when the request names the change. Skip this only for a change the user approved after seeing findings or a plan. Do not use this format for questions about Niagara systems, material graphs, PCG graphs or measurement only. C++ behind them, such as a data interface or PCG element, still follows it.

1. Agree on a metric, units, budget and workload. Record platform, hardware, resolution, scalability, build, map, player count, camera path, frame cap and warm-up. Keep editor and packaged samples separate.
2. Inspect an existing trace first. Otherwise discover supported counters or tracing tools in this build. Collect a short bounded capture with permission, stop any capture you start and restore settings. If no trace reader is available, request an exported timing table or report exactly what is missing. Avoid conclusions from binary filenames.
3. Repeat the same warmed-up interval at least three times where feasible. For frame time, report median and p95 in milliseconds, sample count and run-to-run spread. Compare game, render and GPU timelines for the same frames. Overlapping durations cannot be added to get frame time.
4. Identify the dominant measured cost and test one hypothesis. Stop after analysis unless a change was approved. If authorized, change one factor, run correctness tests and repeat the original workload with equivalent instrumentation.
5. Show the baseline and candidate side by side. For lower-is-better metrics with positive baseline, improvement is `(baseline - candidate) / baseline × 100`. Report raw values for zero baselines. Mark mismatched captures or changes within measurement noise **inconclusive**. Keep regressions visible. When a candidate fails correctness, has a skipped check or is inconclusive against the goal, reject or hold it and suggest further matched timing runs only if the speed goal still matters.

Example — 20 ms to 16 ms is a 20% reduction in frame time. If the first run compiled shaders and the second did not, repeat under matching conditions before attributing it to the change.
