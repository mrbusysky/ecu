# Troubleshoot a managed installation

Start with `node cli/ecu.mjs doctor --offline --json` from an ECU checkout. Redact personal paths before sharing results. The installation doctor examines the local tool setup. The in-client ECU doctor also checks the current Unreal project.

| Symptom | What to do |
| --- | --- |
| Registry returns 404 | The package or selected version may be unpublished. Use the checkout and inspect `versions` later. |
| No alert after opting in | Confirm the channel, skipped version, reminder date and offline setting. A session reads cached results. Use `check --refresh` for an immediate terminal check. |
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

## What stays on disk

The `~/.ecu` folder contains shared session data and the managed installation. Avoid deleting the whole folder. `install-state.json` records checksums, the current snapshot and its predecessor. `versions/` stores verified file sets. `backups/` contains before and after data for replaced files and may include personal edits. Keep it private. `pending.json` records interrupted changes. `logs/` records local transaction summaries. `cache/` and `config.json` hold update metadata and preferences.

Rollback restores the previous recorded release. It cannot undo arbitrary changes made inside a client. Review registered marketplaces and project-level customizations separately.
