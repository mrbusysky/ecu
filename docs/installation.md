# Install and update ECU

Use Node.js 22 or later with npm. Choose one source for the managed installer per client. You can also [register a checkout directly](../README.md#manual-checkout).

## Install from npm

Run the [official ECU package](https://www.npmjs.com/package/@mrbusysky/ecu) from a terminal. The wizard asks which clients to manage, whether to check for updates and whether to run registration commands. Review the plan before confirming.

```sh
npx @mrbusysky/ecu@latest setup
```

To preview the three original plugins without changing your installation, run the following instead. For a specific release, replace `@latest` with a published version.

```sh
npx @mrbusysky/ecu@latest setup --target all --dry-run
```

**Setup replaces the managed client list.** To add Codex while keeping existing clients, use `npx @mrbusysky/ecu@latest install --target codex`. If you skipped registration, follow the printed commands. Restart the selected clients and check your files with `npx @mrbusysky/ecu@latest status --offline`.

The `--offline` flag after an ECU command applies to ECU itself. `npx` may still contact npm to resolve or download the package. For an offline install, use a verified GitHub archive.

## Install from a GitHub release

1. Open [the latest release](https://github.com/mrbusysky/ecu/releases/latest). Under **Assets**, download `ecu-<version>.tgz` and `SHA256SUMS` from the same release. The source ZIP is a repository snapshot.
2. Open a terminal in the download folder. The examples use [v0.2.1](https://github.com/mrbusysky/ecu/releases/tag/v0.2.1). Substitute the filename of your download in each command.
3. Verify the archive before running it. Stop if the name or hash differs. On Windows, compare the PowerShell hash with the matching line in `SHA256SUMS`, ignoring letter case.

```powershell
Get-FileHash .\ecu-0.2.1.tgz -Algorithm SHA256
Get-Content .\SHA256SUMS
```

On Linux run `sha256sum -c SHA256SUMS`. On macOS run `shasum -a 256 -c SHA256SUMS`. Expect the downloaded archive to report `OK`.

### Preview and install

Choose **one** preview. Both commands run the local archive. The `--offline` after `setup` controls ECU. Package runners can have their own cache or network requirements.

```sh
npx --yes --offline --ignore-scripts --package=./ecu-0.2.1.tgz -- ecu setup --target all --offline --dry-run
```

```sh
pnpm dlx ./ecu-0.2.1.tgz setup --target all --offline --dry-run
```

Check the version, target list, proposed files and client commands. For a first install, replace `all` with your selection, such as `codex` or `claude,codex`, and preview again. **Setup replaces the managed target list.** To add a client to an existing installation, use a command such as `install --target codex`.

Remove only `--dry-run` from your chosen preview to apply it. Follow the printed registration steps for your clients. Check the installed version and confirm that `problems` is empty.

```sh
npx --yes --offline --ignore-scripts --package=./ecu-0.2.1.tgz -- ecu status --offline
```

Keep the archive for maintenance. The examples below use the checkout prefix `node cli/ecu.mjs`. With the download, replace that prefix with `npx --yes --offline --ignore-scripts --package=./ecu-0.2.1.tgz -- ecu` or `pnpm dlx ./ecu-0.2.1.tgz`.

## Install from a checkout

Run these commands from the root of a [cloned ECU repository](../README.md#managed-installation).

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

## Choose the integration

| Client | Managed behavior |
| --- | --- |
| Claude Code | Files live in `~/.ecu/current`. Register the `ecu-managed` marketplace or start Claude with `--plugin-dir` pointing at that folder. |
| Codex | Uses the same permanent folder. A refresh reinstalls the cached `ecu@ecu-managed` entry from that marketplace. Review changed hooks and refresh any project agents separately. |
| Antigravity | Writes converted plugin files under `~/.gemini/config/plugins/ecu`. The registration step runs strict validation. |

On Windows, `~` denotes the user profile. The three plugins use user-wide installation. By default the CLI prints the client commands. Use `--register` to execute them after the local files have been verified. Registration requires the client executables. An offline run cannot invoke them.

## Portable skills

Requires ECU 0.3.0 or later. From a checkout, replace `npx @mrbusysky/ecu@latest` with `node cli/ecu.mjs`. Omit `--project` for a user-wide install.

```sh
npx @mrbusysky/ecu@latest install --target kimi,opencode --project "/path/to/project" --dry-run
npx @mrbusysky/ecu@latest install --target kimi,opencode --project "/path/to/project"
npx @mrbusysky/ecu@latest status --project "/path/to/project" --offline
```

Use the root your client scans. Kimi uses the Git repository root and OpenClaw uses the workspace root. Check these defaults against any custom profile.

| Target | Client | User folder | Project folder |
| --- | --- | --- | --- |
| `kimi` | [Kimi Code](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/skills.html) | `~/.kimi-code/skills/` | `.kimi-code/skills/` |
| `cursor` | [Grok Build editor / Cursor](https://docs.grok.com/build/agents-window/skills) | `~/.cursor/skills/` | `.cursor/skills/` |
| `opencode` | [OpenCode](https://opencode.ai/docs/skills/) | `~/.config/opencode/skills/` | `.opencode/skills/` |
| `gemini` | [Gemini CLI](https://geminicli.com/docs/cli/tutorials/skills-getting-started/) | `~/.gemini/skills/` | `.gemini/skills/` |
| `copilot` | [GitHub Copilot](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills) | `~/.copilot/skills/` | `.github/skills/` |
| `grok` | [Grok Build terminal](https://docs.grok.com/build/whats-new) | `~/.grok/skills/` | `.grok/skills/` |
| `qwen` | [Qwen Code](https://qwenlm.github.io/qwen-code-docs/) | `~/.qwen/skills/` | `.qwen/skills/` |
| `mistral-vibe` | [Mistral Vibe](https://docs.mistral.ai/vibe/code/cli/skills) | `~/.vibe/skills/` | `.vibe/skills/` |
| `zed` | [Zed](https://zed.dev/docs/ai/skills) | `~/.agents/skills/` | `.agents/skills/` |
| `codebuddy` | [CodeBuddy](https://github.com/affaan-m/ECC/tree/main/.codebuddy) | `~/.codebuddy/skills/` | `.codebuddy/skills/` |
| `joycode` | [JoyCode](https://github.com/affaan-m/ECC/blob/main/docs/JOYCODE-GUIDE.md) | `~/.joycode/skills/` | `.joycode/skills/` |
| `hermes` | Hermes Agent | `~/.hermes/skills/` | `.hermes/skills/` |
| `openclaw` | [OpenClaw](https://docs.openclaw.ai/tools/skills) | `~/.openclaw/skills/` | `skills/` |
| `adal` | [AdaL](https://docs.sylph.ai/customize/plugins-and-skills/) | `~/.adal/skills/` | `.adal/skills/` |
| `kiro` | [Kiro](https://kiro.dev/docs/skills/) | `~/.kiro/skills/` | `.kiro/skills/` |
| `qoder` | [Qoder](https://docs.qoder.com/cli/Skills) | `~/.qoder/skills/` | `.qoder/skills/` |
| `trae` | [Trae](https://github.com/affaan-m/ECC/tree/main/.trae) | `~/.trae/skills/` | `.trae/skills/` |
| `pi` | [Pi Coding Agent](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/skills.md) | `~/.pi/agent/skills/` | `.pi/skills/` |

- `install` adds clients. `setup` replaces your selection. Use the same `--project` path for maintenance. Uninstall before moving a project because `~/.ecu/projects/` stores recovery records by path.
- Adding a user-wide skill client can update existing plugins to the same ECU version. Review the preview and run any printed refresh commands. A skills-only request always leaves registration to you, even with `--register`.
- `all` selects the three plugins. `portable` selects every row above. Zed’s shared `.agents/skills/` folder can cause duplicate entries in other clients.
- Keep `ecu-unreal-standards` for helpers, templates and role guides. Portable installs add no hooks or native subagents.
- Restart the client and run `ecu-doctor`. Installer checks cover files only. Test `list_toolsets` separately if your client supports Unreal MCP.

## Native hooks and plugins

Use only in a trusted project. Hooks run code with your permissions. Check the [client matrix](#native-client-matrix), select explicit IDs and review the files before removing `--dry-run`.

```sh
node cli/ecu.mjs install --target cursor,opencode --native --project "/path/to/project" --dry-run
```

Restart your client and review its trust prompts. ECU leaves existing unmanaged files alone and stops if a destination is occupied. A bundle needs a separate client-side install or link from the printed folder. Refresh copied bundles after updates and disable them in the client before removal.

`update` and `install` keep the current native choices. To return to skills only, run `setup --project "/path/to/project" --target LIST --dry-run` with **every** client you want to keep, then repeat without `--dry-run`. Use `rollback` with the same project path to restore the previous selection.

### Native client matrix

Context means a project reminder. Edit guards check recognized file tools for generated paths and weakened checks. Shell commands and arbitrary patches are outside that coverage. Formatting requires clang-format and a project config. These adapters use simulated event tests. Confirm discovery and behavior in your client.

| Client ID | Installation | Behavior |
| --- | --- | --- |
| [cursor](https://docs.grok.com/build/agents-window/hooks) | `.cursor/hooks.json` | Context, edit guard, C++ formatting |
| [grok](https://docs.grok.com/build/features/hooks) | `.grok/hooks/ecu.json` | Edit guard. The terminal can also load Cursor hooks. |
| [opencode](https://opencode.ai/docs/build/plugins/migrate-v1) | `.opencode/plugins/ecu.js` | Edit guard and C++ formatting. V2 needs the host’s `@opencode/plugin` SDK. |
| [pi](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/extensions.md) | `.pi/extensions/ecu.js` | Context, edit guard, C++ formatting |
| [kiro](https://kiro.dev/docs/chat/diagnostics/) | `.kiro/hooks/ecu.json` | IDE 1.x C++ save formatting |
| [copilot](https://docs.github.com/en/copilot/reference/hooks-reference) | `.github/hooks/ecu.json` | CLI edit guard |
| [qwen](https://qwenlm.github.io/qwen-code-docs/) | `.qwen/settings.json` | Context and edit guard |
| [mistral-vibe](https://docs.mistral.ai/vibe/code/cli/hooks) | `.vibe/hooks.toml` | Context and edit guard |
| [hermes](https://hermesagent.com/docs/developer-guide/plugins) | `.hermes/plugins/ecu/` | First-turn context. Requires project plugin discovery and activation. |
| [openclaw](https://docs.openclaw.ai/automation/hooks/writing-hooks) | `hooks/ecu/` | Workspace bootstrap context. Review and enable the hook in OpenClaw. |
| [kimi](https://www.kimi.com/code/docs/en/kimi-code-cli/customization/plugins.html) | `.ecu-plugins/kimi/` | Context and edit guard. Load with `/plugins install <folder>`. |
| [gemini](https://geminicli.com/docs/extensions/reference/) | `.ecu-plugins/gemini/` | Context and edit guard. Link as a Gemini extension. |
| [qoder](https://docs.qoder.com/cli/plugins-reference) | `.ecu-plugins/qoder/` | Session context. Use Qoder CLI’s `--plugin-dir <folder>`. |
| [codebuddy](https://www.codebuddy.ai/docs/cli/plugins) | `.ecu-plugins/codebuddy/` | Context and edit guard. Load as a local plugin. |

Zed, JoyCode, AdaL and Trae retain skills only. ECU does not change global hook settings, including [AdaL’s user-only hooks](https://docs.sylph.ai/features/lifecycle-hooks/).

## Manage the installation

Prefix each command with `npx @mrbusysky/ecu@latest`, `node cli/ecu.mjs` from a checkout, or the [local archive command](#preview-and-install). Run `status --offline` first if you are unsure which clients are managed.

| Command | Effect |
| --- | --- |
| `setup --target codex` | Set the exact list of managed integrations. Omitted targets lose their managed files. Preview first. |
| `install --target antigravity` | Add a target while retaining current selections. Uses the bundled version unless pinned. |
| `list-installed` | Show the selected integrations and stored versions. |
| `status` | Compare files with the managed snapshot and show pending recovery. |
| `doctor --offline` | Inspect Node, npm, [client launchers](https://github.com/mrbusysky/ecu/blob/main/docs/client-folders.md), plugin caches, UE 5.9 and toolchain hints. A missing launcher can mean a GUI-only install. A path does not confirm activation. |
| `versions` or `check --refresh` | Query npm for published versions or compare with a registry channel. GitHub releases are separate. |
| `update --dry-run` | Preview an update from npm. For GitHub releases use `update --offline --dry-run` with the newer archive. |
| `update --register` | Update managed files and refresh client registrations. |
| `update --offline` | Use the version bundled with the invoked CLI. Automatic downgrades are blocked. |
| `update --version X.Y.Z` | Explicitly request a published version, including a downgrade. A matching bundled copy works offline. |
| `repair` | Recover interrupted work and restore missing files from the local snapshot. |
| `rollback` | Swap to the preceding managed snapshot, including its client selection. |
| `uninstall` | Remove matching managed files. Preserve edited files, user content, configuration and recovery history. |
| `config` | Show update preferences. |

Every modifying CLI command supports `--dry-run`. The preview leaves the installation, persistent cache and client registrations untouched. Client commands shown in a plan may require an existing marketplace or an active client session. Review the commands before using them.

## Update a managed installation

### Update from npm

Preview changes to your existing clients first. Review the target version, files and registration commands before applying the update.

```sh
npx @mrbusysky/ecu@latest update --dry-run
```

If the plan looks right, run `npx @mrbusysky/ecu@latest update`. Follow the printed refresh commands, restart your clients and run `npx @mrbusysky/ecu@latest status --offline` to verify the result.

### Update from a GitHub release or checkout

Download and verify the new [GitHub release](#install-from-a-github-release). Use its filename in the runner prefix, then run `update --offline --dry-run`. Review the version, clients and changes. Repeat without `--dry-run` and follow the printed client refresh commands. Check `status --offline` and start a new client session. The offline update reads the version bundled with the CLI you invoked.

For a checkout, switch to the desired release in a clean checkout before running these commands. A plain `update` queries npm and can fail if the package is unavailable there.

```sh
node cli/ecu.mjs update --offline --dry-run
node cli/ecu.mjs update --offline
node cli/ecu.mjs status --offline
```

### Roll back or uninstall

Use `rollback --offline --dry-run` to preview restoring the previous snapshot, if one exists. Use `uninstall --offline --dry-run` to preview removing the managed installation. Repeat the chosen command without `--dry-run` only after review. Run the printed client commands separately to refresh or remove registrations. See [what stays on disk](troubleshooting.md#what-stays-on-disk) before removing backups.

## Migrate a manual checkout

1. Check the source folder and back up any local changes. Use a clean, trusted checkout. The CLI copies the supported plugin files from it and leaves its Git history alone.
2. Run `node cli/ecu.mjs migrate --from "C:\ecu" --target codex,claude --dry-run`. Replace the path and client list as needed.
3. Repeat without `--dry-run` once the preview is correct. A pre-existing file at the destination can be adopted only when its bytes match. Resolve mismatches first.
4. Register the new marketplace and verify discovery. Disable any duplicate manual registration in the client after the managed installation works. Project rules and custom agents remain under your control.

## Update preferences

These preferences apply to the npm registry. To follow GitHub releases, use the [manual update steps](#update-a-managed-installation). Checks default to off. Explicit `check`, `versions` and online `update` commands can contact npm. The stable channel follows `latest`. Beta also considers `next` when it is newer. A staged version is never selected automatically.

```sh
node cli/ecu.mjs config --checks on --channel stable
node cli/ecu.mjs config --skip 0.2.2
node cli/ecu.mjs config --skip none --remind-days 7
node cli/ecu.mjs config --remind-days 0 --checks off
```

With checks enabled, a project session reads the local cache. A detached helper can request the public package metadata at most once per day. Any notice appears in a subsequent session. Client network restrictions can prevent the refresh. Run `check --refresh` in a terminal if needed. No project data is sent to npm. No session installs an update.

Use `--offline` per CLI command or set `ECU_OFFLINE=1` in the client environment to prevent ECU's network lookups. Offline checks can display fresh cached data. See [troubleshooting](troubleshooting.md) for recovery and migration issues.
