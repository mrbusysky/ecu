# Geometry Scripting in UE 5.9 C++

For a design or incident review, use supplied records only. Even for a proposed shortcut, report each applicable finding and required change. Leave missing observations unknown.

## Own the inputs and the result

- On the game thread, use `UDynamicMeshPool::RequestMesh()` for temporary `UDynamicMesh` objects. After the last use, call `ReturnMesh` once on the same pool, including on failure. It resets the geometry and allows reuse of the UObject. A strong reference cannot reserve it or preserve the old mesh buffers.
- Keep the recorded order in summaries too. If a queued job captures a mesh before pool return and uses it after reissue, the later use violates ownership. Claim a concurrent data race only with evidence of overlapping access involving a write.
- Report the game-thread copy and worker computation separately. Copy both inputs and transforms before returning scratch. The worker computes on its own `FDynamicMesh3` values. Keep pooled objects, component access and UObject calls off that worker.
- Back on the game thread, recheck the weak target, source revision and current request. Discard stale results even if the component still exists. Publish an accepted result through the editable `UDynamicMeshComponent` with `SetMesh(MoveTemp(Result))`.

## Check a boolean cut

`ApplyMeshBoolean` can return the target unchanged on a disallowed empty result. It returns no success enum. Check diagnostics. Report the output topology separately, including whether the intended cut exists and whether unexpected boundaries or degenerate faces were checked.

- Inspect new triangles for assigned UVs on the texture channel, seam continuity and correctly oriented corner normals. Layer presence alone proves none of these. Repair missing assignments and recompute affected normals as needed.
- For a static mesh bake, verify the final lightmap channel, non-overlapping charts and adequate padding at the bake resolution.
- For complex collision, finish deferred updates and verify the cook and installed physics state match the accepted revision. A pending update or visible preview cannot establish the active collider.
- Check simple queries separately. A solid box still blocks the cut. Replace or refit the simple shapes around the opening and verify passage and retained blocking surfaces with the intended movement query.

## Check the target

Classify each linked module by name and say what to keep or move. `GeometryScriptingCore` is Runtime. Move code that needs `GeometryScriptingEditor` or `ModelingComponentsEditorOnly` into an Editor module along with those dependencies. Private dependencies still link. An editor build leaves packaging and play unverified. Require a non-editor build and matching gameplay evidence before claiming readiness.

## Report the evidence

Even for a proposed shortcut, give a separate finding and required action for each applicable item below. Keep the verdict consistent throughout.

- **Pool.** State that return resets geometry and permits UObject reuse. Earlier work using reissued scratch violates ownership. Mark a data race unverified unless the record shows overlapping access with a write.
- **Handoff.** Specify independent game-thread copies before return, worker computation on those values and the target and request checks before publication. Discard superseded results.
- **Boolean.** Explain why the returned pointer cannot prove success. Require diagnostics and check the actual cut for the intended opening, unexpected boundaries and degenerate faces.
- **Surface.** Check new-face UVs and normals and the final lightmap channel. Keep the bake path unknown unless traced.
- **Collision.** Finish deferred complex updates and verify the cook and installed revision. If simple shapes block the cut, specify how to refit or replace them around the opening and verify passage with the movement query.
- **Build.** Name every linked module, including Runtime dependencies to retain. Identify each Editor dependency and where its callers must move.
- **Packaging.** An unconditional private Editor dependency is a packaging risk. Without target evidence, leave the build outcome, shipped symbols and play unverified. Never infer failure or inclusion from linkage alone.
