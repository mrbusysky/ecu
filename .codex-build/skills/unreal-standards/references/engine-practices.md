# Engine practices beyond the coding standard

Epic's coding standard covers how code is written. These rules cover how it behaves in the engine: threads, performance, asset loading, profiling, console variables, and changing APIs and saved data safely.

## 1. Threads

- **UObjects belong to the game thread.** Create, change or destroy UObjects, and touch Slate, `GEditor` or the Asset Registry's write APIs, only on the game thread.
  - When in doubt, `check(IsInGameThread())` at the top of the function, or `ensure` it in editor tools.
  - Background work takes plain data (paths, structs, `FString`s) in, returns plain data out, and never holds a `UObject*`.
- **Run work in the background:**

  ```cpp
  #include "Tasks/Task.h"
  #include "Async/Async.h"

  UE::Tasks::Launch(UE_SOURCE_LOCATION, [Paths = MoveTemp(Paths), WeakThis = TWeakPtr<FMyToolScanner>(AsShared())]()
  {
  	TArray<FMyToolResult> Results = MyTool::ScanFiles(Paths);         // plain C++, no UObjects
  	AsyncTask(ENamedThreads::GameThread, [WeakThis, Results = MoveTemp(Results)]() mutable
  	{
  		if (TSharedPtr<FMyToolScanner> This = WeakThis.Pin())
  		{
  			This->ApplyResults(MoveTemp(Results));                      // back on the game thread
  		}
  	});
  });
  ```

- **Split a loop across cores** with `ParallelFor(Num, [&Data](int32 Index) { ... });` (`Async/ParallelFor.h`), only when each iteration is independent and doesn't touch UObjects.
- **Protecting shared data:**
  - `FCriticalSection` with `FScopeLock` (`Misc/ScopeLock.h`);
  - `FRWLock` with `FReadScopeLock`/`FWriteScopeLock` for many readers;
  - `std::atomic` for counters and flags.

  Hold locks briefly, and never call into the engine while holding one.
- **Never block the game thread** waiting on a background task, a file, a process or the network. Show progress with `FScopedSlowTask`, or finish asynchronously and notify.
- **Cancellation and shutdown:**
  - Give each background job a **shared** cancel flag, so the flag outlives its owner: `TSharedRef<std::atomic<bool>> bCancel = MakeShared<std::atomic<bool>>(false);`. Capture it in the task by value, and check it often.
  - Keep the `UE::Tasks::FTask` handles of running jobs.
  - In the owner's destructor or `ShutdownModule`: set the flag, then wait for the tasks (`Task.Wait()`, or `UE::Tasks::Wait(Tasks)`).

  Never let plugin code run after its module has unloaded.

## 2. Performance

- **Containers:**
  - `Reserve` when the final size is known;
  - `Emplace` over `Add` for constructed elements;
  - `Reset()` (keeps memory) over `Empty()` when the container will be refilled;
  - `TInlineAllocator<N>` for small, short-lived arrays in hot code.
- **Avoid copies:**
  - iterate with `const auto&` or `const T&`;
  - pass by `const&`;
  - `MoveTemp` into containers;
  - return by value.
- **`FName`:** create `FName`s from literals once (`static const FName`), and compare `FName`s rather than strings.
- **Strings:** don't build `FString`s or `FText` in hot loops. Format once, outside the loop.
- **Lookups:** no `FindObject`, `LoadObject` or `StaticLoadObject` inside loops. Query the Asset Registry once with an `FARFilter`, then work on the `FAssetData`.
- **No ticking by default.**
  - Prefer events, delegates and timers (`FTSTicker::GetCoreTicker().AddTicker(...)` in editor modules, removed in `ShutdownModule`).
  - Components set `PrimaryComponentTick.bCanEverTick = false`, and actors set `PrimaryActorTick.bCanEverTick = false`, unless they really need to tick.
- **Measure before optimizing** (section 4), and say what the measurement showed.

## 3. Asset references and loading

- **Hard vs soft references:**
  - A hard reference (`TObjectPtr<UTexture2D>`, `TSubclassOf<>`) loads the asset whenever the owner loads.
  - Use a soft reference (`TSoftObjectPtr<UTexture2D>`, `TSoftClassPtr<UObject>`, `FSoftObjectPath`) for anything that isn't always needed. Otherwise one small asset can pull in a large chain.
- **Loading:**
  - Load soft references asynchronously with an `FStreamableManager` your tool owns (`Engine/StreamableManager.h`, the `Engine` module). **Keep the returned handle**: the asset can be released as soon as the handle is gone.

    ```cpp
    // Members: FStreamableManager StreamableManager; TSharedPtr<FStreamableHandle> TextureHandle;
    TextureHandle = StreamableManager.RequestAsyncLoad(
    	SoftTexture.ToSoftObjectPath(),
    	FStreamableDelegate::CreateWeakLambda(this, [this]() { OnTextureLoaded(); }));
    ```

    In game code that uses the project's Asset Manager, `UAssetManager::GetStreamableManager()` (`Engine/AssetManager.h`) works too, if an Asset Manager is configured.

  - `LoadSynchronous()` is acceptable for small assets in editor tools behind a progress dialog. It's never acceptable at runtime on the game thread for large assets.
- **Inspect without loading:** use the Asset Registry (`FAssetData` tags, `GetAssets`, `GetReferencers`/`GetDependencies`) to find and inspect assets, and load only the ones you change.
- **Editor-only data:** keep it out of runtime assets with `#if WITH_EDITORONLY_DATA` around the `UPROPERTY`.

## 4. Profiling

- **Mark hot code** with `TRACE_CPUPROFILER_EVENT_SCOPE(MyTool_Scan);` (`ProfilingDebugging/CpuProfilerTrace.h`), and view it in **Unreal Insights**. Name scopes with the plugin prefix.
- **Quick checks:**
  - the `stat unit`, `stat game` and `stat memory` console commands;
  - `-trace=cpu,memory` on the command line for a full trace.
- **Through the Unreal MCP:** use the Perf toolset (CSV, GPU profiler, stats) when the editor is open. Report numbers, not impressions.
- **Leave scopes in:** remove ad-hoc timing logs, but keep trace scopes, which cost nothing when tracing is off.

## 5. Console variables and commands

- **A console variable** for a tunable value or debug switch:

  ```cpp
  static TAutoConsoleVariable<int32> CVarMyToolMaxResults(
  	TEXT("mytool.MaxResults"),
  	100,
  	TEXT("Maximum number of results My Tool shows."),
  	ECVF_Default);

  const int32 MaxResults = CVarMyToolMaxResults.GetValueOnGameThread();
  ```

- **A console command** with `FAutoConsoleCommand`. Name it with the plugin prefix: `mytool.Rebuild`. `UFUNCTION(Exec)` only reaches a few game classes, so don't rely on it in editor plugins.
- **Console variable or setting?** A setting the user changes in the UI is a `UDeveloperSettings` property, not a console variable. Use console variables for debugging and tuning.

## 6. Changing your own APIs safely

- **Deprecate before removing.** Give one release of warning:

  ```cpp
  UE_DEPRECATED(5.9, "Use FindUnusedTextures(const FMyToolQuery&) instead.")
  TArray<FAssetData> FindUnusedTextures(const FString& FolderPath, bool bIncludeEngine) const;
  ```

  - The old function forwards to the new one.
  - Callers that must keep using it for now wrap the call in `PRAGMA_DISABLE_DEPRECATION_WARNINGS` / `PRAGMA_ENABLE_DEPRECATION_WARNINGS`. ECU's hook allows this pair.
- **Deprecate a saved `UPROPERTY`:**
  1. Rename it with a `_DEPRECATED` suffix, and add `meta = (DeprecatedProperty, DeprecationMessage = "...")`.
  2. Move its value to the new property in `PostLoad`.
  3. Never just delete it: assets saved with it would lose the data.
- **Renaming reflected types or members** needs a CoreRedirect (see the `ecu:refactor` skill and `core-redirect.mjs`).

## 7. Saved data versions

When a type's saved layout changes in a way a redirect can't express (custom `Serialize`, changed meaning of a value), give the type a **custom version**:

- Register an `FCustomVersionRegistration` with a fixed `FGuid` and an enum of versions.
- In `Serialize`, call `Ar.UsingCustomVersion(GUID)`, and branch on `Ar.CustomVer(GUID)` to load old data.
- Add a version for every format change. Never edit or reuse an old version number.
- Test loading an asset saved with the old version before calling the change done.

## In review

The reviewer's checklist (`agents/ue-cpp-reviewer.md`) is the one place that sets severities for these rules. For example:

- off-thread UObject access and unsafe deferred lambdas are HIGH;
- deleting a saved `UPROPERTY` without deprecating it is CRITICAL, because it loses data.
