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
| A managed file has edits | Save a personal copy first. Review `repair --replace-modified --dry-run` before explicitly replacing changed files. Uninstall preserves changed files. |
| Interrupted file operation | Run `repair`. A pending journal reverses incomplete writes before the next mutation. ECU stops at unexpected concurrent edits. |
| Invalid snapshot or journal | Preserve `~/.ecu` and collect the diagnostic. Recover from a known good backup before reinstalling. Avoid editing checksums or deleting state in place. |
| Operation already running | Let the other process finish. A later run can recover a lock left by an exited process. |
| Incorrect update | Preview `rollback --dry-run`, then use `rollback` and review any client refresh commands. |

## Client still shows an older version

The installer updates the managed files. Each client may keep its own cache or a running session with the old skills. Check the marketplace path, run the refresh commands printed for that client and [verify the enabled version](installation.md#verify-the-client-refresh). Check for a second manual copy before removing anything. Antigravity counts two supporting skills in addition to its 27 commands.

## Portable skills missing or listed twice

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

Project build handoffs use `Saved/ECU/BuildResult.json` and a platform launcher. The default build preview writes neither. Keep the record until the next session verifies the operation ID, inputs and outputs.

Rollback restores the previous recorded release. It cannot undo arbitrary changes made inside a client. Review registered marketplaces and project-level customizations separately.
