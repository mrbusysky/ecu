# Diagnose Unreal collision and Chaos

For diagnosis and proposal review, use supplied records only. Keep each incident tied to its world, frame, components and active shapes. Compare with a working control without borrowing its settings. Report the first supported explanation and the smallest missing record. Stop before discovery, simulation, capture, edits, rebuilds or saves.

## Diagnose a collision

1. **Participation.** Check the effective collision mode on each component. `QueryOnly` permits spatial queries, `PhysicsOnly` permits simulation, `QueryAndPhysics` permits both and `NoCollision` permits neither. Probe modes can report contacts without solving them. `QueryAndProbe` also permits queries, while `ProbeOnly` excludes them.
2. **Component pair.** Use each component’s response to the other’s object type. The less blocking response wins in `Ignore < Overlap < Block` order.
3. **Overlap events.** `BeginOverlap` requires `GenerateOverlapEvents` on **both components**. For each pair, show both flags by component name, even if one is unchanged. If either flag is off, the notification is suppressed even when the pair resolves to Overlap.
4. **Trace.** A single line trace by channel returns the first blocking hit. Only `Block` qualifies on that channel. Neither `Ignore` nor `Overlap` produces a blocking hit, regardless of event flags. Check ignored actors, path and collision geometry. For an object query check the requested object types instead.

## Review a proposed preset

Start the review with one comparison table. Use one row per current pair, including the working control. Keep the components in the same order and fill in both results for every row.

| Pair | Current responses → result | Proposed responses → result | Event flags | BeginOverlap now → proposed |
| --- | --- | --- | --- | --- |
| Mover + trigger | `Block + Overlap → Overlap` | `unknown + Block → unknown` | Mover on, trigger on | Yes → unknown |

Use the preset’s effective object type to recompute both responses. The default `BlockAll` changes the trigger from `WorldDynamic` to `WorldStatic`. If the mover’s response to `WorldStatic` is `Overlap`, the trigger can still fire. A preset change does not enable overlap events.

Discuss traces outside the table. A trigger can block a `Visibility` trace and still overlap a Pawn. `BlockAll` sets only the trigger’s side. Both components must respond `Block` to block movement.

Base every prediction on its row. For `unknown + Block`, ask for the missing response and keep the result unknown through the verdict. You cannot predict blocking or event loss from that pair.

## A fast body crosses a barrier

Ask which components and shapes actually collided or crossed paths. A Physics Asset and a Chaos Cloth Dataflow graph may both be named while neither participates. A static mesh or box component can provide independent collision. Establish the active bodies first. Only follow confirmed bindings into skeletal bodies or cloth simulation and its collision sources.

Check simulation participation, mutual blocking, movement method and any teleports. Compare travel per physics step or substep with barrier thickness along the path. Request time-aligned transforms, contact coverage and current continuous collision detection (CCD) settings. Missing contact records alone cannot establish tunneling. Consider CCD only for supported high-speed simulation cases. It cannot repair query filters or event flags.

Leave unverified causes open and wait for separate authorization before changing anything.
