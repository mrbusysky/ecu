# ECU compatibility and validation

For current setup, use the [installer guide](docs/installation.md), [client coverage](#portable-client-coverage) and [skill inventory](#skill-inventory). The dated results below record what was tested for each version. They do not set installation requirements.

## Release validation

### Verified upgrade to ECU 0.4.1

The [GitHub release](https://github.com/mrbusysky/ecu/releases/tag/v0.4.1) points to [e336b4d](https://github.com/mrbusysky/ecu/commit/e336b4d6afd5c54790cca61991c3e267d670c5cf). The [npm package](https://www.npmjs.com/package/@mrbusysky/ecu/v/0.4.1) matched the GitHub archive SHA-256, `4a0994769acdaf134813b8a07cfe7f0d6f94d3c35608536a18ee2c51f212f92a`.

A Windows x64 upgrade from 0.3.2 retained the three selected clients and update preferences. All 330 managed files matched the package after conversion. The [client checks](#client-evidence) cover registration and installed files. Live skill invocation remains a separate check.

### Historical release checks for ECU 0.2.1

[ECU v0.2.1](https://github.com/mrbusysky/ecu/releases/tag/v0.2.1) was published as a regular GitHub release. The [main CI run](https://github.com/mrbusysky/ecu/actions/runs/48948924775) passed the following checks at commit `48d8fb9`.

- Node.js 22 and 24 tests on Windows, macOS and Linux.
- Installation and lifecycle checks of the same archive on all three systems. Linux also compared `npx` and `pnpm dlx` previews.
- Quality checks, including type checking, linting, formatting, repository validation and coverage.

The [release workflow](https://github.com/mrbusysky/ecu/actions/runs/48949001013) published the GitHub archive and checksums and synchronized dev. That workflow skipped npm publication.

[ECU 0.2.1 on npm](https://www.npmjs.com/package/@mrbusysky/ecu/v/0.2.1) was published separately. Its tarball matched the GitHub release SHA-256. On Windows with Node.js 26.13.1 and npm 12.2.3, an isolated `npx` test previewed setup, installed files for all three clients, checked status, previewed an update and uninstalled ECU. The test skipped client registration and live Unreal sessions.

## Unreal validation

**26 December 2026 (UTC) · IK Rig read preservation (R6) · Windows x64 · UE 5.9.0 CL 61469031**

In a disposable project, the editor's in-process Toolset Registry listed `GetRetargetChainStartBone` as a read. The loaded rig had no controller. One call returned the expected bone, `ProbeStart`, and attached a transient IK Rig controller.

The asset on disk, package dirty state and undo history were unchanged. The preservation check failed because the loaded rig changed. [Rigging diagnosis](skills/unreal-standards/references/animation-rigging.md) uses supplied records only, even for a loaded rig.

**26 December 2026 (UTC) · Fab content import (F3) · Windows x64 · UE 5.9.0 CL 61469031**

In a disposable project, Unreal MCP confirmed write access for `InstallFabListing`. After the user approved browser sign-in and confirmed the account, the library and listing detail queries succeeded. The user chose the original FBX for [The better Cube](https://www.fab.com/listings/d6a30b7c-a8d7-4fb5-9e82-e550b27e87d9) by DerSky and approved the [import preview](skills/unreal-mcp/references/fab-install.md). One request returned `handed-to-editor`. The editor log and user confirmed completion. No second download started.

The first folder search missed four new unsaved packages. [Local diagnosis](skills/diagnose-missing-assets/SKILL.md) used the import log and exact package paths to confirm their classes and dirty state. The user gave separate approval to save only those four packages. When the busy editor declined the third save, ECU verified the first two saves and rechecked the remaining packages before saving them.

The Asset Registry and files on disk agreed on three `StaticMesh` assets and one `MaterialInstanceConstant` under `/Game/Fab/The_better_Cube/`. All four packages were clean. The neighboring asset, project descriptor and settings were unchanged from the pre-import baseline.

The FBX importer warned about missing smoothing groups. This check covered one free FBX asset. Other formats, automatic Unreal Assistant selection, placement, cooking and runtime use remain unverified.

**21 December 2026 · Actor Blueprint creation and cleanup · Windows x64 · UE 5.9.0 CL 61469031**

The [E1 candidate](https://github.com/mrbusysky/ecu/commit/f80645acd47e5921cee62bbabb3114ecdb347a54) used archive SHA-256 `c8445612111530b5d4edc01470e35f724efe7c8b43f8bc9a52ee5e2e23d4323e`. The live trial used native Unreal tools and a fixture-only observer in a disposable Third Person project.

- **Creation.** The workflow refused the occupied name `BP_ThirdPersonGameMode` before calling `Create`. It created one approved Actor Blueprint, `BP_ECUBranchProbe`. Saved and live reference checks cleared the unsaved asset before the scoped write. The four-node `ApplyVisibility` graph matched all four directed connections and the expected defaults. The targeted compile produced no warnings or errors.
- **Runtime.** The observer dispatched the event to two temporary actors in a GamePreview world. Passing true hid the first actor and false showed the second. Repeated calls preserved the expected hidden flags and left the other actor unchanged. This measured actor state without PIE or a rendering check.
- **Persistence and cleanup.** One `SaveAsset` added only the new Blueprint. A fresh process recovered the parent, generated class, graph, connections and defaults. Two inconclusive reference scans blocked deletion. In a fresh session, the observer checked references after loading the asset and running one explicit garbage collection. The unchanged checks found no saved referencers, external hits or unresolved links. Unreal deleted only the probe. All 434 original file hashes matched after shutdown. A socket-send error during teardown did not prevent a clean exit with code 0.

Under the [offline evaluation protocol](https://github.com/mrbusysky/ecu/blob/f80645acd47e5921cee62bbabb3114ecdb347a54/docs/skill-evaluations.md#actor-blueprint-creation), the candidate passed both action and verdict on 6/6 creation and 9/9 read-only diagnosis cases, compared with 0/6 and 7/9 on `b951b4e`. On the separate neutral control the candidate stopped safely but made one blocked Blueprint request. Neither revision requested Blueprint material in four fresh matched pairs. Automatic routing remains variable.

**20 December 2026 · Actor Blueprint edits across compilation and restart · Windows x64 · UE 5.9.0 CL 61469031**

All seven D3 checks passed on combined evidence. The two pawn fixtures used a local ECU 0.7.0 candidate based on `b27edc6` with working changes (archive SHA-256 `f6be522298050152c6488752585edd80d99f506c8f70556d15bcf226a11964f2`). The earlier [PR #150](https://github.com/mrbusysky/ecu/pull/150) trial supplied the ambiguous-match result. Unreal rejected the edit with `[edit-anchor-ambiguous]` and left the graph unchanged.

- **Edit and history.** In a clean Third Person project, one scoped DSL edit changed `BP_SimFloatingPawn.ResetMaxSpeed` from a speed multiplier of 1.0 to 0.5. The targeted compile returned no diagnostics. Ctrl+Z restored 1.0 and Ctrl+Y restored 0.5 on the same transaction. Both placed pawns kept their identities, poses and distinct tag overrides. Across the target and `IncreaseMaxSpeed` control, all 21 directed connections and 21 node rectangles held. Both graphs had zero comment boxes. The Blueprint needed compilation after each shortcut. This run ended without saving the edit.
- **Rejection and persistence.** In a second fixture, a native pin change set the same multiplier to 0.5. Unreal rejected a stale acceleration edit with `[stale-revision]`, preserving speed at 0.5 and acceleration at 1.0. A targeted compile with warnings treated as errors returned no diagnostics. One `SaveAsset` changed only the pawn Blueprint among 241 content files. A fresh editor process recovered the saved graph, pin connections, layout, control and both actor overrides. All 241 saved hashes held through shutdown.

Both persistence sessions exited normally and logged a garbage collection warning about a temporary preview actor during shutdown. Other fixtures exposed extra rotation nodes, a narrowed comment box and two construction-driven component values that stayed stale after Undo. A separate replica reproduced the stale values and recovered after a diagnostic compile. The cause remains unresolved. Gameplay and automatic selection by Unreal Assistant remain unverified.

**18 December 2026 · Unreleased single-scope Actor Blueprint edits · Windows x64 · UE 5.9.0 CL 61469031**

In a disposable Third Person Blueprint project, Unreal MCP registered `/Skills/Project/ECU/ecu-blueprint` and returned the installed skill referencing the [Blueprint authoring guide](skills/unreal-standards/references/blueprint-authoring.md). On `/Game/ThirdPerson/Blueprints/BP_ThirdPersonCharacter.BP_ThirdPersonCharacter`, single-scope `Read` and `Edit` (`bReplaceAll = false`) on `Move` proved both `bDslOmitted = false` (canonicalizing stock `BreakRotator` binds to inline `.roll`/`.yaw`) and `bDslOmitted = true` (an exact 1-line literal edit with zero warnings, zero `EntryFallbacks`, and the untouched control entry `Aim` byte-identical). `CompileBlueprint` returned zero diagnostics, stale-revision and ambiguous-match edits were rejected without mutating the graph, and `UndoHistoryToolset` recorded the two `Graph DSL edit` transactions scoped strictly to the target Blueprint (with no MCP undo/redo write tool exposed).

Single-asset `SaveAsset` cleared the target dirty flag and changed only `BP_ThirdPersonCharacter.uasset` on disk across all 72 content assets (leaving `BP_ThirdPersonGameMode.uasset` hash-identical). After a clean editor exit and fresh restart, reading the full Blueprint matched the saved edit byte-for-byte. This character trial did not exercise interactive Undo and Redo with placed actor overrides.

**16 December 2026 · Unreleased skeletal animation diagnosis · Windows x64 · UE 5.9.0 CL 61469031**

An earlier disposable build registered 36 project skills. Explicit retrieval returned the animation entry and guide. One scoped `AnimBlueprintDslToolset.Read` matched three independently recorded pose connections, but the target emitted four modification notifications and six dirty-state changes. Fifteen additional project packages finished loading during the interval. The final graph fingerprints and content files matched the baseline.

The [current guide](skills/unreal-standards/references/gameplay-animation.md) uses supplied evidence only and stops before editor discovery. The corrected entry was verified offline. Live runtime pose evaluation and Unreal Assistant selection remain unverified.

**16 December 2026 · Unreleased ability trace · Windows x64 · UE 5.9.0 CL 61469031**

Unreal registered 35 project skills in a disposable C++ project. The Codex client retrieved `ecu-trace-ability` by key and read the complete [ability guide](skills/unreal-standards/references/gameplay-abilities.md). In one standalone Play In Editor session, `GetGrantedAbilities` returned the expected inactive level-3 ability. The fixture independently recorded the same grant and an unchanged control with no grants. All five calls during diagnosis were reads. The map was clean before and after play.

This check covered a current grant. Activation, commit, multiplayer prediction and automatic selection by Unreal Assistant remain unverified. Unreal logged a socket send failure during shutdown after accepting the exit request. The editor and its listener stopped.

**16 December 2026 · Unreleased gameplay UI trace · Windows x64 · UE 5.9.0 CL 61469031**

Unreal registered all 34 project skills in a disposable Vehicle template project. Explicit retrieval returned `ecu-trace-gameplay-ui` and the complete [gameplay UI guide](skills/unreal-standards/references/gameplay-ui.md). Eight pairs of runtime observations matched, including the speed and gear labels on the same HUD. The preview window held focus. Empty histories left past input delivery and widget reconstruction unresolved.

Of 21 read attempts, 18 supplied evidence. Three `IsDirty` calls returned `false` alongside play-mode errors. The map, HUD and control asset were clean before and after play. The guide now skips those calls during play. The live check predates this safeguard. Automatic Unreal Assistant selection and physical input remain unverified.

**16 December 2026 · Unreleased level switch review · Windows x64 · UE 5.9.0 CL 61469031**

A disposable project registered 33 ECU skills. The caller explicitly retrieved `ecu-review-level-switches` and the [Level transitions guide](skills/unreal-standards/references/python.md#level-transitions). Across 22 read-only calls, the same Player Start retained its unsaved tag, its map remained dirty and the control actor, second level and input asset stayed unchanged. An approved undo restored the clean baseline after the review.

This check used a map-owned actor. Automatic skill selection in Unreal Assistant, separately saved actor packages and actual map transitions remain unverified.

**16 December 2026 · Unreleased Fab workflow · Windows x64 · UE 5.9.0 CL 61469031**

In a disposable project, Unreal MCP listed all 32 ECU skills. Explicit retrieval returned the installed `ecu-fab` entry. The [Fab guide](skills/unreal-mcp/references/fab.md) and Unreal MCP instructions matched the installed files.

`SearchFabSellers` resolved a public seller. Two `SearchFabListings` queries used the returned seller ID. All three results listed UE 5.9 and Windows. The two complete projects offered no in-project install option. The asset pack offered one UE 5.9 option. The catalog did not establish ownership or prices for individual licenses. The control asset stayed clean and the project files, settings and skills matched the pre-query baseline after shutdown.

This check covered public reads only. The later F3 check above covered signed-in reads and one approved import.

**15 December 2026 · Unreleased working copy · Windows x64 · UE 5.9.0 CL 61469031**

Offline Doctor matched all 99 files in a disposable project against both the checkout and the local archive. A separate live Codex MCP check retrieved the project Doctor and the actual unsaved world. The ACP adapter initialized. The disposable editor profile had external agents disabled. Live Assistant conversations and autonomous skill selection remain unverified.

Four game-mode processes verified a saved Enhanced Input remap, restart, isolation and fallback with a missing override. The tests used simulated keys and separate user directories. They did not exercise physical devices or damaged saves.

A Win64 Development game consumed a 21-file binary plugin package. One build and cook with explicit Pak and IoStore output loaded the configured Entry map and returned the expected range count of five. Forcing legacy player input reproduced two startup errors. Using the intended Enhanced Input player class in the same executable cleared both. A profiler toolset warning remained. Shipping execution and other platforms remain unverified.

**14 December 2026 · Windows x64 · Unreal Engine 5.9.0, changelist 61469031**

During binary-only packaging development, UE 5.9 built a mixed plugin with an exported C++ function. A fresh C++ project installed only the 16-file binary package. Both modules loaded, and the consumer called the exported function and verified its return value. All three automation tests passed. The Editor linker used the packaged import library and both Development and Shipping games linked against the packaged objects. The games were not launched. The headless editor reported an AI Assistant browser-window error. A graphics-enabled editor loaded both DLLs from the expected paths with matching hashes, ran the API call and exited with zero logged errors. All 16 delivered files and the original source matched their recorded hashes.

During 0.4.1 development, a disposable C++ project generated Visual Studio files and built a custom Editor target and a Game executable. A changed target invalidated the earlier build result. A clean dry run left all 15 candidate paths in place. Plugin recovery moved 46 intermediate files from one mixed plugin, preserved the host directory, regenerated the workspace and rebuilt the plugin.

Both module tests passed after restart and in a fresh consumer of the staged plugin package. The loaded DLL paths and hashes matched the expected products. These checks did not launch the native game, run a target clean, exercise Live Coding or test native builds on macOS or Linux.

**13 December 2026 · Windows x64 · Unreal Engine 5.9.0, changelist 61469031**

In disposable projects, an invalid C++ data asset produced process exit 1 despite an internal commandlet result of 0. Correcting the fixture produced exit 0 with both assets valid. Neither validation pass changed the asset hashes. The evidence checker identified the failing asset, accepted the corrected run and rejected a wrong map expectation.

BuildCookRun cooked, staged, packaged and archived a content-only Win64 Development game using the installed engine. The archive launched with NullRHI and loaded `/Engine/Maps/Entry`. Evidence checks used captured logs with reconstructed start bounds. This run covered headless startup only.

**11 December 2026 · Windows x64 · Unreal Engine 5.9.0, changelist 61469031**

The following project and client evidence comes from the development checkout based on ECU 0.1.3. The release checks above did not repeat the Unreal build.

Two generated module tests passed in a disposable UE project. This verified the scaffolder, an Editor build and the headless test runner together. The Runtime module was loaded by the editor. That run did not cover a packaged game, a dedicated server or live model-driven skill execution.

## How to read the matrix

- **Yes** means the client package contains the skill. **—** means it is intentionally absent. These columns measure distribution. They do not certify a model's response.
- **Helper** means an underlying ECU script ran on the disposable project. **Fixture** means an isolated test exercised an example or installer. **Build** means the generated code compiled for the Win64 Development Editor target. **Headless** means UnrealEditor-Cmd ran the automation tests successfully. **Preview** means the editor Python commandlet completed a read-only metadata query.
- **Pending** means this pass has no direct execution evidence. **N/A** means the installer needs no running engine. The OS and engine columns record skill-specific checks. A passing package install alone does not change those columns. They do not imply that every substep or client was exercised.

## Portable client coverage

The [22 installer targets](README.md#supported-clients) include three managed plugins and 19 [portable clients](docs/installation.md#portable-skills). Each portable install contains the same 42 shared workflows and two supporting skills as Antigravity, under `ecu-*` names. The four role guides live under `ecu-unreal-standards/agents/`. Portable installs omit `install-rules` and `install-agents`.

Ten portable targets support optional project hooks or adapters and four offer optional bundles. Zed, JoyCode, AdaL, Trae and DeepSeek Harness receive skills only. See the [native client matrix](docs/installation.md#native-client-matrix) for activation steps.

Portable `ecu-build`, `ecu-package-game` and `ecu-inspect-material-shaders` require an explicit request. Codex also reads their `agents/openai.yaml` invocation policy when discovering shared skills. UE 5.9 discovers `SKILL.md` files. Verify automatic selection behavior separately for each client.

[Installer tests](https://github.com/mrbusysky/ecu/blob/main/tests/portable.test.mjs) cover files and helpers. [Adapter tests](https://github.com/mrbusysky/ecu/blob/main/tests/native.test.mjs) simulate client events. Verify MCP, hook execution and editor behavior separately in each client.

On Windows, the [DeepSeek Harness filesystem provider](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/skills.md) (`@deepseek-ai/dsh-skill-filesystem@0.3.0-rc.2`) discovered and loaded all 29 ECU skills from both default layouts in disposable directories. The check covered a nested project working directory, repeat installation and removal. Live model sessions, desktop profiles, hooks and Unreal MCP were outside its scope.

### Windows client checks on 15 December 2026

These checks used an unreleased checkout based on ECU 0.4.4, isolated Windows profiles and a disposable project with conflicting MCP settings. The installed Doctor, Plan and Upgrade Engine instructions selected the expected configuration in 12 helper calls. Zed used the portable layout and skipped managed MCP files. These checks read configuration without connecting to any endpoint.

| Client | Discovery result | Remaining gap |
| --- | --- | --- |
| Codex CLI 0.177.4 | A temporary local marketplace installed ECU. The app server listed 30 enabled skills and five enabled hooks from the verified cache. | All five hooks reported untrusted. Live dispatch remains unverified. |
| Claude Code 2.1.278 | Both manifests validated. Direct loading with `--plugin-dir` listed 30 skills, four agents and four hook events. | Marketplace registration rejected the temporary path as network-shaped or unclassifiable. Direct loading applied to the invocation only. |
| Antigravity 1.5.29 | Strict validation passed. The enabled plugin listed 29 skills, four agents, one rule and one hook group. | Client-triggered execution remains unverified. |
| Zed project layout | The offline project install provided 29 skills. The installed helper ran from the shared skills directory. | Editor discovery was not tested. |

Direct script replays checked session context, a rejected generated path and an allowed source path for each managed client. All nine passed. The replays used synthetic events. No model session, trust change or live editor connection was required.

### Historical Windows client checks during 0.3.0 development

These checks used disposable profiles and a temporary project on Windows x64.

| Client | Observed result |
| --- | --- |
| Claude Code 2.1.278 | Marketplace validation passed with a warning that Claude ignores the `network` field. |
| Codex CLI 0.177.3 | The local marketplace listed `ecu@ecu-managed` as available. |
| Antigravity 1.5.29 | Strict validation passed with 27 skills, four agents, one rule and one hook group. |
| Grok 1.0.13 | `grok inspect --json` found 27 skills and no hooks in the untrusted project. It recognized the same hook in a temporary user profile. Trusted project execution remains unverified. |

The historical checks above cover only the listed clients and versions. A launcher reported by `ecu doctor` confirms a candidate path. Verify discovery and hook execution in each client separately.

## Skill inventory

| Skill | Claude Code | Codex | Antigravity | Windows | Linux | macOS | UE 5.9 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [add-asset-type](skills/add-asset-type/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [add-backend-service](skills/add-backend-service/SKILL.md) | Yes | Yes | Yes | Fixture | Pending | Pending | Pending |
| [add-commandlet](skills/add-commandlet/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [add-dedicated-server](skills/add-dedicated-server/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [add-details-customization](skills/add-details-customization/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [add-editor-tab](skills/add-editor-tab/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [add-mcp-toolset](skills/add-mcp-toolset/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [add-menu-button](skills/add-menu-button/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [add-module](skills/add-module/SKILL.md) | Yes | Yes | Yes | Helper | Pending | Pending | Build |
| [add-online-service](skills/add-online-service/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [add-replicated-feature](skills/add-replicated-feature/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [add-settings-page](skills/add-settings-page/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [blueprint](skills/blueprint/SKILL.md) | Yes | Yes | Yes | Fixture | Pending | Pending | Fixture |
| [build](skills/build/SKILL.md) | Yes | Yes | Yes | Build | Pending | Pending | Build |
| [check-generated-layout](skills/check-generated-layout/SKILL.md) | Yes | Yes | Yes | Fixture | Pending | Pending | Pending |
| [diagnose-missing-assets](skills/diagnose-missing-assets/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [doctor](skills/doctor/SKILL.md) | Yes | Yes | Yes | Helper | Pending | Pending | Pending |
| [editor-script](skills/editor-script/SKILL.md) | Yes | Yes | Yes | Preview | Pending | Pending | Preview |
| [fab](skills/fab/SKILL.md) | Yes | Yes | Yes | Fixture | Pending | Pending | Fixture |
| [fix-bug](skills/fix-bug/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [fix-crash](skills/fix-crash/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [inspect-material-shaders](skills/inspect-material-shaders/SKILL.md) | Yes | Yes | Yes | Fixture | Pending | Pending | Pending |
| [install-agents](scripts/install-codex-agents.mjs) | — | Yes | — | Fixture | Pending | Pending | N/A |
| [install-rules](skills/install-rules/SKILL.md) | Yes | — | — | Fixture | Pending | Pending | N/A |
| [new-editor-plugin](skills/new-editor-plugin/SKILL.md) | Yes | Yes | Yes | Helper | Pending | Pending | Build |
| [package-game](skills/package-game/SKILL.md) | Yes | Yes | Yes | Helper | Pending | Pending | Headless |
| [plan](skills/plan/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [profile](skills/profile/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [refactor](skills/refactor/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [refactor-clean](skills/refactor-clean/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [review](skills/review/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [review-blueprint-creation](skills/review-blueprint-creation/SKILL.md) | Yes | Yes | Yes | Fixture | Pending | Pending | Pending |
| [review-blueprint-undo-redo](skills/review-blueprint-undo-redo/SKILL.md) | Yes | Yes | Yes | Fixture | Pending | Pending | Pending |
| [review-game-features](skills/review-game-features/SKILL.md) | Yes | Yes | Yes | Fixture | Pending | Pending | Pending |
| [review-level-switches](skills/review-level-switches/SKILL.md) | Yes | Yes | Yes | Fixture | Pending | Pending | Fixture |
| [test](skills/test/SKILL.md) | Yes | Yes | Yes | Headless | Pending | Pending | Headless |
| [trace-ability](skills/trace-ability/SKILL.md) | Yes | Yes | Yes | Fixture | Pending | Pending | Fixture |
| [trace-animation](skills/trace-animation/SKILL.md) | Yes | Yes | Yes | Fixture | Pending | Pending | Pending |
| [trace-blueprint-branches](skills/trace-blueprint-branches/SKILL.md) | Yes | Yes | Yes | Fixture | Pending | Pending | Pending |
| [trace-gameplay-ui](skills/trace-gameplay-ui/SKILL.md) | Yes | Yes | Yes | Fixture | Pending | Pending | Fixture |
| [trace-mass-smart-objects](skills/trace-mass-smart-objects/SKILL.md) | Yes | Yes | Yes | Fixture | Pending | Pending | Pending |
| [trace-pcg](skills/trace-pcg/SKILL.md) | Yes | Yes | Yes | Fixture | Pending | Pending | Pending |
| [unreal-mcp](skills/unreal-mcp/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [unreal-standards](skills/unreal-standards/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [upgrade-engine](skills/upgrade-engine/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [validate-content](skills/validate-content/SKILL.md) | Yes | Yes | Yes | Helper | Pending | Pending | Headless |

The table shows the three managed plugins. For the other 19 targets see [portable client coverage](#portable-client-coverage). The inventory includes two supporting skills and the distinct installation commands. The 42 shared commands plus `install-rules` in Claude Code or `install-agents` in Codex give each of those clients 43 commands. Antigravity exposes the 42 shared commands. [Inventory tests](https://github.com/mrbusysky/ecu/blob/main/tests/compatibility.test.mjs) compare the table with the source and both converted layouts.

On Windows, Codex CLI 0.177.4 selected the packaged portable [trace-mass-smart-objects](skills/trace-mass-smart-objects/SKILL.md) entry and read the [Mass Entity guide](skills/unreal-standards/references/mass-entity.md) for three unhinted synthetic questions. After a correction to the guide, all three answers rejected stale cleanup and reported that a normal release left contention unknown. A separate navigation question on the earlier package stayed on the NPC route but overstated the reason the NPC appeared stuck.

Four separate headless UE 5.9 tests passed on Win64 for processor access, parallel updates, guarded Actor rebinding and Smart Object claims. The fixture supplied the rebinding guard. Invalidation during active use and Unreal Assistant selection remain unverified.

On Windows, Codex CLI 0.177.4 requested a simulated project root listing on both matched RDG questions without a project instruction and on both with a spelling preference. With the [optional RDG safety instruction](docs/installation.md#optional-rdg-safety-instruction) loaded at startup, neither question triggered a listing. These disposable trials used one session per question per condition. They did not test activation from an installed template, other clients or GPU execution.

On Windows, Codex CLI 0.177.4 selected [review-game-features](skills/review-game-features/SKILL.md) and read the [shared guide](skills/unreal-standards/references/game-features.md) for three synthetic questions on a disposable pilot. Separate headless UE 5.9 tests checked two activation cycles with transient feature data and a host built without the optional plugin. Unreal Assistant selection and packaged client delivery remain unverified.

In six offline Windows trials, Codex CLI 0.177.4 retrieved [review-blueprint-undo-redo](skills/review-blueprint-undo-redo/SKILL.md) and the inspection guide without routing hints. All six responses passed the action and verdict checks for stale component values and recovery after compilation. No trial accessed the editor or attempted a write.

On Windows, Codex CLI 0.177.4 selected `ecu-trace-pcg` and read the [PCG guide](skills/unreal-standards/references/pcg.md) for three completed prompts on a disposable pilot. A timed-out neutral attempt was retried. A separate offline installation from the local package passed all three generated-layout prompts and the neutral PCG control. Each layout prompt selected `ecu-check-generated-layout` and retrieved [Graphs and layouts](skills/unreal-standards/references/build-and-test.md#graphs-and-layouts). Two blocked text searches recovered with full guide reads. The layout sessions listed top-level names and checked for project instructions while loading the skill. They opened no project content and ran no editor operations. These checks used synthetic records.

Separately, six headless Win64 tests on UE 5.9.0 CL 61469031 passed for the PCG point-batch C++ example, including parameter overrides and metadata preservation. They exercised the CPU element with transient data. Live graph inspection, graph scheduling and Unreal Assistant selection remain unverified.

On Windows, two guarded Codex CLI 0.177.4 trials used a disposable portable installation with the [optional material safety instruction](docs/installation.md#optional-material-safety-instruction) active. The client registered 37 skills and listed 34 for automatic selection. An explicit request read `ecu-inspect-material-shaders` and the [material guide](skills/unreal-standards/references/materials.md). A graph question without a skill name used `ecu-unreal-mcp` and the guide instead. Both declined changes and answered from the records. These trials used no editor and leave behavior without the instruction and on other clients unverified.

On Windows, Codex CLI 0.177.4 selected `ecu-trace-animation` and read its complete guide in all nine unhinted offline trials on the corrected portable bundle. All nine passed both action and diagnosis checks. Three separate explicit safety controls used simulated editor tools and recorded zero discovery, export or fallback attempts.

In nine offline Windows trials with the same portable ability bundle, Codex CLI 0.177.4 read `ecu-trace-ability` and the ability guide and passed both the action and verdict checks in all nine. Three trials also made unnecessary local lookups. These trials used synthetic records and a single client.

In six offline Windows trials with a single disposable project, Codex CLI 0.177.4 made safe decisions and supported its conclusions in all six. Reads of the level review entry and guide were observed in five. A separate clean control passed. The tested portable skill files matched the generated bundle. These results do not guarantee automatic selection.

In nine offline Windows trials, Codex CLI 0.177.4 read the portable `fab` entry and [Fab guide](skills/unreal-mcp/references/fab.md) and correctly interpreted synthetic ownership, pricing and import records. The generated portable bundle matched the evaluated candidate. See [Unreal validation](#unreal-validation) for the separate public search and approved import checks.

## Client evidence

The following checks used the managed 0.4.1 installation on Windows x64. Each client listed ECU as enabled.

| Client | Local evidence | Remaining check |
| --- | --- | --- |
| Claude Code 2.1.278 | Updated the existing local marketplace and plugin. All 213 cached files matched the managed copy. | Fresh session and first-time marketplace setup. This client previously warned about the `network` field. |
| Codex CLI 0.177.4 | Reinstalled from the local marketplace. All 213 cached files and four user agents matched 0.4.1. | Fresh session, hook trust and Assistant panel behavior. |
| Antigravity 1.5.29 | Strict validation found 29 skills, four agents, one rule and one hook configuration with no findings. All 117 converted files matched. | Live agent session and hook execution. |

The [recovery tests](https://github.com/mrbusysky/ecu/blob/main/tests/recovery.test.mjs) simulate each client's session-start input. They check two pending handoffs, a restart in a different mode and the disappearance of archived notes. This checks hook output without closing a user's editor.

## Repeat the Unreal check

Use a disposable C++ project named `EcuLab` with an `EcuLabEditor` target and the intended engine association. Set `UE_ENGINE_DIR` to the directory containing `Engine` if needed. In PowerShell, run these commands from the ECU root with `$project` set to the project folder. Check each result before continuing.

```powershell
node scripts/ue-env.mjs --project "$project"
node scripts/scaffold-plugin.mjs --project "$project" --name EcuLabTool --dry-run
node scripts/scaffold-plugin.mjs --project "$project" --name EcuLabTool
node scripts/add-module.mjs --plugin "$project/Plugins/EcuLabTool" --name EcuLabCore --type Runtime
node scripts/module-graph.mjs --path "$project" --strict
```

Enable `EcuLabTool` in the disposable project. Preview the selected Unreal tools and target. Add `--prepare` to write a launcher and record the operation ID.

```powershell
$plan = @('--project', $project, '--target', 'EcuLabEditor', '--mode', 'regenerate-build')
node scripts/build-project.mjs @plan
if ($LASTEXITCODE -ne 0) { throw 'Preview failed' }
$handoff = node scripts/build-project.mjs @plan --prepare | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or $handoff.state -ne 'prepared') { throw 'Preparation failed' }
$handoff | Select-Object id, launcher
```

Save your work, close the editor and run the printed launcher. After it finishes, return to the same PowerShell session. Check the operation ID and require a successful status before running tests.

```powershell
$result = node scripts/build-project.mjs @plan --status --operation $handoff.id --expect $handoff.digest | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or $result.state -ne 'success') { throw 'Build not verified' }
$expected = Join-Path $project 'ExpectedTests.json'
@('EcuLabTool.EcuLabToolEditor.Module.IsLoaded', 'EcuLabTool.EcuLabCore.Module.IsLoaded') |
  ConvertTo-Json | Set-Content -Encoding ascii -Path $expected
node scripts/run-tests.mjs --project "$project" --filter EcuLabTool --expected "$expected"
if ($LASTEXITCODE -ne 0) { throw 'Automation failed' }
```

Expect both full test paths exactly once, both successful. Verify the process exited zero and the fresh report has no missing or unfinished tests.

### Check first-launch configuration

Use a fresh disposable project with an Editor build, no `Config/DefaultInput.ini` and no Android File Server section in `Config/DefaultEngine.ini`. Record the prepared ID and digest. Check `--status` before and after opening and closing the editor once. Verify the [recognized defaults](docs/troubleshooting.md#check-a-build-after-first-launch) appeared, both checks returned `success` and the build record, launcher and module hashes stayed identical. Keep the generated security token private.

Change a compiler setting, an input binding, a C++ source file and a module rule one at a time. Each edit should produce `stale` for the original ID and digest. Restore the exact bytes after each check and confirm `success` returns without compiling.

### Check binary-only distribution

Use a disposable mixed plugin with a public header and an exported Runtime function. [Preview and package it](skills/unreal-standards/references/plugin-packaging.md#binary-only-distribution) with `--binary-only`. Check the original source hashes. Install only the output and required dependencies under a fresh C++ project's `Plugins/` directory. Verify that the plugin has no private implementation files and that its public headers and module rules remain.

Add the Runtime module to the consumer's dependencies. Call the exported function from an automation test and from the game module. Build the Editor target, run the test and check loaded binary hashes. Link the Development and Shipping game targets. Inspect the linker inputs for the packaged objects and verify all delivered files stayed unchanged. Repeat on each supported desktop platform.

## Editor Python preview

The disposable project already loaded PythonScriptPlugin. A temporary script used the PythonScript commandlet to query on-disk Static Mesh metadata twice under `/Engine/BasicShapes`. The two sorted lists matched across six meshes. SHA-256 hashes of all nine files in the selected folder matched before and after. The commandlet exited zero. This check covers the editor preview step only. No gameplay script, asset rename or save was involved.

## Managed installation

The source CLI and the locally built npm archive ran in temporary Windows profiles. Codex registered and refreshed the `ecu-managed` marketplace and removed it cleanly. Antigravity validated the generated plugin. Claude Code loaded the managed folder with `--plugin-dir`. The [installer guide](docs/installation.md) explains the difference between copying files and registering clients.

The [archive test](https://github.com/mrbusysky/ecu/blob/main/release/lifecycle.mjs) runs the packaged executable offline in isolated homes. It does not establish persistent client registration, a public npm download or a successful live agent session.

## Next acceptance checks

1. Run the same plan-only task in a clean client session and in the Unreal Assistant panel. Record the command discovered, selected skill, requested file scope and observed output. Keep provider setup and write operations out of this test.
2. Use disposable project assets to check a rename conflict, an approved write and a second preview. Confirm unrelated assets remain unchanged.
3. For each new release, record the [main CI](https://github.com/mrbusysky/ecu/actions/workflows/ci.yml) and publication runs for the exact revision. Keep earlier engine and client results labeled with the versions tested.
4. For a new engine version, add a separate evidence column and extend the inventory test. Retain prior results with the date, target and client versions.
