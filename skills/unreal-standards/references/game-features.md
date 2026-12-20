# Game Features and Modular Gameplay in UE 5.9

Use this guide when gameplay must come and go with an optional plugin, or when an actor misses an expected extension. Start with the host target, feature name, world, net mode, actor class and the event that should have reached it.

For diagnosis or a supplied-record review, use supplied evidence only. Reading installed ECU instructions is fine. No editor discovery, project scans, live tools, activation retries, loads, changes, builds or saves. Report the first unsupported step and request the smallest existing record that distinguishes the remaining explanations. Keep implementation planning and code review within the caller's agreed scope.

## Keep the game usable without the feature

A core game module must never depend on a concrete optional feature module in `Build.cs`, even privately or through a bridge. `GameFeatures` and `ModularGameplay` are engine framework modules. A link to either alone does not identify a dependency on a particular feature.

- Map each feature descriptor to its actual module names and target types. A plugin called Beacon might own BeaconRuntime and BeaconEditor. Use a Runtime module for gameplay if code is needed. Keep editor helpers separate. A content-only feature has no module to query.
- Keep host extension points generic and reuse engine interfaces where possible. Check descriptors, includes, class defaults, config and hard asset references for hidden coupling.
- If both sides need a custom contract, **specify the neutral runtime plugin that owns the shared module** in your answer. Both the game and the feature list that module in their `Build.cs` dependencies. A project-owned module would make the feature depend on the game. If the owner is unknown, state the required ownership and request the relevant `.uplugin` and `Build.cs` records.
- For an authorized source plan or review, reuse a current whole-project graph or run this from each host for each concrete feature module, substituting the real name.

```text
node "${ECU_ROOT}/scripts/module-graph.mjs" --path "<projectDir>" --affected BeaconRuntime --strict
```

Read `impact.consumers` and follow each `via` back to the feature. If `impact` is missing or `impact.changed` names another module, trace reverse edges through `modules[].dependsOn` from the concrete feature module. Missing coverage cannot clear a dependency. Verify the path in the relevant build rules. An empty problem list or successful `--strict` does not enforce optionality. A plugin-only scan omits the host. Static edges may include conditional or include-only references and miss computed C# rules. Report incomplete coverage. Do not require a direct link from the host to the feature.

## Locate the last confirmed transition

1. Check discovery policy, the descriptor and the resolved plugin URL. For built-in features check the project's `Plugins/GameFeatures` roots and any configured extensions. Separate `EnabledByDefault`, `ExplicitlyLoaded` and the requested `BuiltInInitialFeatureState` from observed state.
2. Trace Installed → Registered → Loaded → Active using completion records for the same plugin URL. Registration can outlive activation or never lead to it. Separate registration, preloading, activation and action delivery. A loaded module or an Active result alone cannot prove an actor received anything.
3. Interpret previously supplied tool results conservatively. The experimental `GameFeaturesToolset` can be hidden from restricted providers. A missing tool proves nothing about the plugin. `Unknown` can cover a transition or an error. Never change the descriptor or force a transition to fill an evidence gap.

## Follow one receiver through two cycles

- Separate plugin state from world selection. Check the `UGameFeatureAction` activation context with `ShouldApplyToWorldContext` and the correct game instance's `UGameFrameworkComponentManager`. Cover existing and later game worlds. Prefer the built-in `UGameFeatureAction_AddComponents` for simple grants. Check its actor class, component class, addition flags and client/server selection. Listen servers can meet both role filters. Replicated component creation also requires local authority.
- Check the actor's base class before adding another registration. Pair `AddGameFrameworkComponentReceiver` during initialization with `RemoveGameFrameworkComponentReceiver` at EndPlay. Compare an initialized actor with one spawned after activation. A late request can find existing actors even when new ones never opt in.
- Retain handles returned by `AddComponentRequest` or `AddExtensionHandler` per activation context and game instance. Handle both late `ExtensionAdded` and `ReceiverAdded` idempotently. Clean up on `ReceiverRemoved` and `ExtensionRemoved`. The manager skips `ExtensionRemoved` on engine exit, so keep owner teardown independent of that event. Check project init-state tags separately. Registration alone does not send `GameActorReady`.
- In `OnGameFeatureDeactivating`, release that context's handles, unbind its delegates and cancel or invalidate pending work. Keep shared registrations until their last owner exits. Only for asynchronous shutdown, call `PauseDeactivationUntilComplete` during deactivation. Execute its delegate exactly once on the game thread after the deactivation callback returns, including on failure or cancellation. Pair loading and registration work with unloading and unregistering respectively.
- Compare baseline, activation, deactivation and reactivation with an untouched control world. Expect one owned effect per eligible receiver, no stale callback after removal and no duplicates on the second cycle. A doubled callback warrants checking retained handles and duplicate bindings before assigning a cause.

## Verify packaged availability separately

Resolve the actual `UGameFeatureData` primary asset ID and path. Check the Asset Manager type scan, plugin-relative directories, target rules and action dependencies. A rule that cooks the data asset does not establish that every soft target ships.

Trace the same package from cook output through staging or delivered chunks to a mounted plugin and a runtime registry entry. Then check the client and server bundles selected by project policy, completed loads and the action's actual consumer. An editor listing proves none of those later steps. Report missing evidence per target and keep verification with the feature absent separate from successful activation.
