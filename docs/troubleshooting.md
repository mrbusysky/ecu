# Troubleshoot a managed installation

For npm, run `npx @mrbusysky/ecu@latest doctor --offline --json`. From an ECU checkout, run `node cli/ecu.mjs doctor --offline --json`. If you installed from a [GitHub archive](installation.md#preview-and-install), use the same local runner prefix followed by `doctor --offline --json`. Redact personal paths before sharing results. The installation doctor examines the local tool setup. The in-client ECU doctor also checks the current Unreal project.

| Symptom | What to do |
| --- | --- |
| Registry returns 404 or `@latest` fails | Check the package name and run `npm view @mrbusysky/ecu version`. If your registry does not have the release, use the [downloaded archive](installation.md#install-from-a-github-release) or a checkout. For updates, run the new version's CLI with `update --offline --dry-run`. |
| Checksum differs | Compare the archive and `SHA256SUMS` from the same GitHub release. Download both again. Stop if the mismatch persists. A local rebuild can differ in line endings or executable permissions. |
| Setup finishes but the client cannot find ECU | Check `status --offline`, follow the registration commands printed by setup, restart the client and review any hook prompts. Check for duplicate manual and managed registrations. |
| No alert after opting in | Confirm the channel, skipped version, reminder date and offline setting. A session reads cached results. Use `check --refresh` for a registry check. For GitHub downloads, visit [Releases](https://github.com/mrbusysky/ecu/releases/latest). |
| Claude rejects the local path | Verify the updated Claude client. Try `claude --plugin-dir` with the absolute path to the managed current folder for one session. |
| A client command fails | Verified local files remain in place. Review the reported command count and inspect the client's marketplace and plugin list. Complete the outstanding steps only. |
| Codex shows an earlier version | Check `codex plugin list -m ecu-managed`. Refresh its local cache using the printed remove and add commands. Project agents with embedded paths need their own review. |
| Antigravity has an existing plugin | Compare the current folder with the migration source. Migrate matching copies. Back up differing files before moving them aside. |
| Editor discovery fails | Set `UE_ENGINE_DIR` to the folder containing `Engine`. A detected descriptor only establishes that a plugin exists on disk. |
| A file is missing | Run `repair --dry-run`, then `repair`. |
| A managed file has edits | Save a personal copy first. Review `repair --replace-modified --dry-run` before explicitly replacing changed files. Uninstall preserves ordinary edited files. |
| Locally modified native entry | Removal has stopped to keep the hook and its helpers together. Back up the reported file, restore the managed entry or move it aside, then repeat the [removal preview](installation.md#native-hooks-and-plugins). |
| Interrupted file operation | Run `repair`. A pending journal reverses incomplete writes before the next mutation. ECU stops at unexpected concurrent edits. |
| Invalid snapshot or journal | Preserve `~/.ecu` and collect the diagnostic. Recover from a known good backup before reinstalling. Avoid editing checksums or deleting state in place. |
| Operation already running | Let the other process finish. A later run can recover a lock left by an exited process. |
| Incorrect update | Preview `rollback --dry-run`, then use `rollback` and review any client refresh commands. |

## Client still shows an older version

The installer updates the managed files. Each client may keep its own cache or a running session with the old skills. Check the marketplace path, run the refresh commands printed for that client and [verify the enabled version](installation.md#verify-the-client-refresh). Check for a second manual copy before removing anything. When comparing Antigravity with the [skill inventory](../COMPATIBILITY.md#skill-inventory), count two supporting skills in addition to the shared commands.

## Find the copy a client might be using

Run the CLI from the checkout or package you want to compare. Use one [client ID](installation.md#portable-skills) and the short ECU skill name, such as `blueprint`. Omit `--skill` with `--target` to check all current entries. Add `--project` to include project locations where supported.

```sh
node cli/ecu.mjs doctor --target codex --skill blueprint --project "path/to/project" --offline
node cli/ecu.mjs doctor --target claude --offline
node cli/ecu.mjs doctor --unreal --project "path/to/project" --skill blueprint --offline
```

| Evidence | How to interpret it |
| --- | --- |
| `sourceVersion`, `installedVersion`, `declaredVersion`, `cacheVersion` | Compare the invoking CLI, installation record, plugin manifest and cache directory separately. Two builds can share a version. |
| `checkedFiles` and `modified` | Only files with recorded checksums contribute. Zero checked files leaves integrity unknown. Use `status` for the full managed installation. |
| `missingEntries`, `missingGuides`, `missingPolicies`, `different` | Compare each root with the CLI's generated entries, directly referenced guides and invocation policies. An intact older build can lack a new file. Repair restores the recorded files. Preview an update separately. |
| `unexpectedPolicies` | A skill has a local `agents/openai.yaml` that this build does not supply. Doctor reports its presence without reading it. Check whether it changes automatic selection in your client. This finding alone is advisory. |
| `incorrectRoutes` | Check the plugin manifest, skill name or literal guide and skill links against the intended build. Paths in local instructions are never used to choose files to open. |
| `competing` | More than one location contains the same task. Compare the exact skill name and entry path in the client. For example, Codex can show both `ecu:blueprint` and `ecu-blueprint`. Preserve shared copies used by other tools. |

The check covers versioned `ecu-managed` and `ecu-local` caches for Codex and Claude, the Antigravity plugin, or the selected portable client's user, project and applicable bundle folders. Codex and DeepSeek checks also include shared `.agents/skills` locations. The managed marketplace source is compared separately and excluded from competing copies. The focused Unreal check compares `Skills/ECU` and the same named entry directly under `Skills`. Other folders and custom paths stay outside the check.

`activeSkill` remains `unknown`. In Unreal, compare the registry key and returned `Skill file:` path with the expected project entry. In other clients, inspect the session's skill list and the file actually retrieved. A listing alone cannot prove selection.

This check runs locally without registration, repair, client launches or editor probes. Missing or changed files, routing mismatches and no client entry give a nonzero exit code. Competing copies alone are advisory. Linked, oversized or unreadable data can stop the check. Redact personal paths before sharing results.

## Codex lists a skill but cannot read it on Windows

Check the active copy with [Doctor](#find-the-copy-a-client-might-be-using). If PowerShell was blocked before it started, stop after the first denial. Retrying the same file under another spelling wastes context. For ordinary CLI use keep the configured Windows sandbox. A launcher using `--ignore-user-config` can drop that setting even when the session reports read-only access. Before an isolated trial, use the same approved Windows sandbox and PowerShell executable to read the skill and guide once. Stop if a read fails or the contents differ from the expected copy. Keep managed restrictions intact.

## Unreal project skills differ

Run `node cli/ecu.mjs doctor --unreal --project "path/to/project" --offline` from the checkout you want to compare. This reads the project bundle without running its helpers. A mismatch or an installation problem gives a nonzero exit code. The report distinguishes these cases.

- `problems` with a file key means a managed file differs from the installation record. Back up edits before reconciling them.
- `unrealSkills.missing` and `different` compare the project files to the invoked CLI's generated output. `retired` lists previously managed paths outside the current bundle. A clean installation can differ from a newer checkout even when both declare the same version. Preview `node cli/ecu.mjs update --unreal --project "path/to/project" --offline --dry-run` with the same project.
- `sourceHash` identifies the expected generated bundle. Only expected and previously managed paths are checked. `managed: false` means this user has no installation record. Coordinate with the project owner before replacing shared files.
- `activeSkill` stays unverified. Compare `expectedDoctorKey` and `expectedDoctorFile` to the result of a permitted registry read. Check the client's actual invocation separately.

If `status` reports a missing helper, preview `repair --unreal --project "path/to/project" --offline --dry-run`. Repair restores the recorded bundle. It does not switch to the invoking CLI's instructions. Use the [project update procedure](installation.md#unreal-project-skills) for that change. If a shared copy is unmanaged, agree on ownership before installing over it.

## Blueprint inspection is unavailable

- **Command missing.** Check the active client copy. For a [project installation](installation.md#unreal-project-skills), compare the returned file for `/Skills/Project/ECU/ecu-blueprint` with the project you intended. An older bundle may contain the guide alone.
- **Guide missing.** Check the sibling `ecu-unreal-standards/references/blueprints.md` (and `ecu-unreal-standards/references/blueprint-authoring.md` for explicitly requested Actor Blueprint creation or single-scope edits) in the project bundle. Use the Doctor results above to distinguish a missing file from a changed bundle.
- **No live reads.** Verify the responding editor and the tools visible to that client. A disabled external agent in Unreal Assistant leaves that route unavailable even when a terminal works. Preserve the setting and respect filtered tools. Supply a screenshot, graph excerpt or diagnostic for a limited answer.

## A missing asset diagnosis stops early

If the command is missing, [compare installed copies](#find-the-copy-a-client-might-be-using) with `--skill diagnose-missing-assets`. Check that the active entry can read **Trace a missing asset** in `unreal-standards/references/engine-practices.md` (`ecu-unreal-standards` in Antigravity, portable and Unreal project layouts). If the guide is unavailable, ECU can only use the evidence you supply.

For a missing icon, provide the package inventory for the affected build and the request log for the current widget. An editor listing alone cannot confirm shipment. A callback for a previous widget leaves the current request unresolved. Keep unsaved changes intact while collecting existing evidence.

## A level switch review stops early

Run `node cli/ecu.mjs doctor --unreal --project "path/to/project" --skill review-level-switches --offline` for project skills. For another client, [check the active copy](#find-the-copy-a-client-might-be-using). If the [Level transitions guide](../skills/unreal-standards/references/python.md#level-transitions) is missing, stop the review until the agent can read it.

Match the actor and map in both records. A dirty flag alone cannot identify the changed property. If the affected packages are unknown or the proposed load cannot explicitly fail on unsaved changes, keep the switch pending. Reloading the same map can lose work. Never reload it to obtain a comparison.

## An ability is listed but activation is unclear

For project skills, run `node cli/ecu.mjs doctor --unreal --project "path/to/project" --skill trace-ability --offline`. For other clients, [check the active copy](#find-the-copy-a-client-might-be-using). If the [ability guide](../skills/unreal-standards/references/gameplay-abilities.md) or a required [tag guide](../skills/unreal-standards/references/gameplay-tags.md) is unavailable, report the gap and stop with the supplied records.

An inactive grant cannot explain an earlier attempt. Match the run, player, component, spec and attempt. After respawn, compare the recorded avatar with the possessed pawn. For prediction, match the connection and prediction key to the server decision. If the inspector is unavailable or the actor reference is uncertain, leave the result open. Never retry activation as a diagnostic step.

## A montage starts but the pose is missing

For project skills, run `node cli/ecu.mjs doctor --unreal --project "path/to/project" --skill trace-animation --offline`. For other clients, [check the active copy](#find-the-copy-a-client-might-be-using). Verify the entry and [animation guide](../skills/unreal-standards/references/gameplay-animation.md) come from the same installation.

Compare the playback receiver with the animation instance driving the visible mesh. A supplied graph can show whether the slot connects to the output. To establish what actually moved, provide existing pose samples for the same frame, bone and space before and after the blend. Keep the result open if those records are missing.

The skill stops before editor discovery. A UE 5.9 graph read can create temporary nodes and restore the dirty flag afterward, even for an already loaded asset. Use existing screenshots, exports or logs. Do not trigger a new export to fill the gap.

## Material inspection is missing or stops early

Ask for [material inspection](../skills/inspect-material-shaders/SKILL.md) explicitly. Use `$ecu:inspect-material-shaders` for the Codex plugin or `$ecu-inspect-material-shaders` for shared portable skills. The [optional safety instruction](installation.md#optional-material-safety-instruction) guides the agent before selection and leaves this command manual.

For project skills, check the installation separately with `node cli/ecu.mjs doctor --unreal --project "path/to/project" --skill inspect-material-shaders --offline`. For other clients, [check the active copy](#find-the-copy-a-client-might-be-using). Confirm the entry and [material guide](../skills/unreal-standards/references/materials.md) come from the same installation.

If the guide is available but the answer is inconclusive, supply the smallest existing record that distinguishes the possibilities. For a brightness mismatch, match the parameter write to the instance bound to the visible slot in that frame. For an unsaved preview, a clean package cannot establish which pins are connected. Leave the preview intact.

## A gameplay UI trace stops at an unknown step

For project skills, run `node cli/ecu.mjs doctor --unreal --project "path/to/project" --skill trace-gameplay-ui --offline`. For other clients, [check the active copy](#find-the-copy-a-client-might-be-using). If the [guide](../skills/unreal-standards/references/gameplay-ui.md) is missing, use only supplied records.

Match the player, widget instance and time. If focus is known but the recipient is unclear, look for an existing dispatch record for that press. A replay cannot reconstruct it. For a wrong value, check which instance last wrote the field.

During Play In Editor (PIE), UE 5.9 can log play-mode errors while `AssetToolset.IsDirty` returns `false`. Leave package state unknown. Use existing checks from outside play when available. Never stop play to check.

## Fab results are incomplete

For an explicit import request, check for [the installation guide](../skills/unreal-mcp/references/fab-install.md) beside the comparison guide. If a request times out, check editor progress and existing files first. Repeating a completed request can reimport content.

- **Command or guide missing.** [Check the active copy](#find-the-copy-a-client-might-be-using) with `--skill fab`. Look for `unreal-mcp/references/fab.md` under the skill root, or `ecu-unreal-mcp/references/fab.md` in Antigravity, portable and Unreal project layouts.
- **Library or prices unavailable.** Public search can work while account reads are unavailable. Check the editor identity and exposed read tools. UE 5.9 can silently restore a saved session during a details or library query. Never use those reads to test sign-in. If the intended session is unclear, supply existing listing details instead.
- **Download reported but content missing.** A file choice starts no transfer. An editor handoff leaves completion pending. An existing transfer needs no second request. Check the matching import result, asset path and class. For content already in the project, use [local asset diagnosis](#a-missing-asset-diagnosis-stops-early).
- **Import finished but no files appeared in Content.** UE 5.9 folder searches can miss unsaved packages. Copies in `Saved/Autosaves` are for recovery. Ask ECU to verify the approved import against the log and exact package paths. Review the list of new unsaved packages before approving a separate save. Avoid downloading the item again.

## Enhanced Input errors at startup

On UE 5.9, a packaged game can load its intended map and still log `Null player input` when refreshing input modes. Check the class of the local controller's player input in the failing build. A legacy object can exist while the Enhanced Input subsystem reports no compatible input. Compare the controller override and packaged default with the intended input system. See [startup diagnosis](../skills/unreal-standards/references/enhanced-input.md#diagnose-startup-errors).

## Portable skills missing or listed twice

Codex keeps `ecu-build`, `ecu-package-game` and `ecu-inspect-material-shaders` available for explicit requests while omitting them from its automatic skill list. To check a shared copy, run `node cli/ecu.mjs doctor --target codex --skill build --project "path/to/project" --offline` or substitute `package-game` or `inspect-material-shaders`. Check the root alongside any reported `agents/openai.yaml` difference. If an older shared installation lacks the policy, preview an update with the CLI that includes it, using the original user or project scope. Preserve local edits and reload the client before checking again.

Check `status --offline` with the original `--project` path for a project install. Compare the reported folders with the [client paths](installation.md#portable-skills). Check for both user and project copies, a shared `.agents/skills/` folder or an old client-side bundle. Keep the intended scope and preview any changes before removing a duplicate.

If skills appear but hooks do not run, check whether the client has an [optional project integration](installation.md#native-client-matrix). A skills-only install does not activate hooks.

## Check a build after first launch

Run `node scripts/build-project.mjs --project "C:/Projects/Pilot" --status` from the ECU root. Reuse the original build options, operation ID and expected digest. The check reads the existing evidence without launching build tools or writing to `Saved/ECU/`.

For a successful Editor build, ECU also checks whether the original digest matches before UE 5.9 appended its stock Android File Server section or created the stock `Config/DefaultInput.ini`. ECU recognizes the exact input defaults verified on UE 5.9.0 CL 61469031 with Windows or Unix line endings. Other layouts can still report `stale`. Existing settings, source, build rules and products must still match. Game builds and prepared launchers keep strict input checks.

A `stale` result means ECU cannot verify the previous build. Inspect the differences and run a normal incremental build if needed. A clean or plugin reset is unnecessary for this check.

## Recover one plugin on Windows x64

Start with a normal build. Use `regenerate` for stale Visual Studio project files or `regenerate-build` to refresh and compile. If the problem persists and points to one source plugin, preview its recovery from the ECU root in an external terminal. Replace the example path and plugin name.

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot" --plugin OrbitCheck --mode reset-build
```

Review the exact plugin and inventory. Recovery moves only that plugin's `Intermediate/Build/Win64/x64` tree into a separate `.ecu-recovery-*` folder beside the project before regenerating and rebuilding the Editor target. Stop on unfamiliar files or a changed preview. Leave project and sibling plugin folders intact. Do not delete `Binaries`, `Intermediate` or `Saved` to perform this step.

Execution requires a closed editor, `--execute` and `--confirm` with the reviewed token. A target clean has a wider scope and requires its own preview. Run the [build and test checks](../COMPATIBILITY.md#repeat-the-unreal-check) on a disposable project to rehearse the workflow.

## What stays on disk

The `~/.ecu` folder contains shared session data and the managed installation. Avoid deleting the whole folder. `install-state.json` records checksums, the current snapshot and its predecessor. `versions/` stores verified file sets. `backups/` contains before and after data for replaced files and may include personal edits. Keep it private. `pending.json` records interrupted changes. `logs/` records local transaction summaries. `cache/` and `config.json` hold update metadata and preferences.

Unreal project skills live in `<project>/Skills/ECU/`. The user who installed them has a separate installation record and rollback history in `~/.ecu/projects/<project-hash>/unreal/`. ECU hashes the resolved project directory. Moving the project or switching users can leave the same files visible without a matching record. Use `doctor --unreal --project "path/to/project" --offline` before changing a shared copy.

Project build handoffs use `Saved/ECU/BuildResult.json` and a platform launcher. The default build preview writes neither. Keep the record until the next session verifies the operation ID, inputs and outputs.

Rollback restores the previous recorded release. It cannot undo arbitrary changes made inside a client. Review registered marketplaces and project-level customizations separately.
