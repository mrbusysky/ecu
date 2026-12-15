# Diagnose Niagara effects

Inspect an existing effect before editing assets. Record the exact system, owning component, world, activation site, attachment, transform, simulation target, renderer, platform and scalability level. Reuse the project's asset names. Check live tool availability before invoking any editor operation.

## Trace one activation

1. Confirm the asset loaded and the system is ready. Compare exposed user parameter names, types, units and values with the C++ call site. Set required per-instance values before activation. Preserve defaults used by other instances.
2. Identify the owner responsible for stopping or releasing the effect. Separate a finite burst from a sustained loop. Record auto-destroy, pooling mode and whether the component is reused. A non-null component does not establish active simulation or visible particles.
3. Compare the same camera before activation, during the effect and after cleanup. Move the camera until the origin is outside the viewport while the intended effect crosses its edge. Record projected position and a rendered frame. Check local versus world space, bounds, distance culling, scalability and renderer material before proposing changes. Avoid enlarging all bounds to hide a single culling problem.
4. Separate natural completion, graceful stop with lingering particles and immediate cancellation. Verify cleanup on owner destruction or map exit where applicable. Release according to the selected pooling policy. Avoid destroying a component that the pool owns.

NullRHI can exercise logic. Appearance requires rendered evidence. A camera projection or component count alone cannot certify visibility.

## Lifecycle and cost

Use the same world, effect, camera path, hardware, resolution, frame cap and quality settings. Warm up assets and shaders. Collect at least three matched baseline and effect intervals where feasible. Keep screenshot capture, startup and compilation outside timing samples.

| Observation | Interpretation |
| --- | --- |
| Active count returns to baseline, inactive pool reaches a plateau | Expected reuse is plausible. Check the pool policy and memory before diagnosing a leak. |
| Active count keeps growing after the expected lifetime | Trace owners, repeated spawns and unreleased handles. Compare another cycle with the same workload. |
| Component is active but nothing is visible | Check renderer, camera, bounds and culling. Capture the failing view. |
| Frame times overlap or the frame cap dominates | Report the comparison as inconclusive. Do not infer a GPU cost or improvement. |

For a cost claim use the profile workflow. Report sample count, median, p95 and run-to-run spread. Separate CPU, render and GPU evidence. Count active, pooled and registered components independently. A return to baseline in a non-pooled test says nothing about pool reuse.
