# Diagnose World Partition visibility and external packages

Use supplied records only. Keep PIE, editor and packaged observations separate unless the records link them. For each actor, state what the snapshot explains and what remains unknown. Keep the current world open. Never load cells, change layers, save, submit or recook to investigate.

## Which actor should be visible?

- **Streaming.** With [World Partition](https://dev.epicgames.com/documentation/en-us/unreal-engine/world-partition-in-unreal-engine) streaming enabled, compare the visible actor and the missing actor side by side, even in a proposal review. For each, give `IsSpatiallyLoaded`, grid, streaming source coverage and actual cell state at the same time. Contrast an in-range Activated cell with an Unloaded spatial cell outside every source's range. Distance alone cannot explain a non-spatial actor.
- **Representation.** A visible [HLOD](https://dev.epicgames.com/documentation/unreal-engine/world-partition-hierarchical-level-of-detail-in-unreal-engine) proxy cannot tell you whether the original is loaded or unloaded. Cite the original's cell state as evidence. The proxy explains only the distant shape.
- **Layers.** For a Runtime Data Layer, compare its effective state with the cell. When it is the sole runtime layer, `Loaded` permits loading, while `Activated` permits visibility. In-range alone is insufficient. Leave individual residency and rendering unconfirmed without matching evidence. Hidden [Editor Data Layers](https://dev.epicgames.com/documentation/unreal-engine/world-partition-data-layers-in-unreal-engine) do not gate PIE visibility.

## Is the editor safe to leave?

An editor loaded-actor list can omit unloaded actors. An omission proves neither deletion nor the reason for absence. Never use a PIE cell to explain a separate editor list.

With [One File Per Actor](https://dev.epicgames.com/documentation/en-us/unreal-engine/one-file-per-actor-in-unreal-engine) (OFPA), a clean `.umap` describes only its own dirty flag. It cannot establish a matching source revision. In the recommendation, state each package's status separately, including affected `__ExternalActors__` and `__ExternalObjects__` packages.

- A dirty package means unsaved work. Hold any switch or reload when work is at risk or package status is unknown.
- A saved but unsubmitted file is a submission gap. The omission does not make the package dirty. Check the revision and dependencies before attributing any impact.

## What reached the player?

Request the exact build's source revision, cook records and staged or installed content inventory. Trace the actor into the cooked level or generated cell and its dependencies. OFPA is editor-side, so do not require matching external package filenames in the build.

Compare runtime streaming and layer records from that build. Leave the cause open without a link. Neither a working PIE mesh nor a partial submission settles a cook exclusion.
