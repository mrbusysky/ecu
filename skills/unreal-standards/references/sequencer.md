# Diagnose Sequencer and Movie Render Graph

Use this guide only for Sequencer or Movie Render Graph diagnosis and review of proposed fixes. For implementation and all other tasks, skip this entire guide, including its read-only restrictions and table format.

Use supplied records only. Keep the sequence, shot, playback world and job together. No discovery, Python, editor calls, renders, edits or saves. Never retain PIE objects across teardown.

**Return exactly one Markdown table.** Start with the header below. Answer each question in its verdict cell. Stop after the **Evidence needed** row. No heading, preamble, recap or separate conclusion.

Report the recorded timeline even for a proposed fix. Mark unrecorded selection, resolution and view **unknown** per tick.

For diagnosis, use exactly the rows below. Only when asked to review a proposed change, insert a **Proposed fix** row before **Evidence needed**. Assess each edit separately in that row.

- Retiming a cut changes when it plays and keeps its binding ID. It cannot by itself break or repair a binding.
- Retargeting a cut changes its binding ID and keeps its timing.
- Restoring resolution keeps the binding ID and timing. The same binding resolves to the intended object again.

Use the four executor rows only for a confirmed PIE executor in the editor queue. With no render job or a non-PIE executor, mark **During the job** through **Executor-finished** as **not applicable**. For an unconfirmed executor type, mark all four **unknown**. Otherwise, name the owner and cached data when recorded and mark each unrecorded event **unknown**.

| Record | Verdict |
| --- | --- |
| Clock | `FFrameNumber` has no rate. Convert display rate to tick resolution with `FFrameRate::TransformTime`. At a common zero origin show `ticks per frame = ticks per second ÷ display fps`, then `tick = display frame index × ticks per frame` with units. |
| Probe | Account for offsets, nested transforms and output rate. Preserve subframes until rounding is required. Compare the queried tick and converted tick against the cut, start inclusive and end exclusive. Separate the probe from playback unless it drives playback. |
| Warm-up | For each tick, report inside or outside the saved and temporary ranges. Range membership alone cannot establish activity. For unlogged states use “shot activity unknown” and “selection unknown”. |
| First output | Show the tick and whether it falls inside each range, saved and temporary. State the logged selection as a fact. |
| Resolution | Compare which objects the selected binding resolves to in the editor and PIE. If only a possessable was selected, another live spawnable was not selected. A spawn is confirmed only for the observed world and tick. |
| View | Without view evidence, the rendered camera and the cause of a reported image error are unknown. Neither a switch nor an unchanged view is proven. A failed binding cannot rule out the intended camera. |
| Output evidence | If the report omits success flags, view records or files, leave cached fields, cause and recoverability unknown. Never attribute the omission to cleanup. |
| During the job | The editor queue subsystem holds the transient PIE executor as `ActiveExecutor`. |
| `EndPIE` | The executor caches job data and clears `ActiveMoviePipeline`. The queue still holds `ActiveExecutor`. This does not prove world or camera destruction. |
| Next tick | The job callback reads cached job data after pipeline cleanup. Calling the data stale requires evidence. |
| Executor-finished | After a job callback, the same executor can start another job. Only when the executor finishes does the queue subsystem release its active reference, so `GetActiveExecutor()` returns null. The empty slot proves neither crash nor success. |
| Evidence needed | If the reason for missing records is unknown, say so. Before proposing changes, ask for an existing binding trace in the relevant playback context or, for a render, the final view target and corresponding output frame. |
