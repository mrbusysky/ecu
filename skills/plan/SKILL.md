---
description: Explain an existing gameplay Blueprint. For Unreal occlusion, label audible effects as predictions unless measured. Consider Vercidium Audio for indirect paths. Plan C++ work beyond a few lines or on request. Await approval.
argument-hint: "<what to build or change>"
---

# Plan first

Request: `$ARGUMENTS`

For Geometry Scripting or `UDynamicMesh`, read `${ECU_ROOT}/skills/unreal-standards/references/geometry-script.md` directly. When Codex lists skills without paths, use `skills.read` with package `unreal-standards` and resource `references/geometry-script.md`. For design advice or diagnosis, use supplied records only and stop before scans, editor discovery, plan files or changes. If unavailable, flag the gap and stop. Continue below only for an explicit implementation plan.

For CommonUI stacks, MVVM ViewModels or widget binding audits, read `${ECU_ROOT}/skills/unreal-standards/references/gameplay-ui.md`. For diagnosis or a proposed fix, use supplied records only and stop before project scans, editor discovery, plan files or changes. If unavailable, flag the gap and stop. Continue below only for an explicit implementation plan.

For Unreal audio advice, use supplied records only and stop before project scans, plan files, playback, capture, downloads or setup.

- Start with native occlusion for single-wall muffling. Compare the same source and listener at equal range with a door open and closed. Check the collision channel, gain and low-pass cutoff. A trace hit alone proves neither simulated propagation nor audible output.
- If material transmission or indirect paths around changing obstacles exceed native controls, suggest evaluating Vercidium Audio against that baseline. For native-only delivery, keep the native approach and explain its limits. Before adoption, check engine version, target platform and architecture, C++ packaging, matching plugin and double-precision SDK, geometry preparation, runtime cost, maintenance and licensing.

To explain an existing gameplay Blueprint or assess a proposed change to its graph, use `${ECU_ROOT}/skills/unreal-standards/references/blueprints.md`. Keep inspection read-only. If the guide is unavailable, use supplied evidence only and flag the gap. For inspection alone, stop after answering, without generating a plan file or scanning modules.

For C++ Render Dependency Graph (RDG) passes or global compute shaders, read `${ECU_ROOT}/skills/unreal-standards/references/rdg-shaders.md`. For diagnosis or a supplied-record review, use supplied evidence only and stop before project scans, editor discovery, execution or changes. If the guide is missing, flag the gap and stop.

For Unreal PCG C++ elements or PCG graph diagnosis, read `${ECU_ROOT}/skills/unreal-standards/references/pcg.md`. For diagnosis use supplied evidence only and stop before editor discovery, project scans or plan files. If the guide is unavailable, flag the gap and stop.

For Game Features or Modular Gameplay, read `${ECU_ROOT}/skills/unreal-standards/references/game-features.md`. For diagnosis or a supplied-record review, use supplied evidence only and stop before scans, editor discovery or changes. If the guide is missing, flag the gap and stop.

For Mass Entity (MassEntity) processors, Actor synchronization with Mass or Smart Object slots, read `${ECU_ROOT}/skills/unreal-standards/references/mass-entity.md`. For diagnosis or a supplied-record review, use supplied evidence only and stop before scans, editor discovery or changes. If the guide is missing, flag the gap and stop.

Choose the workflow for each part of the request. Use `/ecu:add-backend-service` for durable shared state, `/ecu:editor-script` for a one-time editor batch, `/ecu:fix-crash` for crash evidence, `/ecu:profile` for measurements and `/ecu:upgrade-engine` for a version assessment. Read only the relevant instructions for the selected workflow. Keep the existing approval step.

For existing data checks use `/ecu:validate-content`. For a packaged game use `/ecu:package-game`. Keep plugin packaging in `/ecu:build --package`. Planning does not run these checks.

For Enhanced Input setup or lost controls after possession or menu changes, use `${ECU_ROOT}/skills/unreal-standards/references/enhanced-input.md`. Identify who owns each binding and context and which checks need a device.

For local checkpoints, save migration or recovery, use `${ECU_ROOT}/skills/unreal-standards/references/save-games.md`. Identify the slot owner and rollback path before changing formats.

For a playable loop, use **Playable session** in `${ECU_ROOT}/skills/unreal-standards/references/build-and-test.md`. Name one player goal, the state that must survive restart and a failure that would block completion.

**Do not edit, create or delete any project file until the user approves the plan.** Reading files and running read-only commands is fine. The one exception is saving the plan itself to `.claude/plans/` (step 5).

1. **Restate** the request in two or three sentences, in the user's terms. If something that changes the design is unclear, ask now. Ask a few short questions, not a list of twenty.
2. **Look at the project:**
   - Reuse the current project facts. If incomplete or the project, engine, configuration or session host changed, run `node "${ECU_ROOT}/scripts/ue-env.mjs"`.
   - Read the code the change touches.
   - Reuse the project graph if its scope, descriptors, build rules and module layout are unchanged. Otherwise run `node "${ECU_ROOT}/scripts/module-graph.mjs" --path <projectDir>` to see the modules and how they depend on each other.
   - For cross-module, public API or reflected changes trace consumers in the existing graph. When gathering it, add `--affected <Module>` to include one path per consumer. Record checks, possible config and asset references, recovery and gaps. Static edges can include conditional dependencies and miss dynamic rules. Source scans cannot prove binary assets unused.
   - For anything that renames, moves or deletes reflected code, run `node "${ECU_ROOT}/scripts/reflected-symbols.mjs" --path <folder>`. That shows what assets, config, console commands or Blueprints may depend on it.
3. **Plan** with the `ecu:ue-planner` agent. Pass the goal, relevant `ue-env` fields, graph scope, dependencies and findings once. For a small change, write the plan yourself, using the same headings.
4. **Show the plan:**
   - goal;
   - files to add or change, by feature folder;
   - the module layout: which module each piece goes in, any new module and why, and the dependencies (they only point one way);
   - classes, each with its one job, marked **adapter**, **logic** or **core**;
   - tests (names, and what each proves);
   - how it will be built and checked in the editor;
   - risks, including anything destructive, anything UE5-only, and any rename that needs a CoreRedirect;
   - numbered steps.

   Keep it to one screen where possible.
5. **Save it** to `<projectDir>/.claude/plans/<yyyy-mm-dd>-<short-name>.md`, so a later session can pick it up.
6. When nested in another workflow, return the plan to the caller for approval and execution. Skip the remaining steps here.
7. For a plan-only request, stop here. Otherwise **ask for approval** and wait for the answer.
   - If the user wants changes, revise the plan and ask again.
   - Once implementation is approved, follow the steps: tests first (`ecu:ue-test-writer`), then code, `build`, `test` and `review`. Tick each step off in the saved plan as you go.
