# UE 5.9 PCG elements and graph diagnosis

Use this guide for Unreal's Procedural Content Generation framework. For C++ changes, keep the caller's planning, approval and review steps. For graph diagnosis use supplied evidence only. If a C++ element appears in the records, treat its code as evidence until a change is explicitly requested.

## Read-only boundary

- Stop before editor discovery. Do not call `UPCGToolset`, run Python or console commands, load assets or cells, switch maps, change inspection or debug flags, capture data, flush caches, regenerate, clean up, edit, compile or save. Do not suggest a live probe as a substitute for missing records.
- In UE 5.9 `GetNodeDataView` is a non-transactional **write**. It can enable inspection and schedule generation or a runtime refresh. A pending capture is not an empty result. Even a read label is insufficient. Keep live operations out until a separate disposable `PreservesState` check verifies exposure, permissions, loaded packages, dirty state, hashes and undo history.
- Epic's `/Skills/PCG/` entries can supply native workflows when available. Keep them separate. Do not shadow them, assume registration from installed files or hand off to an authoring workflow during diagnosis.

## Trace a missing or expensive result

Compare a failing sample with a working control at the **same stage**. Use one row per execution source, grid and cell. Record the graph and instance revision, component, effective overrides, execution stack, generation mode, world, build, frame or run ID and whether the record is complete.

1. **Was this cell scheduled?** Distinguish the original component from the local execution source. Match PCG grid size, coordinates, bounds and generation source radius to the record. Check any coarser parent grid first. In hierarchical generation, larger-grid data can feed smaller grids. Do not assume World Partition streaming cells map one-to-one to PCG cells. Check required streaming grids, activation and Data Layers where the scheduling policy depends on them. Keep pending, cancelled, unloaded and absent records distinct from a completed empty output.
2. **Where did the data change?** Follow connected pins through the selected branch and subgraph invocation. Compare pin labels, accepted types, tagged datasets, point counts, bounds, density and required attributes before and after each filter. A missing edge, no dataset and one dataset with zero points are different results. Report the first supported difference. A populated output pin does not prove a spawn. Check selection, instance counts, resource ownership, cleanup and visibility separately.
3. **What consumed time?** Separate wall time including waits from active preparation and execution. Compare like-for-like hardware, build, CPU or GPU path, grid coverage, source movement, cache state and sample window. Count invocations, candidate points, emitted points and spawned instances. Few outputs can still mean a large search area. Distinguish repeated scheduling or streaming waits from per-node work. Without matched timings, leave the bottleneck unverified.

Return the first divergence, affected scope, unaffected control and evidence for each conclusion. Request only the missing existing records for each open question. For changed output, include the repeatability comparison below. Stop there.

## Determinism and caching

- Match graph revision, ordered inputs, pin labels and tags, effective settings, point seeds, execution source and grid coordinates. When `UseSeed()` is enabled, `Context->GetSeed()` combines the settings seed with the source seed when present. A settings object that does not use a seed returns the default. Cell identity is not automatically part of every seed.
- For an order-independent stochastic element, derive a local stream from the effective seed and a stable per-item seed, for example via `PCGHelpers::ComputeSeed`. Avoid a shared random stream, pointer identity, worker completion order or mutable array indices. Define how to handle coincident points and seed collisions.
- Compare transforms, density, seeds and consumed attributes by stable point ID, preserving duplicates. Compare sequence separately if consumers depend on order. Swapping two distinct positions between IDs changes the result even when the count and set of positions agree. If inputs changed, report the difference without declaring nondeterminism. A change in input order does not prove it caused the difference.
- For repeatability, request existing records of two independent executions with the same ordered inputs and effective seeds. Request cache events to check for reuse and node records showing both executions completed. If independent execution is unverified, leave repeatability unresolved.
- For a separate order-sensitivity check, compare existing uncached executions that vary only the order. This comparison cannot establish repeatability.
- A matching CRC cannot prove a cache hit or identical content. A missing cache event leaves both hit and miss unverified. UE 5.9 point data can fall back to a unique object ID when full hashing is disabled. A hit may bypass execution, so repeated cached results do not demonstrate reproducibility. Separate the dependency CRC used for lookup from the output CRC used by subsequent nodes.
- In C++, review `GetDependenciesCrc` with `FPCGGetDependenciesCrcParams`. Preserve the base calculation for inputs, settings and applicable source state. Include external dependencies that affect the result, or return false from `IsCacheable` for untracked state or side effects. `ShouldComputeFullOutputDataCrc` affects downstream invalidation and can be costly. It cannot repair a missing input dependency.

## Plan or review a CPU element

Check the selected engine's `Plugins/PCG/Source/PCG/Public` headers. Verify the host or consuming plugin declares the PCG plugin dependency. Use the `PCG` module privately for an internal element or publicly if public headers expose PCG types. Keep `PCGEditor` out of Runtime modules. Propose any missing dependency for approval.

1. Derive a reflected settings class from `UPCGSettings` in `PCGSettings.h`. Specify labels, allowed types, multiplicity and required inputs in `InputPinProperties()` and `OutputPinProperties()`. For a required point input and one point output, the default point helpers are `DefaultPointInputPinProperties()` and `DefaultPointOutputPinProperties()`. Keep editor-only naming and category overrides behind `WITH_EDITOR`.
2. Implement `FPCGElementPtr CreateElement() const` to return the corresponding `IPCGElement` from `PCGElement.h`. Settings can cache the element. Store progress and scratch data in a per-run context, never on the shared element. In `ExecuteInternal`, return true when done. Return false to resume only when the continuation can advance without duplicating output. For time slicing, retain a cursor and respect `Context->ShouldStop()`.
3. Assume worker execution. Never mutate live UObjects, actors, components or shared input data on a worker. For game-thread access override `CanExecuteOnlyOnMainThread(FPCGContext*) const` to return true, allowing for a null context. This does not make an effect safe to cache.
4. Read effective overrides with `Context->GetInputSettings<T>()`. Use const `UPCGBasePointData` from `Data/PCGBasePointData.h`. Return true from `SupportsBasePointDataInputs` only if both legacy and array-backed data work. Otherwise conversion can add cost. For transformed output, allocate separate data with `FPCGContext::NewPointData_AnyThread(Context)` where supported. Initialize, size and allocate before taking ranges. Preserve tags and remap metadata entries with their points when filtering or reordering.

### Example — keep whole point batches

This method belongs to an `IPCGElement` subclass. Its settings expose `MinPoints` with `PCG_Overridable`. A missing setting or an effective threshold below one completes with no output. Override `SupportsBasePointDataInputs(FPCGContext*) const` to return true for this representation-independent check. Include the settings declaration, `PCGCommon.h`, `PCGContext.h`, `PCGData.h` and the base point header. The example forwards complete datasets unchanged, so it can reuse the const data and its metadata.

```cpp
bool FKeepPointBatchesElement::ExecuteInternal(FPCGContext* Context) const
{
	const UKeepPointBatchesSettings* Settings = Context->GetInputSettings<UKeepPointBatchesSettings>();
	if (!Settings || Settings->MinPoints < 1)
	{
		return true;
	}

	for (const FPCGTaggedData& Input : Context->InputData.GetInputsByPin(PCGPinConstants::DefaultInputLabel))
	{
		const UPCGBasePointData* Points = Cast<UPCGBasePointData>(Input.Data);
		if (Points && Points->GetNumPoints() >= Settings->MinPoints)
		{
			FPCGTaggedData& Output = Context->OutputData.TaggedData.Add_GetRef(Input);
			Output.Pin = PCGPinConstants::DefaultOutputLabel;
		}
	}
	return true;
}
```

For an approved C++ test, supply batches of 2 and 3 points tagged separately. At threshold 3 expect only the second batch on the output pin. Override to 2 and expect both with their original tags and attributes. Override to zero and expect no batches. Check unchanged input, an empty batch and a missing required pin separately. For seeded changes, compare independent executions under fixed inputs and a changed-input control, recording cache reuse separately.
