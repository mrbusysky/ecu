# Install and update ECU

Use Node.js 22 or later with npm. Check the [22 supported targets](../README.md#supported-clients) and choose one source for the managed installer per client. You can also [register a checkout directly](../README.md#manual-checkout).

## Install from npm

Run the [official ECU package](https://www.npmjs.com/package/@mrbusysky/ecu) from a terminal. The wizard asks which clients to manage, whether to check for updates and whether to run registration commands. Review the plan before confirming.

```sh
npx @mrbusysky/ecu@latest setup
```

To preview the three managed plugins without changing your installation, run the following instead. For a specific release, replace `@latest` with a published version.

```sh
npx @mrbusysky/ecu@latest setup --target all --dry-run
```

**Setup replaces the managed client list.** To add Codex while keeping existing clients, use `npx @mrbusysky/ecu@latest install --target codex`. If you skipped registration, follow the printed commands. Restart the selected clients and check your files with `npx @mrbusysky/ecu@latest status --offline`.

The `--offline` flag after an ECU command applies to ECU itself. `npx` may still contact npm to resolve or download the package. For an offline install, use a verified GitHub archive.

## Install from a GitHub release

Download `ecu-<version>.tgz` and `SHA256SUMS` from the same [GitHub release](https://github.com/mrbusysky/ecu/releases/latest). The source ZIP is a repository snapshot.

Open a terminal in the download folder. On Windows, compare the PowerShell SHA-256 hash with the matching entry in `SHA256SUMS`, ignoring letter case. On Linux run `sha256sum -c SHA256SUMS`. On macOS run `shasum -a 256 -c SHA256SUMS`. Stop if the name or hash differs.

### Preview and install

Use the [versioned download commands](../README.md#install-from-a-github-release) for PowerShell, npx or pnpm. If you chose another release, substitute its filename throughout. Package runners may need a cache or network access even when ECU runs offline.

Keep the verified archive for maintenance. In the examples below, replace `node cli/ecu.mjs` with your chosen local archive command up to and including `ecu` for npx, or through the archive filename for pnpm.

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

Check the active plugin path before troubleshooting a shared project. A direct Claude Code load can succeed even when marketplace registration failed. A listed hook can still require trust review. Confirm actual dispatch separately from a manual script test.

Generated workflows pass `--harness claude`, `--harness codex` or `--harness antigravity` to `ue-env.mjs`. Check `mcpSource` before relying on a reported URL. Portable workflows pass `--harness portable` to skip managed MCP files. For manual calls, omitting the selector preserves the standalone search across clients. A URL in a file cannot confirm a working connection.

## Optional material safety instruction

The [material safety instruction](../templates/MaterialInspection.md.tmpl) has two paragraphs. The first limits diagnosis to supplied records. The second asks the agent to read the relevant local ECU skill and material guide before answering. ECU installs the template as a file. It never activates it or edits your project instructions.

The [material inspection command](../skills/inspect-material-shaders/SKILL.md) requires an explicit request. Use `/ecu:inspect-material-shaders` in Claude Code, `$ecu:inspect-material-shaders` in the Codex plugin or `/ecu-inspect-material-shaders` in Antigravity. Include the existing records and your question. The optional instruction also applies to other material diagnosis routes. It never selects the command for you.

| Installation | Template location |
| --- | --- |
| Checkout, unpacked archive or managed plugin | `templates/MaterialInspection.md.tmpl` under the ECU root |
| Portable skills, including optional bundles | `ecu-unreal-standards/templates/MaterialInspection.md.tmpl` under the active skills folder |
| Unreal project skills | `Skills/ECU/ecu-unreal-standards/templates/MaterialInspection.md.tmpl` under the project root |

Use one delivery method. For one task, paste both paragraphs before your question and existing records. For repeated use, review both paragraphs and add them once to a project instruction file your client already loads at startup. Preserve existing rules and resolve conflicts before adopting the text. A link alone requires the agent to read another file first.

Start a fresh session and check that each paragraph appears once in the initial context. If your client cannot confirm that, skip the project copy and use the request itself. The text guides the agent but cannot block tools or startup checks. For strict isolation, disable startup probes and limit the session to supplied records and local guidance reads.

After an update or rollback, compare your copy with the installed template if present. If you already use the original safety paragraph, add only the second paragraph to enable the guidance request. ECU leaves your copy in place even on uninstall. To opt out, remove only the text you added.

## Optional RDG safety instruction

For a Render Dependency Graph (RDG) or compute shader review using records you supply, the [RDG safety instruction](../templates/RDGInspection.md.tmpl) asks the agent to skip directory listings even while loading guidance. ECU installs the template but never activates it or edits your project instructions.

| Installation | Template location |
| --- | --- |
| Checkout, unpacked archive or managed plugin | `templates/RDGInspection.md.tmpl` under the ECU root |
| Portable skills, including optional bundles | `ecu-unreal-standards/templates/RDGInspection.md.tmpl` under the active skills folder |
| Unreal project skills | `Skills/ECU/ecu-unreal-standards/templates/RDGInspection.md.tmpl` under the project root |

To opt in, copy the paragraph once into an instruction file your client loads before choosing tools. Preserve existing rules and resolve conflicts first. Start a fresh session and confirm the paragraph appears once in the initial context. A link alone requires another lookup. For a single request, you can instead paste the paragraph before the records. That method remains unverified.

The instruction cannot block tools or client startup checks. If the agent lacks the [RDG guide](../skills/unreal-standards/references/rdg-shaders.md) path, supply it directly. After an update or rollback, compare your copy with the installed template if present. Your copy survives uninstall. To opt out, remove only the paragraph you added.

## Unreal project skills

Use this optional installation when an agent needs ECU through UE 5.9's Markdown skill registry. Check that `node cli/ecu.mjs help` lists `install --unreal` before you start. A checkout can include features that the published CLI with the same version lacks. If the option is missing, switch to a checkout or release that includes it.

From the ECU root, point the CLI at a trusted folder containing one `.uproject`. Everyone using that folder shares the project skills. The installer keeps ownership and rollback history in your user profile.

```sh
node cli/ecu.mjs install --unreal --project "path/to/project" --offline --dry-run
```

Review the preview, then repeat without `--dry-run` to install. This puts 42 workflows, two supporting skills and their scripts, templates and role guides under `Skills/ECU/`. It leaves your project descriptor, assets, client installations, hooks and agent settings alone. Use `--unreal` separately from `--target`, `--native` and `--register`.

In a connected editor, use the available `ListSkills` and `GetSkills` operations to verify `/Skills/Project/ECU/ecu-doctor`. Check that the returned source points to `Skills/ECU/ecu-doctor/SKILL.md`, especially when your client has another copy. Registration alone cannot establish which instructions an agent used.

For Blueprint inspection, look up `/Skills/Project/ECU/ecu-blueprint` and check that the returned `Skill file:` points to this project's `Skills/ECU/ecu-blueprint/SKILL.md`. The agent also needs to read `Skills/ECU/ecu-unreal-standards/references/blueprints.md`. You can ask about a supplied graph without an editor connection. Live graph inspection requires separate access to the editor's Blueprint tools.

For a separate request to create one Actor Blueprint or edit a single scope, verify that the same bundle includes `Skills/ECU/ecu-unreal-standards/references/blueprint-authoring.md`. Confirm the editor, destination and available tools before approving a preview. Installing the skill grants no permission to write.

For missing assets, verify `/Skills/Project/ECU/ecu-diagnose-missing-assets` resolves to `Skills/ECU/ecu-diagnose-missing-assets/SKILL.md` in the intended project. The entry uses **Trace a missing asset** in `Skills/ECU/ecu-unreal-standards/references/engine-practices.md`. You can supply a build inventory and logs without connecting an editor.

For [Game Feature reviews](../skills/review-game-features/SKILL.md), verify that `/Skills/Project/ECU/ecu-review-game-features` resolves to `Skills/ECU/ecu-review-game-features/SKILL.md` and that `Skills/ECU/ecu-unreal-standards/references/game-features.md` is readable. Supply existing records. No editor connection or feature activation is required.

For [level switch reviews](../skills/review-level-switches/SKILL.md), verify that `/Skills/Project/ECU/ecu-review-level-switches` resolves to `Skills/ECU/ecu-review-level-switches/SKILL.md`. Check that the agent can read **Level transitions** in `Skills/ECU/ecu-unreal-standards/references/python.md`. Supply the existing records for a read-only review. No Python execution or map change is needed.

For [ability diagnosis](../skills/trace-ability/SKILL.md), verify that `/Skills/Project/ECU/ecu-trace-ability` resolves to `Skills/ECU/ecu-trace-ability/SKILL.md`. Check `Skills/ECU/ecu-unreal-standards/references/gameplay-abilities.md` and, for tag comparisons, `gameplay-tags.md` in the same folder. Existing records are enough to start. Live inspection depends on the connected editor’s permissions and a verified actor reference.

For [Mass Entity and Smart Objects](../skills/trace-mass-smart-objects/SKILL.md), verify that `/Skills/Project/ECU/ecu-trace-mass-smart-objects` resolves to `Skills/ECU/ecu-trace-mass-smart-objects/SKILL.md` and the client can read `Skills/ECU/ecu-unreal-standards/references/mass-entity.md`. Diagnosis uses only the records you supply and needs no editor connection.

For [PCG output](../skills/trace-pcg/SKILL.md), verify that `/Skills/Project/ECU/ecu-trace-pcg` resolves to `Skills/ECU/ecu-trace-pcg/SKILL.md` and that `Skills/ECU/ecu-unreal-standards/references/pcg.md` is readable. For [generated layouts](../skills/check-generated-layout/SKILL.md), check `/Skills/Project/ECU/ecu-check-generated-layout`, `Skills/ECU/ecu-check-generated-layout/SKILL.md` and **Graphs and layouts** in `Skills/ECU/ecu-unreal-standards/references/build-and-test.md`. Both commands use supplied records. Neither requires an editor connection, regeneration or a validation run.

For [skeletal animation diagnosis](../skills/trace-animation/SKILL.md), check that `/Skills/Project/ECU/ecu-trace-animation` points to `Skills/ECU/ecu-trace-animation/SKILL.md` and the client can read `Skills/ECU/ecu-unreal-standards/references/gameplay-animation.md`. The skill works from supplied evidence only. It needs no editor connection or live graph export.

For [material inspection](../skills/inspect-material-shaders/SKILL.md), check the installed entry at `Skills/ECU/ecu-inspect-material-shaders/SKILL.md` and guide at `Skills/ECU/ecu-unreal-standards/references/materials.md`. If checking editor registration separately, the expected project key is `/Skills/Project/ECU/ecu-inspect-material-shaders`. Ask for the skill by name. Diagnosis needs only the records you provide.

For [gameplay UI diagnosis](../skills/trace-gameplay-ui/SKILL.md), verify that `/Skills/Project/ECU/ecu-trace-gameplay-ui` resolves to `Skills/ECU/ecu-trace-gameplay-ui/SKILL.md`. Check that the client can read `Skills/ECU/ecu-unreal-standards/references/gameplay-ui.md`. Try a question with existing widget and input records. No play session is required.

For [Fab comparisons](../skills/fab/SKILL.md), check that `/Skills/Project/ECU/ecu-fab` resolves to `Skills/ECU/ecu-fab/SKILL.md` and that the agent can read `Skills/ECU/ecu-unreal-mcp/references/fab.md`. Run `node cli/ecu.mjs doctor --unreal --project "path/to/project" --skill fab --offline` to check the installed files. Verify live Fab tool access separately.

For [approved Fab content imports](../skills/unreal-mcp/references/fab-install.md), also check for `fab-install.md` beside `fab.md`. The editor must expose the native installation tool with write access. A successful offline check establishes file availability only.

```sh
node cli/ecu.mjs doctor --unreal --project "path/to/project" --offline
node cli/ecu.mjs status --unreal --project "path/to/project" --offline
node cli/ecu.mjs update --unreal --project "path/to/project" --offline --dry-run
node cli/ecu.mjs repair --unreal --project "path/to/project" --offline --dry-run
node cli/ecu.mjs rollback --unreal --project "path/to/project" --offline --dry-run
node cli/ecu.mjs uninstall --unreal --project "path/to/project" --offline --dry-run
```

`status` checks the files against your installation record. `doctor` also compares them with the project bundle generated by the CLI you invoked, including uncommitted changes when run from a checkout. It reports the expected Doctor key and file. A matching copy without a local installation record stays unmanaged. See [how to interpret differences](troubleshooting.md#unreal-project-skills-differ).

Choose one operation and review its preview before applying it. An offline update uses the current checkout, including unreleased changes with the same version number. Use `repair` for missing files. If a file conflicts, back up and reconcile the local edits first. Removing the project bundle stops on modified files so an edited skill retains its helpers. Unmanaged files stay in place. Keep `--unreal` on every command here. Omitting it selects the separate client installation for that project.

After an update, run `doctor` with the CLI that supplied the update. After rollback, use the CLI that supplied the restored files. If you only have the newer CLI, use `status` to verify the restored installation and expect Doctor to report the differences. Save the archive checksum and `unrealSkills.sourceHash` when comparing builds that share a version.

## Portable skills

From a checkout, replace `npx @mrbusysky/ecu@latest` with `node cli/ecu.mjs`. Omit `--project` for a user-wide install.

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
| `deepseek` | [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/skills.md) | `~/.dsh/skills/` | `.dsh/skills/` |
| `pi` | [Pi Coding Agent](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/skills.md) | `~/.pi/agent/skills/` | `.pi/skills/` |

- `install` adds clients. `setup` replaces your selection. Use the same `--project` path for maintenance. Uninstall before moving a project because `~/.ecu/projects/` stores recovery records by path.
- Adding a user-wide skill client can update existing plugins to the same ECU version. Review the preview and run any printed refresh commands. A skills-only request always leaves registration to you, even with `--register`.
- `all` selects the three plugins. `portable` selects every row above. Zed’s shared `.agents/skills/` folder can cause duplicate entries in other clients.
- Each portable target receives 44 skill folders. The 42 shared workflows include `ecu-blueprint`, `ecu-diagnose-missing-assets`, `ecu-inspect-material-shaders`, `ecu-review-blueprint-creation`, `ecu-review-blueprint-undo-redo`, `ecu-trace-blueprint-branches`, `ecu-review-game-features`, `ecu-review-level-switches`, `ecu-trace-ability`, `ecu-trace-animation`, `ecu-trace-gameplay-ui`, `ecu-trace-mass-smart-objects`, `ecu-trace-pcg`, `ecu-check-generated-layout`, `ecu-fab`, `ecu-validate-content` and `ecu-package-game`. The supporting skills are `ecu-unreal-mcp` and `ecu-unreal-standards`. Keep the latter for helpers, templates and four role guides. The default install adds no hooks or native subagents.
- Request builds, game packaging and material inspection explicitly. In Codex with a shared portable folder, use `$ecu-build`, `$ecu-package-game` or `$ecu-inspect-material-shaders`. Each includes an [invocation policy](https://learn.chatgpt.com/docs/build-skills#optional-metadata) in `agents/openai.yaml` that excludes it from automatic selection in Codex. Other clients may rely on the instructions in `SKILL.md`.
- Restart the client and run `ecu-doctor`. Installer checks cover files only. For Unreal MCP, inspect direct tools first. In search mode use `list_toolsets` if needed.

### DeepSeek Harness

Use `deepseek` for the DeepSeek Harness CLI (`dsh`). If another client uses DeepSeek as its model provider, install ECU for that client instead. See [DeepSeek with OpenCode](../README.md#deepseek-with-opencode).

Run the preview at the Git root of your Unreal project, or from the directory where you start `dsh` for a project without Git. Check that the destinations are under `.dsh/skills/` before installing.

```sh
npx @mrbusysky/ecu@latest install --target deepseek --project . --dry-run
```

After reviewing the preview, install and verify from the same directory.

```sh
npx @mrbusysky/ecu@latest install --target deepseek --project .
npx @mrbusysky/ecu@latest status --project . --offline
```

Omit `--project .` throughout for the default user folder `~/.dsh/skills/`. If you have a custom `DSH_HOME`, use the project install. ECU manages the default user path. Project skills take precedence over user skills. Check for a second copy in `.agents/skills/` if a session loads an unexpected version.

Restart `dsh` and ask it to use `ecu-doctor` by name. The installer supplies portable skills and role guides. It leaves provider credentials, profiles, hooks and MCP configuration alone. Check editor connectivity separately. The `--native` option is unavailable for this target.

## Native hooks and plugins

Fourteen portable clients offer an opt-in project integration. Ten use hooks or adapters and four use bundles. Enable them only in trusted projects. Hooks run code with your permissions. Check the [client matrix](#native-client-matrix), select explicit IDs and review the files before removing `--dry-run`.

```sh
node cli/ecu.mjs install --target cursor,opencode --native --project "/path/to/project" --dry-run
```

Restart your client and review its trust prompts. ECU leaves existing unmanaged files alone and stops if a destination is occupied. A bundle needs a separate client-side install or link from the printed folder. Refresh copied bundles after updates and disable them in the client before removal.

`update` and `install` keep the current native choices. To return to skills only, run `setup --project "/path/to/project" --target LIST --dry-run` with **every** client you want to keep, then repeat without `--dry-run`. Use `rollback` with the same project path to restore the previous selection.

If removal would leave an edited hook, plugin manifest or adapter pointing at removed helpers, ECU stops before changing project files. Back up the named entry outside the managed folders. Restore its original managed contents or move the edited entry aside. Preview the operation again, then reapply only your own settings after removal. This also applies when `setup` or `rollback` drops an integration.

### Native client matrix

Context means a project reminder. Edit guards check recognized file tools for generated paths and weakened checks. Shell commands and arbitrary patches are outside that coverage. Formatting requires clang-format and a project config. The reported workspace must resolve to the project where the formatter was installed. Events for another project are skipped. These adapters use simulated event tests. Confirm discovery and behavior in your client.

| Client ID | Installation | Behavior |
| --- | --- | --- |
| [cursor](https://docs.grok.com/build/agents-window/hooks) | `.cursor/hooks.json` | Context, edit guard, C++ formatting |
| [grok](https://docs.grok.com/build/features/hooks) | `.grok/hooks/ecu.json` | Edit guard. The terminal can also load Cursor hooks. |
| [opencode](https://opencode.ai/docs/build/plugins/migrate-v1) | `.opencode/plugins/ecu.js` | Edit guard and C++ formatting. ECU uses `Plugin.define` from the host’s `@opencode/plugin` SDK when available. Otherwise it exposes the `tool.execute.before` and `tool.execute.after` hooks. |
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

Zed, JoyCode, AdaL, Trae and [DeepSeek Harness](#deepseek-harness) receive skills only. ECU does not change global hook settings, including [AdaL’s user-only hooks](https://docs.sylph.ai/features/lifecycle-hooks/).

## Check an Unreal project

In Unreal Assistant, run the ECU doctor skill to check the tools available in the current session. The editor can expose direct tools or search helpers such as `list_toolsets`. A missing helper alone cannot establish whether the editor is running. The editor can ask for approval the first time it starts an external agent.

In a standalone client, give the ECU doctor skill the project folder or the exact `.uproject` path. The project can be closed for engine and build checks. Live MCP tools require a running editor. Claude Code uses `.mcp.json`, Codex uses `.codex/config.toml` and Antigravity checks `.agents/mcp_config.json` before its user settings. ECU skips blank or malformed JSON files, reports warnings and leaves the files untouched.

For a versioned Windows project, ECU checks the registry, Epic's `LauncherInstalled.dat` and the matching folder under `%ProgramFiles%\Epic Games`. The major and minor numbers in `Engine/Build/Build.version` must match the project. An explicit `UE_ENGINE_DIR` overrides discovery. Fix or clear a mismatched override before retrying.

```sh
npx @mrbusysky/ecu@latest doctor --offline
npx @mrbusysky/ecu@latest doctor --probe-acp
npx @mrbusysky/ecu@latest doctor --project "/path/to/Game.uproject" --probe-mcp
```

The first command inspects files and launcher paths. `--probe-acp` starts the available adapters on PATH and requests ACP initialization only. On Windows, ECU uses the npm package entry point for supported adapter shims. Run it only with trusted local tools. `--probe-mcp` checks HTTP reachability once per distinct loopback endpoint, without following redirects. A response alone does not verify a tool call. Both probes require an explicit request and reject offline or dry runs.

## Manage the installation

Prefix each command with `npx @mrbusysky/ecu@latest`, `node cli/ecu.mjs` from a checkout, or the [local archive command](#preview-and-install). Run `status --offline` first if you are unsure which clients are managed.

| Command | Effect |
| --- | --- |
| `setup --target codex` | Set the exact list of managed integrations. Omitted targets lose their managed files. Preview first. |
| `install --target antigravity` | Add a target while retaining current selections. Uses the bundled version unless pinned. |
| `list-installed` | Show the selected integrations and stored versions. |
| `status` | Compare files with the managed snapshot and show pending recovery. |
| `doctor --offline` | Inspect Node, npm, [client launchers](https://github.com/mrbusysky/ecu/blob/main/docs/client-folders.md), plugin caches, UE 5.9 and toolchain hints. A missing launcher can mean a GUI-only install. A path does not confirm activation. |
| `doctor --target codex --skill blueprint --offline` | [Compare skill copies](troubleshooting.md#find-the-copy-a-client-might-be-using) for one client. Add `--project FOLDER` for project locations. For an Unreal skill use `doctor --unreal --project FOLDER --skill blueprint --offline`. |
| `versions` or `check --refresh` | Query npm for published versions or compare with a registry channel. GitHub releases are separate. |
| `update --dry-run` | Preview an update from npm. For GitHub releases use `update --offline --dry-run` with the newer archive. |
| `update --register` | Update managed files and refresh client registrations. |
| `update --offline` | Use the version bundled with the invoked CLI. Automatic downgrades are blocked. |
| `update --version X.Y.Z` | Explicitly request a published version, including a downgrade. A matching bundled copy works offline. |
| `repair` | Recover interrupted work and restore missing files from the local snapshot. |
| `rollback` | Swap to the preceding managed snapshot, including its client selection. |
| `uninstall` | Remove matching managed files. Preserve user content, configuration and recovery history. Edited native entries and edited Unreal project skills or helpers stop removal for review. |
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

### Verify the client refresh

For a managed plugin, check both the installer and the client.

1. Check `status --offline` for the installed version, selected clients and any problems. Run `doctor --offline` to check local tools and engine discovery.
2. Check the client separately. Run `claude plugin list`, `codex plugin list -m ecu-managed` or `agy plugin list` as applicable. Confirm the enabled version matches the managed install.
3. Restart the client and open a fresh session. Check for `validate-content`, `package-game`, `build` and `new-editor-plugin` in the [skill inventory](../COMPATIBILITY.md#skill-inventory).
4. If you installed Codex agents separately, compare the four files under `.codex/agents/` in the project or your home directory with `.codex-build/codex-agents/` in the active ECU folder. Preserve custom edits before refreshing changed agents with `$ecu:install-agents`.

For portable clients, repeat the project path on every maintenance command if you installed with `--project`. From that project root, preview the update and verify the same scope after applying it.

```sh
npx @mrbusysky/ecu@latest update --project . --dry-run
npx @mrbusysky/ecu@latest update --project .
npx @mrbusysky/ecu@latest status --project . --offline
```

Check the reported skill roots against the [client folders](#portable-skills). Restart the client and check that it finds `ecu-build`, `ecu-validate-content` and `ecu-package-game` once each. If you enabled [native integrations](#native-client-matrix), refresh copied bundles and verify hook activation separately.

If a client still reports the old version, see [client refresh troubleshooting](troubleshooting.md#client-still-shows-an-older-version).

### Roll back or uninstall

Use `rollback --offline --dry-run` to preview restoring the previous snapshot, if one exists. Use `uninstall --offline --dry-run` to preview removing the managed installation. Repeat the chosen command without `--dry-run` only after review. Run the printed client commands separately to refresh or remove registrations. See [what stays on disk](troubleshooting.md#what-stays-on-disk) before removing backups.

## Migrate a manual checkout

1. Check the source folder and back up any local changes. Use a clean, trusted checkout. The CLI copies the supported plugin files from it and leaves its Git history alone.
2. Run `node cli/ecu.mjs migrate --from "C:\ecu" --target codex,claude --dry-run`. Replace the path and client list as needed.
3. Repeat without `--dry-run` once the preview is correct. A pre-existing file at the destination can be adopted only when its bytes match. Resolve mismatches first.
4. Register the new marketplace and verify discovery. Disable any duplicate manual registration in the client after the managed installation works. Project rules and custom agents remain under your control.

## Update preferences

These preferences apply to the npm registry. To follow GitHub releases, use the [manual update steps](#update-a-managed-installation). Checks default to off. Explicit `check`, `versions` and online `update` commands can contact npm. The stable channel follows `latest`. Beta also considers `next` when it is newer. A staged version is never selected automatically.

Use the commands below independently from the checkout. Replace `VERSION` with the exact release you want to skip. Use `none` to clear the skipped version.

```sh
node cli/ecu.mjs config --checks on --channel stable
node cli/ecu.mjs config --skip VERSION
node cli/ecu.mjs config --skip none --remind-days 7
node cli/ecu.mjs config --remind-days 0 --checks off
```

With checks enabled, a project session reads the local cache. A detached helper can request the public package metadata at most once per day. Any notice appears in a subsequent session. Client network restrictions can prevent the refresh. Run `check --refresh` in a terminal if needed. No project data is sent to npm. No session installs an update.

Use `--offline` per CLI command or set `ECU_OFFLINE=1` in the client environment to prevent ECU's network lookups. Offline checks can display fresh cached data. See [troubleshooting](troubleshooting.md) for recovery and migration issues.
