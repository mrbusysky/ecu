# Changelog

All notable changes to ECU are listed here, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

**How to add to it:**

- Add each change under **Unreleased**, in the matching group: Added, Changed, Fixed or Removed.
- Keep the current version until release preparation moves **Unreleased** into a dated section.

## [Unreleased]

### Added

- Use `profile` to separate lighting differences from GPU costs in existing Nanite, virtual shadow map, Lumen, MegaLights and MetaHuman records.
- Review Geometry Scripting cuts for pooled mesh reuse, stale worker results, surface attributes and collision. The module checker now flags Runtime links to `GeometryScriptingEditor` and `ModelingComponentsEditorOnly`.
- Check a project-relative Blueprint compile list against up to 32 approved object paths with `check-evidence.mjs`. The check reads the list without launching Unreal.
- Review dialogue and quest references with `validate-content`. Check the target table, row and StateTree identity without triggering pending compilation.
- Verify an explicitly requested Win64 Shipping archive with `package-game`. Check the game receipt separately from the launcher and report missing startup evidence.
- Check dedicated server and two-client runs against distinct processes and the bound game port. Keep shared editor sessions safe during timeout cleanup.
- Trace CommonUI input configuration and MVVM subscriptions across respawn with `trace-gameplay-ui`. Review existing widget binding reports alongside live source records.
- Compare native Unreal occlusion with optional Vercidium Audio for material transmission and indirect sound paths in `plan`. Native-only projects keep a native approach.
- Trace IK Retargeter chains, root motion and Control Rig output from supplied records with `trace-animation` or `fix-bug`. Check whether Experimental UAF integrations ran before attributing a pose change to them.
- Diagnose Sequencer timing, camera bindings and Movie Render Graph teardown from supplied records with `fix-bug` or `editor-script` before changing a sequence.
- Diagnose missing World Partition actors from supplied streaming, Data Layer and HLOD records. Check external packages for unsaved work and incomplete submissions before a map switch or reload.
- Diagnose Unreal collision responses, missing overlap events and trace misses from supplied records with `fix-bug` or `review`. Check what the evidence supports before recommending changes to Chaos physics.
- Ask `fab` to preview an owned or free content import into a specific Unreal project. After you approve the exact selection, ECU can request the download and help verify what arrived. Saving new unsaved packages requires separate approval of the exact list. Searches, comparisons and status reports stay read-only.

## [0.8.1] - 2026-12-25

### Changed

- When recommending removal of a layer, the C++ reviewer explains which adapters must stay and why.
- When asked to make existing source code leaner or faster, `profile` now reports ranked findings and what must stay, then asks for approval before writing a patch. Questions about Niagara systems, material graphs, PCG graphs or measurement keep their usual format.
- `profile` rejects or holds a change with inconclusive timing or skipped checks, and suggests more timing runs only if the speed goal still matters.
- `refactor-clean` now states that an earlier test pass does not prove that Blueprints, assets, Game Features or config don't use the code.
- The shared Unreal standards now ask for a reason when a change is placed in a function or layer, and when a thin layer is kept.

## [0.8.0] - 2026-12-21

### Added

- `review-blueprint-creation` checks proposed names and creation status. `trace-blueprint-branches` compares branch predictions across instances. Both use supplied records only.
- The `blueprint` skill can now guide creation of one approved Actor Blueprint. It checks the parent, exact `BP_` name and destination before creation and requires separate verification of compilation, branch behavior, saving and reopening.
- ECU now explains how UE 5.9 plugins can ship Markdown skills or generate instructions in C++, and how to check which copy a client retrieved while preserving project files and access restrictions.
- Planning and review now check C++ Render Dependency Graph passes and compute shaders for unsafe thread access, short-lived extraction destinations and missing GPU readback evidence. The optional `RDGInspection.md.tmpl` asks the agent to skip directory listings from the first request. ECU leaves project instructions unchanged.
- `trace-mass-smart-objects` checks Mass Entity processor access, deferred changes, Actor synchronization and Smart Object claims from supplied records. Planning and review share the same checks for late cancellation after another agent takes a slot.
- `review-game-features` checks optional Game Feature dependencies and traces missing or duplicate components across activation cycles using only supplied records. Planning, plugin setup and code review share the same Modular Gameplay guidance.
- `review-blueprint-undo-redo` checks supplied Actor Blueprint records for stale component values after Undo. Blueprint edit guidance now covers wiring, comment layout and instance overrides across compilation and Redo.
- ECU can plan and review Unreal PCG C++ elements. `trace-pcg` diagnoses missing, inconsistent or slow graph output across cells using supplied evidence only.
- `check-generated-layout` checks generated levels for repeatability and reachable exits from supplied records. Layout diagnosis stops before replay or validation.
- ECU's test writer can now use UE 5.9 CQTest fixtures with per-method setup, bounded waits and cleanup. The dependency stays private to editor builds.
- `ue-api.mjs` searches local Unreal C++ headers by symbol or partial name and reports candidate declarations, include paths, owning modules and deprecation notices.

### Changed

- **Prepare ECU release** now runs end to end. Leave `dev_sha` empty to release the current dev tip. The sync app opens the metadata PR and the `dev` → `main` PR, so their checks start without approval, and each PR merges only after its own checks pass and a fresh verification. Dev pushes only preview the version.
- A hand-made `dev` → `main` PR now fails the required title check while dev holds a prepared version or proposes a release.
- CI reuses results from retried PR checks, so a promotion no longer reruns everything after **Re-run failed jobs**.
- Local repository checks skip files that Git ignores, such as personal plans.

## [0.7.0] - 2026-12-18

ECU now supports explicitly requested, previewed single-scope edits to existing Actor Blueprints while keeping C++ as the default for new gameplay and read-only diagnosis unchanged.

### Added

- Single-scope Actor Blueprint edit guidance (`blueprint-authoring.md`) routed from `/ecu:blueprint` only on explicit request, with revision-bound `Edit` previews, directed pin-connectivity checks, `unreal.BlueprintGraphEditor` bypass prohibitions, separate compilation and single-asset save safeguards, plus three offline evaluation cases (`blueprintEditScope`, `blueprintEditFailure`, `blueprintEditConnectivity`). Read-only diagnosis and C++-first gameplay defaults remain unchanged.

### Changed

- Updated English and translated READMEs, `COMPATIBILITY.md`, `docs/troubleshooting.md` and `docs/ecu-overview.svg` to document approved single-scope Actor Blueprint edits alongside read-only diagnosis and live UE 5.9 verification results.

### Compatibility

ECU targets Unreal Engine 5.9. Single-scope Actor Blueprint edits were verified live on Windows x64 with UE 5.9.0 CL 61469031 in a disposable Third Person Blueprint project. See [COMPATIBILITY.md](COMPATIBILITY.md#unreal-validation) for the recorded checks. Interactive Ctrl+Z and Ctrl+Y across compile boundaries with placed actor overrides, and automatic selection by Unreal Assistant, remain unverified. Blueprint edits run only when you request them explicitly through the `blueprint` command. Read-only diagnosis stays the default.

## [0.6.0] - 2026-12-17

ECU now includes 35 shared workflows. You can follow a Blueprint call into C++, trace an asset that disappears after cooking, or check why a material update missed the mesh on screen. New gameplay development remains C++-first.

### Added

- Contributors can compare skill discovery by name and description across generated client layouts with `node quality/context.mjs --discovery`. The offline audit checks explicit-only actions and reports incorrect entries, policies and guide links.

- The `blueprint` command traces existing gameplay Blueprints and diagnoses errors without editing assets. Planning, bug diagnosis, review and C++ cleanup share its read-only guide. Three evaluation cases cover instance overrides, `Accessed None` and incomplete evidence about callers.
- Doctor can compare a client's skill entries and guides with the current ECU build, flag incorrect links and identify possible competing copies without changing installations.
- The read-only `diagnose-missing-assets` command traces a missing or incorrectly loaded asset from its source data through cooking, staging and the request that should reach its consumer. It shares the existing guidance for bug diagnosis, content checks, packaging and Unreal MCP.
- `trace-ability` diagnoses missing grants, stale avatars, activation, costs, cooldowns and prediction from existing Gameplay Ability System records. Bug diagnosis and Unreal MCP share its read-only guide. A companion guide checks Gameplay Tag matches inside and outside GAS.
- The read-only `fab` command searches listings, sellers and your Fab library, compares license prices and editor formats, and explains download and import status without changing your account or project.
- The read-only `review-level-switches` command compares live and saved actor values and identifies risks to unsaved work before switching, reloading or creating a level in Unreal Editor.
- `trace-gameplay-ui` traces focus, input routing, repeated callbacks and incorrect displays in UMG, Slate and CommonUI. It shares a read-only guide with bug diagnosis and Unreal MCP and skips unreliable package checks during Play In Editor.
- `trace-animation` diagnoses missing gestures using supplied records only. It distinguishes playback on the wrong mesh, disconnected slots and later blends that replace a pose. Bug diagnosis and Unreal MCP share its guide and skip live graph exports because a UE 5.9 read can temporarily modify the graph.
- Request `inspect-material-shaders` explicitly to trace material bindings, overrides and graph connections from supplied records. It preserves unsaved previews and distinguishes shader statistics from measured GPU time. Bug diagnosis, profiling, editor scripting and Unreal MCP share the guide. An optional instruction sets the same limits before skill selection.

### Changed

- Dev CI previews the next ECU version without editing files. The repository owner can request a signed release proposal for a specific dev commit. Merging the verified proposal still opens a separate review into main when enabled.
- Release checks now explain why nothing was published. Publishing retries check existing GitHub files before uploading and read the npm channel again before moving it.

### Fixed

- Codex now omits portable `ecu-build` and `ecu-package-game` from automatic selection while keeping both available by explicit request. Doctor reports missing or changed invocation policies.
- Editor scripting and Unreal MCP guidance now keep the current map open during previews and diagnosis. A separately approved switch or reload requires fresh package checks and an explicit policy that blocks the load on unsaved changes.

### Compatibility

ECU targets Unreal Engine 5.9. The installer uses Node.js 22 or later. Available Unreal MCP operations depend on the connected editor, enabled toolsets and permissions. Animation and material diagnosis use only records you provide.

Request material inspection, builds and game packaging explicitly. For material inspection, use `/ecu:inspect-material-shaders` in Claude Code, `$ecu:inspect-material-shaders` in the Codex plugin, `/ecu-inspect-material-shaders` in Antigravity or `ecu-inspect-material-shaders` by name in a portable client. The optional `MaterialInspection.md.tmpl` can guide an agent before skill selection. ECU leaves your project instructions unchanged.

### Upgrade and rollback

After publication, use `npx @mrbusysky/ecu@0.6.0` before each command below. The `--offline` flag tells ECU to use the bundled version. The first invocation of npx may still download the package from npm.

1. Preview with `update --offline --dry-run`. For a project installation, include the original `--project` path. Update Unreal project skills separately with `--unreal --project "path/to/project"`. Keep those scope flags for each subsequent command.
2. Review the changed files, preserve any local edits and repeat without `--dry-run`. Follow the client refresh instructions and start a new session. Check the installation with `doctor --offline`.
3. If a previous managed snapshot exists, preview `rollback --offline --dry-run`, then run `rollback --offline` to restore it. Review any text you copied into your own project instructions separately.

## [0.5.0] - 2026-12-15

### Added

- `doctor --unreal --project FOLDER` compares project skills and helpers with the invoked ECU copy, including same-version working changes. Test and settings guidance now covers warning severity and checking fields in the intended tab.

- ECU now distinguishes Live Coding readiness from compilation, protects active automation runs and checks the scope of selected-asset validation. Three evaluation cases cover these decisions.

- An opt-in `--unreal --project FOLDER` installation puts ECU's Markdown skills and helpers in `Skills/ECU`. Project skill updates, rollback and removal run independently of client installations.

- Details customization guidance covers mixed numeric edits, undo, locked inspectors and stale selections. Three evaluation cases check how agents distinguish callbacks, display state and actual writes.

- Editor batch guidance covers destination changes, partial saves and reference checks on reload. Enhanced Input guidance identifies the current UE 5.9 property for inspecting saved default bindings.

- Engine upgrade guidance covers Unreal's Open a Copy workflow and testing older packages with only the target engine installed. Three evaluation cases check installation evidence, destination collisions and migration claims.

- The module graph can check expected direct consumers with `--affected` and `--require-direct`. Three evaluation cases cover missing host dependencies, incorrect plugin selection and duplicate editor actions.

- Enhanced Input guidance covers startup class mismatches, saved remaps across restarts, respawn and menu changes. Three evaluation cases cover lost contexts, retained focus and incomplete device checks.
- Standalone packaging guidance checks local Pak and IoStore content, unintended Zen file-server dependencies and game log errors after a successful map load.
- The packaged installer test compares Unreal project skills and helpers with the checkout and verifies repair, rollback and removal alongside a separate client installation.
- Local save guidance covers version migration, user changes and recovery from interrupted writes. Game packaging diagnosis now uses existing logs to distinguish cook, archive and startup failures.
- Planning and testing now cover a playable session across two processes, including inventory restoration, menu input and device coverage.
- NPC and Niagara troubleshooting guides cover interrupted tasks, StateTree transitions, partial paths, visible effects and cleanup. Five evaluation cases check how agents handle incomplete evidence.
- Multiplayer checks cover duplicate requests, late joins, server build evidence and ability avatar replacement. Six evaluation cases include account changes and lost write responses.
- Content checks cover dialogue loops, trapped quest branches, seeded layouts and import verification. Five evaluation cases include source changes before import and recovery after partial saves.

### Fixed

- Release planning resumes after a verified maintenance sync when earlier dev changes already qualify for a release. Post-release syncs stay idle.
- Release metadata preparation now checks generated manifests without converting every skill with an older client adapter. Packaging still checks the full conversion.
- The packaged README links to the matching release's overview, translations and contributor guide. All 17 translated guides cover Unreal project skill previews, direct MCP tools, search mode and the separate panels for personal and shared settings.
- Unreal MCP guidance shows how to call a discovered toolset method in UE 5.9 search mode and verify the source of a retrieved skill.

- Settings guidance now distinguishes Editor Preferences from Project Settings. It checks per-user overrides, shared defaults and reset behavior after restarting.

- Portable formatters ignore events from another project. Setup, rollback and uninstall stop before removing the helpers of an edited native entry.

- Generated project checks select the current client's MCP configuration. Portable skills skip managed configurations. Codex reviewer links resolve to the converted role guide.

- ECU distinguishes HTTP reachability, a refused connection and an inconclusive probe. Doctor and MCP guidance cover direct tools and filtered results without inferring editor shutdown.
- CoreRedirect generation rejects unsupported cross-module member moves and identical reflected names. Plugin recovery recognizes paired UnrealBuildTool unity backups after checking both files.

## [0.4.4] - 2026-12-15

### Added

- DeepSeek Harness users can install 29 ECU skills with `--target deepseek` for a project or their user account. The installer detects `dsh` and leaves hooks, profiles and credentials untouched. If you use a DeepSeek model through another client, keep that client's ECU target.
- README guides in 17 additional languages, with client setup, Unreal MCP, plugin builds and packaging. The English README now includes an illustrated overview, weekly npm downloads and partner and sponsor links.

## [0.4.3] - 2026-12-14

### Added

- Package a precompiled UE 5.9 plugin with `/ecu:build --plugin OrbitCheck --package --binary-only`. The standard package still includes source. Binary-only packages retain public headers, module rules, generated headers and link inputs. Keep the complete output and test it in a fresh project on the same engine build and platform.

### Fixed

- Verify completed Editor builds after UE 5.9 first writes recognized input and Android File Server defaults. Changes to existing settings, C++ code, build rules or products still invalidate the result. Prepared launchers and Game builds keep their strict checks.

## [0.4.2] - 2026-12-14

### Fixed

- List all 21 installer targets on npm and explain portable skills, optional project integrations and client-specific update checks.
- Correct the README command and helper counts, repair package links and document client refresh checks, plugin recovery, build handoffs and expected automation tests.

## [0.4.1] - 2026-12-14

### Added

- Preview Unreal Editor and Game builds, prepare closed-editor launchers, regenerate IDE files, and check results against the current inputs and outputs.
- Support opt-in recovery for one source plugin’s Win64 x64 intermediates, a separate target clean dry run, staged plugin packaging and expected automation test names.
- Preview Editor, Runtime and mixed plugin layouts and verify plugin and game version metadata before building.

### Changed

- Only ECU’s `dev` branch can merge into `main`. The release bot submits version files and notes to `dev` first. Automatic return syncs require identical files on both branches.

### Fixed

- Fix Linux and macOS clean dry runs that treated a binary as a folder when checking source control.

## [0.4.0] - 2026-12-14

### Added

- Check existing C++ asset validation results with `validate-content` and archive Win64 Development games with `package-game`. The optional smoke check verifies the expected startup map.
- Trace downstream consumers with `module-graph.mjs --affected` and check fresh Unreal logs with `check-evidence.mjs`.

### Changed

- Planning and review now track downstream checks. Editor guidance limits redundant discovery, and backend fixtures cover contract mismatches.

## [0.3.3] - 2026-12-14

### Added

- Added Buy Me a Coffee alongside Patreon in the GitHub Sponsor menu, npm README and support guide.

### Changed

- Updated the README and support guide to link directly to the Patreon creator page.

## [0.3.2] - 2026-12-13

### Fixed

- Resolve matching Windows Unreal installs through Epic Launcher metadata and standard install folders when the registry is missing or stale. Check the project version before using a discovered engine.
- Keep Unreal Assistant sessions independent of terminal MCP settings. In external clients, respect the selected project and client, and report invalid settings without hiding valid fallbacks.
- Distinguish ACP adapters from client executables in Doctor. Add opt-in ACP and local MCP checks and remove the ignored Claude manifest field.

## [0.3.1] - 2026-12-13

### Changed

- Load Unreal reference sections as needed, group MCP discovery requests and reuse verification results while the project, build and editor state remain valid.
- Scope optional Claude rules to relevant project paths. Run `/ecu:install-rules` to update an existing installation.
- Reuse verified test results for unchanged promotions into `main`. Main still builds its own archive and tests installation on Linux, macOS and Windows.
- Skip release planning when syncing `main` back to `dev`. After GitHub publication, ECU can merge the sync automatically if only verified release metadata changed and all checks pass.

### Fixed

- Codex agents now use the active ECU folder after a move. Run `$ecu:install-agents` once to migrate older agents with fixed paths. Reinstalling identical agents leaves their files untouched.

## [0.3.0] - 2026-12-13

### Added

- Install 27 portable Unreal skills and four role guides for 18 additional clients, including Kimi Code, Grok Build (editor and terminal), OpenCode, Gemini CLI and GitHub Copilot. Use `--dry-run` to review user-wide or project destinations before writing files.
- Keep project updates, repair, rollback and removal separate from user-wide installations. Existing Claude Code, Codex and Antigravity installations retain their registration paths and the `all` shortcut.
- Opt into project hooks, extensions or local plugin bundles with `--native` for supported clients. ECU refuses to overwrite existing unmanaged settings.
- Discover setup instructions in each client folder in Git.
- Check client launchers with `ecu doctor --offline` and review supported hooks and installation options in the client guide.

### Changed

- Managed installations and release packages now build Codex skills and agents from source. For direct Codex registration from Git, run `node scripts/build-targets.mjs` after cloning or pulling.
- Adding a skill client now shows refresh commands if the install also changes existing plugin files.

## [0.2.2] - 2026-12-13

### Added

- Document installation, verification and updates with `npx @mrbusysky/ecu@latest` and link to the public npm package.
- Put the Discord invite and npm quick start at the top of the README and explain how to get member access.
- Publish the same tested archive to GitHub and npm after maintainer approval for npm. Document how to verify both releases and retry a failed publication.

### Changed

- Remove the temporary GPT-6.3 Astra workaround from the UE 5.9 setup guide. Keep the instructions for updating the CLI that Unreal Assistant uses.
- Check the source of PRs into main and open a reviewed sync PR back into dev after a successful promotion.
- Document verified GitHub downloads, offline installation and updates, client registration and release checks. Link archived release notes from the changelog.

## [0.2.1] - 2026-12-12

### Changed

- Explain branch names, commit summaries, PR titles and how to push changes with GitHub Desktop or Git.
- Combine dev promotion and release approval in one PR. Reuse the archive tested on main for signing and publication, then fast-forward dev when safe.
- Preview the version impact of PR titles and count each merged PR once. ECU now uses regular 0.x versions. Features and breaking changes advance the minor version before 1.0.
- Use the version tag as the GitHub release title and signed tag message. Show the release notes without a duplicate title.

### Fixed

- Create contributor branches without tracking upstream dev. The first push sets the contributor’s own remote branch as the destination for later pushes.

## [0.2.0-beta.3] - 2026-12-12

### Added

- Added Antigravity plugin metadata alongside Claude Code and Codex. The same build regenerates hooks and the icon, and release preparation updates all three plugin versions.

## [0.2.0-beta.2] - 2026-12-12

### Added

- Optionally sign a tag and publish a verified GitHub release after merging the reviewed release PR. npm automation has a separate switch.
- Use `ecu-<version>.tgz` for downloads and checksums while preserving the npm package name.
- Preview the next ECU version from commit history and optionally maintain a single draft release PR after main passes CI.

### Changed

- Added a first-PR walkthrough and shortened the checklist. Full verification and CI now run the focused tests once through coverage.

## [0.2.0-beta.1] - 2026-12-12

### Added

- Contributor installs now use a pinned pnpm version and a frozen lockfile. Strict TypeScript checks cover the lockfile validator and selected JavaScript helpers. The packaged CLI keeps its existing entry points.
- Bash and PowerShell setup wrappers forward options to the managed installer. The archive workflow tests the same package through npx and pnpm dlx.
- Shared development and release checks cover JavaScript, Markdown, shell scripts, PowerShell, workflow YAML, command inventories and generated files. Pull requests get a Conventional Commit title check.
- A managed ECU installer supports guided setup, migration, offline repair, rollback and removal for Claude Code, Codex and Antigravity. Optional update checks respect the selected release channel.
- The release workflow tests a single npm archive on Windows, Linux and macOS before manual publication. It verifies the signed tag, main CI, package integrity and release assets.
- Maintainers can rehearse releases locally, review submission feedback and check published packages weekly.

- A per-skill compatibility matrix, macOS CI jobs and portable editor fixtures cover distribution and test behavior.
- Local installation guidance includes Codex reinstalls and Claude Code session loading.
- `add-backend-service` and `backend-services.md` cover ownership, provider choices, offline fakes and retry behavior.
- `editor-script` and `python.md` cover editor-only automation, preview and recovery. `add-mcp-toolset` now includes a verified-API check for optional Python tools. Gameplay stays in C++.
- `fix-crash`, `profile` and `upgrade-engine` guide crash diagnosis, repeatable measurements and read-only migration assessments.
- Planning, doctor and review guidance connects the workflows. Rule installation covers editor scripts under `Content/Python/`. Tests check example outcomes and client conversion.

- **Multiplayer:** 3 new commands and 2 rule files, checked against the UE 5.9 engine source.
  - `add-replicated-feature`: replicated properties and RPCs, with the server checking every client request, and tests with several players.
  - `add-online-service`: Steam, Epic Online Services, Xbox, PlayStation, Nintendo and mobile features through Unreal's Online Subsystem, behind the game's own subsystem. It asks before adding any service.
  - `add-dedicated-server`: `Server` and `Client` targets, server-only code kept out of the client, and Windows and Linux server builds.
  - `networking.md`: authority and net modes, push-based replicated properties, RPCs, Iris, and multiplayer testing.
  - `online-services.md`: Online Subsystem or Online Services, the online plugins that ship with 5.9, configuration, secrets and testing.

  The standard (new rule 20), the planner and the reviewer use these rules. A server RPC that trusts a client value, or a trusted-server credential in the client, is a CRITICAL finding.
- **Engine build check:** `ue-env` reports `engineBuild` (`installed` or `source`), and `doctor` shows it. Dedicated servers need a source build.
- **Windows, macOS and Linux rules** (`platforms.md`):
  - commands and engine paths for each system;
  - shells: PowerShell, Command Prompt and bash/zsh syntax;
  - paths: letter case, spaces, long paths, line endings;
  - toolchains, and where Live Coding works;
  - writing C++ that builds on all three.

  The standard, `doctor`, `build` and the reviewer use these rules.
- **Source builds on macOS and Linux:** the engine is found from `Install.ini` when the `.uproject` uses an engine GUID.
- **The "engine not found" message** shows how to set `UE_ENGINE_DIR` in the user's own shell.
- `CONTRIBUTING.md` has rules for keeping ECU's own scripts working on all three systems.

### Fixed

- The test runner rejects stale, empty, partial or inconsistent reports and failed editor exits. Each run needs a fresh report path.
- Session startup prefers the active client's build handoff and identifies any other pending handoff.
- **Windows test failures** (the CI's Windows job):
  - Engine tool paths built for another platform now use that platform's separators. `engineTools` used to mix in the separators of the system it ran on.
  - A test no longer tries to delete the folder it is still working in, which Windows doesn't allow.

## [0.1.3] - 2026-12-11

The first versioned release. Earlier builds (0.1.0 to 0.1.2) were internal; their history is in git.

### Added

**Works in three agent tools, from one source**

- **Claude Code:** the plugin itself, with `.claude-plugin/`.
- **Codex:** installs straight from the ECU folder. Its files (`.codex-plugin/`, `.agents/plugins/`, `.codex-build/`, `hooks/codex-hooks.json`) are generated with `npm run build:targets`, and a test fails if they're out of date. ECU's agents install with `$ecu:install-agents`.
- **Antigravity:** `scripts/install-antigravity.mjs` converts ECU into an Antigravity plugin, with skills, subagents, a glob rule and hooks, in `~/.gemini/config/plugins/ecu`.

**Built for the Unreal Assistant panel**

- **In-editor mode.** ECU detects when it runs inside the editor (an `UnrealEditor` parent process; `ECU_IN_EDITOR` overrides). There it:
  - never closes the editor;
  - uses the panel's `unreal-mcp` tools with no config file;
  - hands full builds to you with a handoff note that the next session continues from.
- **Live Coding through the MCP:** function-body changes compile with `LiveCodingToolset.CompileLiveCoding`, and compile errors go to the build fixer.

**Commands (18)**

- **Setup:** `doctor`, `install-rules`.
- **Plan and build:**
  - `plan` waits for your OK;
  - `new-editor-plugin`, `add-module`;
  - `add-menu-button`, `add-editor-tab`, `add-details-customization`;
  - `add-settings-page`, `add-asset-type`, `add-commandlet`, `add-mcp-toolset`;
  - `build`.
- **Fix and improve:** `test`, `review`, `fix-bug`, `refactor`, `refactor-clean`.

**Agents (4):** planner, C++ reviewer (no shell), build-error fixer, test writer.

**The Unreal standard (10 rule files)**

- Epic's C++ Coding Standard, section by section. ECU's own additions are marked "(ECU)".
- Engine practices: threads and safe shutdown, performance, asset loading, profiling, console variables, deprecation, save-data versions.
- Modularity: one job per class, feature folders, one-way dependencies, no module or plugin cycles.
- Plugin structure, editor extensions (including MCP toolsets), asset naming, git and commits, build and test, security, UE6 readiness.
- C++ only. No new Blueprint exposure, and logic in plain C++, so a move to UE6 costs less.

**Hooks (they work in all three tools)**

- Session start: the project, the engine, the MCP state, in-editor mode, and any waiting handoff.
- Blocks edits to `Intermediate/`, `Binaries/`, `Saved/`, `DerivedDataCache/` and engine installs.
- Blocks edits that turn warnings or lint off.
- Stops MCP calls at once when the editor is closed.
- Runs clang-format, when the project has a `.clang-format`.
- **When the agent finishes,** checks only what it changed this session for:
  - debug output;
  - files over 800 code lines and functions over 50;
  - new module-dependency problems.

**Helper scripts:**

- project and engine discovery (`ue-env`);
- plugin and module scaffolding;
- headless tests;
- launching the editor;
- listing reflected symbols;
- CoreRedirect lines;
- the module dependency check (`module-graph`);
- the installers.

**Project files:**

- CI on Windows and Linux;
- issue and pull request forms;
- Dependabot;
- a Patreon Sponsor button;
- `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` and `SPONSORING.md`.

### Known limits

- Not yet run against a real UE 5.9 project from start to finish, in any of the three tools.
- The Antigravity plugin follows Antigravity's documentation, but hasn't been checked with `agy plugin validate` yet.
- UE 5.9's Unreal MCP and Toolset Registry are experimental, so their names may change.

[Unreleased]: https://github.com/mrbusysky/ecu/compare/v0.8.1...HEAD
[0.8.1]: https://github.com/mrbusysky/ecu/releases/tag/v0.8.1
[0.8.0]: https://github.com/mrbusysky/ecu/releases/tag/v0.8.0
[0.7.0]: https://github.com/mrbusysky/ecu/releases/tag/v0.7.0
[0.6.0]: https://github.com/mrbusysky/ecu/releases/tag/v0.6.0
[0.5.0]: https://github.com/mrbusysky/ecu/releases/tag/v0.5.0
[0.4.4]: https://github.com/mrbusysky/ecu/releases/tag/v0.4.4
[0.4.3]: https://github.com/mrbusysky/ecu/releases/tag/v0.4.3
[0.4.2]: https://github.com/mrbusysky/ecu/releases/tag/v0.4.2
[0.4.1]: https://github.com/mrbusysky/ecu/releases/tag/v0.4.1
[0.4.0]: https://github.com/mrbusysky/ecu/releases/tag/v0.4.0
[0.3.3]: https://github.com/mrbusysky/ecu/releases/tag/v0.3.3
[0.3.2]: https://github.com/mrbusysky/ecu/releases/tag/v0.3.2
[0.3.1]: https://github.com/mrbusysky/ecu/releases/tag/v0.3.1
[0.3.0]: https://github.com/mrbusysky/ecu/releases/tag/v0.3.0
[0.2.2]: https://github.com/mrbusysky/ecu/releases/tag/v0.2.2
[0.2.1]: https://github.com/mrbusysky/ecu/releases/tag/v0.2.1
[0.2.0-beta.3]: docs/releases/0.2.0-beta.3.md
[0.2.0-beta.2]: docs/releases/0.2.0-beta.2.md
[0.2.0-beta.1]: docs/releases/0.2.0-beta.1.md
[0.1.3]: https://github.com/mrbusysky/ecu/tree/81d2cb3
