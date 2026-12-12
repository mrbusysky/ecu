# Install and update ECU

Use Node.js 22 or later with npm for the managed CLI. The repository's root package is private to npm. Run the following commands from an ECU checkout. They work before the first public release.

```sh
node cli/ecu.mjs doctor --offline
node cli/ecu.mjs setup --target codex,claude --dry-run
node cli/ecu.mjs setup
```

The wizard shows the detected tools, asks which clients to manage and previews the files and registration commands. It asks before applying changes. Select `all` for Claude Code, Codex and Antigravity. A comma-separated list has no spaces. Use `--target` for noninteractive operation. Use `--json` for machine-readable output.

From a checkout, choose the wrapper for your shell. Both forward options to `setup` and return its exit code. Omit the options to use the wizard.

```sh
bash install.sh --target all --offline --dry-run
```

```powershell
.\install.ps1 --target all --offline --dry-run
```

After the first **stable** npm release, choose either package runner. Both use the same `@mrbusysky/ecu` archive. No global ECU installation is required.

```sh
npx @mrbusysky/ecu@latest setup
npx @mrbusysky/ecu@latest status

pnpm dlx @mrbusysky/ecu@latest setup
pnpm dlx @mrbusysky/ecu@latest status
```

Use an exact published version to pin the installer. Use `@next` only for an intentional prerelease test after that tag exists. The package runner itself may contact npm. Use an existing local checkout or installed executable for disconnected use.

## Choose the integration

| Client | Managed behavior |
| --- | --- |
| Claude Code | Files live in `~/.ecu/current`. Register the `ecu-managed` marketplace or start Claude with `--plugin-dir` pointing at that folder. |
| Codex | Uses the same permanent folder. A refresh reinstalls the cached `ecu@ecu-managed` entry from that marketplace. Review changed hooks and refresh any project agents separately. |
| Antigravity | Writes converted plugin files under `~/.gemini/config/plugins/ecu`. The registration step runs strict validation. |

On Windows, `~` denotes the user profile. The CLI never edits a game project. Client registration is a separate step. By default the CLI prints the client commands. Use `--register` to execute them after the local files have been verified. Registration requires the client executables. An offline run cannot invoke them. Restart affected sessions at a convenient time.

## Manage the installation

Run each command after `node cli/ecu.mjs` in the checkout or after the published package name with `npx` or `pnpm dlx`.

| Command | Effect |
| --- | --- |
| `setup --target codex` | Set the exact list of managed integrations. Omitted targets lose their managed files. Preview first. |
| `install --target antigravity` | Add a target while retaining current selections. Uses the bundled version unless pinned. |
| `list-installed` | Show the selected integrations and stored versions. |
| `status` | Compare files with the managed snapshot and show pending recovery. |
| `doctor --offline` | Inspect Node, npm, client executables, cached installations, UE 5.9, plugin descriptors and toolchain hints. File presence alone cannot establish editor activation. |
| `versions` or `check --refresh` | Read registry history or compare the installation against the chosen channel. |
| `update --dry-run` | Preview the promoted version and affected files. A download can use temporary disk space. |
| `update --register` | Update managed files and refresh client registrations. |
| `update --offline` | Use the version bundled with the invoked CLI. Automatic downgrades are blocked. |
| `update --version X.Y.Z` | Explicitly request a published version, including a downgrade. A matching bundled copy works offline. |
| `repair` | Recover interrupted work and restore missing files from the local snapshot. |
| `rollback` | Swap to the preceding managed snapshot, including its client selection. |
| `uninstall` | Remove matching managed files. Preserve edited files, user content, configuration and recovery history. |
| `config` | Show update preferences. |

Every modifying CLI command supports `--dry-run`. The preview leaves the installation, persistent cache and client registrations untouched. Client commands shown in a plan may require an existing marketplace or an active client session. Review the commands before using them.

## Migrate a manual checkout

1. Check the source folder and back up any local changes. Use a clean, trusted checkout. The CLI copies the supported plugin files from it and leaves its Git history alone.
2. Run `node cli/ecu.mjs migrate --from "C:\ecu" --target codex,claude --dry-run`. Replace the path and client list as needed.
3. Repeat without `--dry-run` once the preview is correct. A pre-existing file at the destination can be adopted only when its bytes match. Resolve mismatches first.
4. Register the new marketplace and verify discovery. Disable any duplicate manual registration in the client after the managed installation works. Project rules and custom agents remain under your control.

## Update preferences

Checks default to off. Explicit `check`, `versions` and online `update` commands can contact npm. The stable channel follows `latest`. Beta also considers `next` when it is newer. A staged version is never selected automatically.

```sh
node cli/ecu.mjs config --checks on --channel stable
node cli/ecu.mjs config --channel beta
node cli/ecu.mjs config --skip 0.2.1
node cli/ecu.mjs config --skip none --remind-days 7
node cli/ecu.mjs config --remind-days 0 --checks off
```

With checks enabled, a project session reads the local cache. A detached helper can request the public package metadata at most once per day. Any notice appears in a subsequent session. Client network restrictions can prevent the refresh. Run `check --refresh` in a terminal if needed. No project data is sent to npm. No session installs an update.

Use `--offline` per CLI command or set `ECU_OFFLINE=1` in the client environment to prevent ECU's network lookups. Offline checks can display fresh cached data. See [troubleshooting](troubleshooting.md) for recovery and migration issues.
