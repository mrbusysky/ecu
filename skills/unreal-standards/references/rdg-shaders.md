# Reviewing RDG compute passes in UE 5.9

For diagnosis from supplied records, identify the producer, consumer, thread, frame and graph for each resource. Stop before project scans, editor discovery, builds, captures or edits. Ask only for missing excerpts. Separate a lifetime violation from its possible symptoms. Keep material graph and instance diagnosis on the material workflow.

## Cross the thread boundary

On the game thread, snapshot the required values into owned plain data. Capture that snapshot by value or move it into `ENQUEUE_RENDER_COMMAND`. Copying a raw pointer still borrows its target. Never dereference a game-owned `UObject` on the render or RHI thread, including via a captured component or `this`. Avoid reference captures of stack locals in commands and deferred pass lambdas.

Use a render proxy or render-owned state for persistent resources. Order its release after the last queued use, including during teardown. For results going back to a weak owner, resolve it on the game thread and check the request generation before applying data. Drop stale results.

## Describe the pass

With a borrowed `FRDGBuilder&`, add passes and return. Never call `Execute()` on the caller's graph. The code that creates a standalone graph owns its single execution. Identify who produces every input before the consuming pass.

Use `BEGIN_SHADER_PARAMETER_STRUCT` for the shader parameters. Its 16-byte struct alignment does not set the stride of each structured buffer element. Match element size, offsets, scalar widths, resource names and types to HLSL. For a pass with separate input and output buffers of unsigned 32-bit values, use a parameter block like this.

```cpp
BEGIN_SHADER_PARAMETER_STRUCT(FParameters, )
    SHADER_PARAMETER(uint32, Count)
    SHADER_PARAMETER_RDG_BUFFER_SRV(StructuredBuffer<uint>, Input)
    SHADER_PARAMETER_RDG_BUFFER_UAV(RWStructuredBuffer<uint>, Output)
END_SHADER_PARAMETER_STRUCT()
```

Allocate with `GraphBuilder.AllocParameters<FMyCS::FParameters>()`. Set the count and bind `CreateSRV(InputBuffer)` and `CreateUAV(OutputBuffer)` on that builder. Give the output buffer UAV support. A lambda capture alone hides resource access from RDG. Declare non-shader buffer access with `RDG_BUFFER_ACCESS` and the actual access mode. Let RDG schedule dependencies and transitions. Do not mutate submitted parameters.

For a one-dimensional dispatch, skip zero elements. Pass the graph, an event name, the compute shader, parameters and group count to `FComputeShaderUtils::AddPass`. Match `GetGroupCount(Count, GroupSize)` to HLSL `[numthreads(GroupSize, 1, 1)]`. Check dispatch limits and bounds before accessing data. With 65 elements and 64 lanes, two groups run and only lane zero in the second group has a valid index. Keep all required lanes participating in group barriers.

## Carry a result across graphs

Never retain an `FRDGBufferRef` or its views across a graph boundary. Choose the consumer before deciding how to transfer the result.

- **Another GPU pass in this graph.** Bind the producer's output as a declared input. No extraction is needed.
- **Another graph.** For a produced buffer, `QueueBufferExtraction(Buffer, &State.Result)` clears the destination and stores its address. Keep the `TRefCountPtr<FRDGPooledBuffer>` destination alive at a stable address through the graph owner's `Execute()`. Reject a helper-local destination that expires on return or a slot in a relocating array. Keep separate destinations for overlapping requests. After execution, check the pooled result, then call `RegisterExternalBuffer` on the next builder to obtain a new graph handle and recreate its views.
- **CPU data.** Returning from `Execute()` does not prove GPU completion. Keep a dedicated `FRHIGPUBufferReadback` alive for the in-flight copy. Bound the copy to the source range before calling `AddEnqueueCopyPass`. Passing zero bytes requests the whole buffer. After submission, poll `IsReady()` on a later render update. Once ready, call `Lock` for the copied range. If it returns null, stop without copying or unlocking and report the missing data. Otherwise copy to owned CPU memory and `Unlock` before handing off the result.

In every buffer handoff verdict, even a short sign-off, state whether GPU reuse is safe. GPU-only use needs no readback. Always explain the CPU alternative explicitly. Enqueue a copy into a persistent readback, then check `IsReady()` after submission before calling `Lock`. A render command flush cannot fix expired storage or graph handles, or replace the copy or readiness check.

Request the capture list and owner lifetime, the extraction destination and execution order, and the next consumer's registration or readback record. A valid GPU import alone proves neither CPU readiness nor correct output.

## Check global shader registration

- Put global shader types in a module loaded at `PostConfigInit` so registration precedes initialization of shader types. Check `RenderCore`, `RHI` and, when using `IPluginManager`, `Projects` dependencies against the headers exposed by the module. Avoid moving unrelated modules earlier.
- UE maps `/Project` when the project's `Shaders` directory exists. For a plugin, check existing mappings first. When needed, use `AddShaderSourceDirectoryMapping` once on the game thread in `StartupModule` to map a unique virtual root such as `/Plugin/Waves` to the plugin's physical `Shaders` directory. Verify the directory exists. Do not remap a registered root.
- Inside the `FGlobalShader` subclass use `DECLARE_GLOBAL_SHADER` and `SHADER_USE_PARAMETER_STRUCT`. Register it with `IMPLEMENT_GLOBAL_SHADER` exactly once in a `.cpp` file. Match the virtual `.usf` path, entry point and `SF_Compute`. Check `ShouldCompilePermutation` against the target platform and the shader map used at dispatch. Request startup and compilation evidence separately from pass execution and output checks.
