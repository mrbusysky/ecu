<h1 align="center">
  <img src="docs/ecu-overview.svg" width="100%" alt="ECU for Unreal Engine — C++ development, read-only Blueprint inspection and approved Actor Blueprint creation and edits" />
</h1>

<p align="center">
  <strong>Build Unreal Engine 5.9 plugins and gameplay in C++. Inspect Blueprints read-only by default. On explicit request, preview and approve creation of one Actor Blueprint or a single-scope edit.</strong><br />
  ECU (Engine Control Unit) gives AI coding agents in 22 clients tools to trace bugs, inspect assets and review performance.
</p>

<p align="center">
  <strong lang="en">English</strong> ·
  <a href="docs/zh-CN/README.md" lang="zh-CN">简体中文</a> ·
  <a href="docs/zh-TW/README.md" lang="zh-TW">繁體中文</a> ·
  <a href="docs/ja-JP/README.md" lang="ja-JP">日本語</a> ·
  <a href="docs/vi-VN/README.md" lang="vi-VN">Tiếng&nbsp;Việt</a> ·
  <a href="docs/ar/README.md" lang="ar">العربية</a> ·
  <a href="docs/bn/README.md" lang="bn">বাংলা</a> ·
  <a href="docs/ko-KR/README.md" lang="ko-KR">한국어</a> ·
  <a href="docs/th/README.md" lang="th">ไทย</a><br />
  <a href="docs/de-DE/README.md" lang="de-DE">Deutsch</a> ·
  <a href="docs/es/README.md" lang="es">Español</a> ·
  <a href="docs/fr-FR/README.md" lang="fr-FR">Français</a> ·
  <a href="docs/it-IT/README.md" lang="it-IT">Italiano</a> ·
  <a href="docs/pl/README.md" lang="pl">Polski</a> ·
  <a href="docs/pt-BR/README.md" lang="pt-BR">Português&nbsp;(Brasil)</a> ·
  <a href="docs/ru/README.md" lang="ru">Русский</a> ·
  <a href="docs/tr/README.md" lang="tr">Türkçe</a> ·
  <a href="docs/uk-UA/README.md" lang="uk-UA">Українська</a>
</p>

<p align="center">
  <a href="https://discord.gg/p5sjzMGJkx"><img src="https://img.shields.io/badge/Discord-Join%20ECU-5865F2?logo=discord&amp;logoColor=white" alt="Join ECU on Discord" /></a>
  <a href="https://www.npmjs.com/package/@mrbusysky/ecu"><img src="https://img.shields.io/npm/v/@mrbusysky/ecu" alt="ECU version on npm" /></a>
  <a href="https://www.npmjs.com/package/@mrbusysky/ecu"><img src="https://img.shields.io/npm/dw/@mrbusysky/ecu?label=ECU&amp;logo=npm" alt="Weekly ECU downloads on npm" /></a>
  <a href="#partners-and-sponsors"><img src="https://img.shields.io/badge/Support-ECU-F0A133?logo=githubsponsors&amp;logoColor=white" alt="Support ECU" /></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-0.8.1-informational" alt="Version 0.8.1" />
  <img src="https://img.shields.io/badge/Unreal%20Engine-5.9-313131" alt="Unreal Engine 5.9" />
  <img src="https://img.shields.io/badge/C%2B%2B-gameplay-00599C?logo=cplusplus&logoColor=white" alt="C++ gameplay" />
  <a href="https://github.com/mrbusysky/ecu/actions/workflows/ci.yml"><img src="https://github.com/mrbusysky/ecu/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT license" /></a>
</p>

## Quick start

With Node.js 22 or later and npm, run the installer and choose your clients.

```sh
npx @mrbusysky/ecu@latest setup
```

[Installation options](#install) · [npm package](https://www.npmjs.com/package/@mrbusysky/ecu) · [GitHub releases](https://github.com/mrbusysky/ecu/releases/latest) · [Try a command](#start-here) · [See what changed](https://github.com/mrbusysky/ecu/blob/main/CHANGELOG.md)

**Adding another client?** [Find your target ID](#supported-clients) and use `install --target` to keep your current selection.

## Partners and sponsors

Sponsorship helps us test ECU on real Unreal projects and keep it compatible with new engine versions. [See what your support funds](https://github.com/mrbusysky/ecu/blob/main/SPONSORING.md).

<p align="center">
  <a href="https://www.patreon.com/cw/mrbusysky"><img src="https://img.shields.io/badge/Patreon-support-F96854?logo=patreon&amp;logoColor=white" alt="Support ECU on Patreon" /></a>
  <a href="https://buymeacoffee.com/mrsky"><img src="https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&amp;logoColor=black" alt="Buy Me a Coffee" /></a>
</p>

Want to partner on compatibility testing or contribute a sample project? [Join the ECU Discord](https://discord.gg/p5sjzMGJkx) and tell us which Unreal version, platform and coding client you use.

## Supported clients

ECU supports **22 installer targets**. Choose a target ID in parentheses. The three managed plugins install for your user account. The other 19 clients can load portable skills for one project or your whole account.

| Integration | Clients and target IDs |
| --- | --- |
| Managed plugins | Claude Code (`claude`), Codex (`codex`), Antigravity (`antigravity`) |
| Optional bundles | Kimi Code (`kimi`), Gemini CLI (`gemini`), CodeBuddy (`codebuddy`), Qoder (`qoder`) |
| Optional hooks | Grok Build editor / Cursor (`cursor`), OpenCode (`opencode`), GitHub Copilot (`copilot`), Grok Build terminal (`grok`), Qwen Code (`qwen`), Mistral Vibe (`mistral-vibe`), Hermes Agent (`hermes`), OpenClaw (`openclaw`), Kiro (`kiro`), Pi Coding Agent (`pi`) |
| Skills only | Zed (shared Agent Skills) (`zed`), JoyCode (`joycode`), AdaL (`adal`), Trae (`trae`), DeepSeek Harness (`deepseek`) |

All 19 portable targets get 42 workflows, two supporting skills and four role guides. Ask your client to use `ecu-plan` or `ecu-doctor`. Command syntax and skill discovery vary by client. Role guides describe separate review passes and do not start subagents.

To preview adding Cursor and OpenCode to the current project, run this from its root. Remove `--dry-run` after reviewing the paths.

```sh
npx @mrbusysky/ecu@latest install --target cursor,opencode --project . --dry-run
```

- **Choose the scope.** Omit `--project .` for a user-wide install. Use `install` to add clients and `setup` to replace a selection.
- **Choose the clients.** `--target all` selects the three managed plugins. `--target portable` selects all 19 portable targets, including Zed's shared skills folder. Use individual IDs to avoid duplicate discovery.
- **Enable integrations separately.** In a trusted project, preview `--native` with explicit supported IDs and `--project .`. The [native client matrix](https://github.com/mrbusysky/ecu/blob/main/docs/installation.md#native-client-matrix) lists each adapter and any extra activation steps. Connect Unreal MCP separately where supported.

### DeepSeek Harness

For the `dsh` client, preview the install from the project root with `npx @mrbusysky/ecu@latest install --target deepseek --project . --dry-run`. Review the paths, then repeat without `--dry-run`. Restart `dsh` and ask for `ecu-doctor`.

[DeepSeek Harness setup](docs/installation.md#deepseek-harness) uses `.dsh/skills/` in the project or `~/.dsh/skills/` for a user install. ECU leaves credentials, profiles, hooks and MCP configuration untouched.

### DeepSeek with OpenCode

Choose `opencode` as the ECU target when you use OpenCode with a DeepSeek model. The `deepseek` target is for DeepSeek Harness itself.

1. From your project root, preview `npx @mrbusysky/ecu@latest install --target opencode --project . --dry-run`. Check the proposed `.opencode/skills/` paths, then repeat without `--dry-run` to install.
2. Start OpenCode in that project. Use `/connect` to select DeepSeek, enter your API key in the provider prompt and choose a model. Keep credentials out of project files and chat. See [DeepSeek’s OpenCode guide](https://api-docs.deepseek.com/quick_start/agent_integrations/opencode/).
3. Ask OpenCode to run `ecu-doctor`. Check the project and engine it reports. [Connect Unreal MCP](#connect-the-unreal-mcp) separately for editor work.

Already using [Claude Code](https://api-docs.deepseek.com/quick_start/agent_integrations/claude_code/) or [Codex](https://api-docs.deepseek.com/quick_start/agent_integrations/codex/) with DeepSeek? Keep the corresponding ECU target. Provider configuration belongs to the client. These combinations have not been tested with a live DeepSeek session.

## What is ECU?

ECU helps coding agents develop Unreal projects in C++ and diagnose how code, Blueprints and assets work together.

- **Plan before editing.** Review the proposed files, module boundaries and tests before work starts.
- **Build for Unreal.** ECU uses C++ for new gameplay code and Python for editor tasks. Skills cover Epic's conventions, module dependencies, CoreRedirects and automation tests.
- **Trace existing behavior.** Follow a [gameplay Blueprint](skills/blueprint/SKILL.md) into its C++ calls or use [material inspection](skills/inspect-material-shaders/SKILL.md) to trace a parameter to the visible mesh. Both checks are read-only.
- **Author one Actor Blueprint.** Preview a new asset or an edit to one existing graph entry. The [authoring guide](skills/unreal-standards/references/blueprint-authoring.md) separates approval for the change from compilation and saving.
- **Work in the editor or a terminal.** The Unreal Assistant workflow uses Live Coding for eligible changes and hands off builds that require closing the editor.
- **Build with the project's Unreal tools.** [Preview a target, prepare a launcher or refresh IDE files](skills/unreal-standards/references/build-and-test.md). [Package a plugin](skills/unreal-standards/references/plugin-packaging.md) from an isolated copy.
- **Review the result.** Hooks check supported edits and flag issues such as debug output. A separate review agent can inspect the diff.

> [!NOTE]
> Package installation passed on Windows, macOS and Linux. Windows UE 5.9.0 probes covered module loading, C++ data validation and a headless Win64 Development startup. Live client workflows and rendered gameplay remain unverified. See the [compatibility matrix](COMPATIBILITY.md).

The name is a pun. A car’s ECU runs the engine, and this one helps you work in Unreal Engine.

| What you get | |
| --- | --- |
| **42 shared workflows** across all clients. Claude Code and Codex each include a setup command for **43 commands** total. | Plan, inspect gameplay Blueprints, create or edit Actor Blueprints, review Blueprint Undo and Redo, diagnose missing assets, compare Fab listings, review Game Features and level switches, diagnose gameplay abilities, trace skeletal animation, gameplay UI, Mass Entity updates, Smart Object claims and PCG graphs, check generated level layouts, inspect materials and shaders, scaffold plugins and modules, add menus, tabs, Details panels, settings pages, asset types, commandlets and MCP toolsets, add multiplayer features, online services and dedicated servers, build, validate content, package games, test, review, fix bugs, refactor, clean up, plan backends, automate editor batches, investigate crashes, profile and assess upgrades |
| **4 specialist roles** | Planner, test writer, build-error fixer and independent C++ reviewer. The plugins support agents and portable clients receive role guides. |
| **37 rule files** | Epic's coding standard, engine practices, Blueprint diagnosis, Actor Blueprint creation and single-scope edits, Enhanced Input, gameplay abilities, skeletal animation, rigging, Sequencer and Movie Render Graph, materials, rendering and lighting, RDG and compute shaders, Gameplay Tags, gameplay UI, local saves, NPC AI, Niagara, PCG, Geometry Scripting, collision and Chaos physics, World Partition, Data Layers and One File Per Actor, Game Features and Modular Gameplay, Mass Entity and Smart Objects, modularity, multiplayer, online services, backend services, editor Python, Windows/macOS/Linux, plugin structure, editor extensions, asset naming, git, build and test, plugin packaging, security, UE6 readiness |
| **Hooks** | The three managed plugins include session, edit and review checks. Optional portable integrations vary by client. |
| **16 helper scripts** | Engine discovery, scaffolding, version checks, native builds, plugin packaging, headless tests, evidence checks, module analysis, CoreRedirects and installers |

## Contents

- [Partners and sponsors](#partners-and-sponsors)
- [Supported clients](#supported-clients)
  - [DeepSeek Harness](#deepseek-harness)
  - [DeepSeek with OpenCode](#deepseek-with-opencode)
- [What is ECU?](#what-is-ecu)
- [Install](#install)
- [Working inside the editor](#working-inside-the-editor)
- [Start here](#start-here)
- [Commands](#commands)
  - [Build a project or plugin](#build-a-project-or-plugin)
- [Agents](#agents)
- [The Unreal standard](#the-unreal-standard)
- [Hooks](#hooks)
- [Claude Code, Codex and Antigravity compared](#claude-code-codex-and-antigravity-compared)
- [Settings](#settings)
- [Helper scripts](#helper-scripts)
- [Safety](#safety)
- [Troubleshooting](#troubleshooting)
- [FAQ](#faq)
- [Contributing and support](#contributing-and-support)

## Install

### Install from npm

With **Node.js 22 or later and npm**, run the [ECU installer](https://www.npmjs.com/package/@mrbusysky/ecu) from any terminal. No Git checkout is required.

```sh
npx @mrbusysky/ecu@latest setup
```

Choose [clients by ID](#supported-clients). Review the plan before applying it. If you skip automatic plugin registration, run the client commands the installer prints. Restart your clients and [check the installation](#check-it).

Already using a managed installation? [Preview an update](docs/installation.md#update-a-managed-installation) to keep your current client selection. See the [npm guide](docs/installation.md#install-from-npm) for a dry run or a specific version.

### Choose an installation

Use one method per client. The managed installer and manual checkout use different marketplace names.

| Goal | Start here |
| --- | --- |
| Run the guided installer | [Install from npm](#install-from-npm) |
| Verify a release and install from a local file | [Download and verify the GitHub archive](docs/installation.md#install-from-a-github-release), then use `npx` or `pnpm dlx` with the local file. |
| Keep an ECU checkout and let the installer manage copies | [Managed installation](#managed-installation) |
| Register a checkout directly or convert it for Antigravity | [Manual checkout](#manual-checkout) |
| Change ECU itself | [Contributor setup](https://github.com/mrbusysky/ecu/blob/dev/CONTRIBUTING.md#your-first-pull-request) |

### Requirements

> [!WARNING]
> **Keep the CLI that Unreal Assistant launches up to date.** In UE 5.9, an outdated command-line client can prevent new models from appearing in the model picker. Check which client is selected under **Edit > Editor Preferences > Unreal Assistant**, update the selected client, then start a new Assistant session.

- **Client** — [Claude Code](https://docs.claude.com/en/docs/claude-code/overview), [Codex](https://developers.openai.com/codex), [Antigravity](https://antigravity.google) or a [portable skill client](docs/installation.md#portable-skills).
- **Node.js** — The checkout declares 18.17 as the minimum for its hooks and scripts. CI tests Node 22 and 24. Use Node 24 for development.
- **Project** — ECU targets Unreal Engine 5.9. For C++ builds, install the matching toolchain for Windows, macOS or Linux. You can preview installation without opening Unreal.
- **Editor integration** — Under **Edit > Plugins**, enable **Unreal MCP** and the toolsets your workflow needs. **All Toolsets** is an optional bundle.
- **Optional formatting** — ECU uses `clang-format` when it can find the executable and a project `.clang-format` file.

### Managed installation

From a folder where you want to keep the checkout, run the following once. If you already have ECU, start at the repository root and skip the first two lines.

```sh
git clone https://github.com/mrbusysky/ecu.git
cd ecu
node cli/ecu.mjs doctor --offline
node cli/ecu.mjs setup --target all --offline --dry-run
node cli/ecu.mjs setup
```

The preview writes no client files. In the wizard, select only the clients you want to manage. Review the proposed changes before confirming. If you skip registration, follow the printed client commands for `ecu-managed`. Restart the client, review any hook prompts and [check the installation](#check-it).

For updates, use the [installation guide](docs/installation.md#update-a-managed-installation). Automatic update checks default to off. For recovery, see [troubleshooting](docs/troubleshooting.md).

### Install from a GitHub release

<details>
<summary>Verify and preview the downloaded archive</summary>

Download `ecu-0.8.1.tgz` and `SHA256SUMS` from [v0.8.1](https://github.com/mrbusysky/ecu/releases/tag/v0.8.1). Open the download folder and [verify the checksum](docs/installation.md#install-from-a-github-release) before running either installer.

On Windows, compare the hash with the matching entry in `SHA256SUMS`.

```powershell
Get-FileHash .\ecu-0.8.1.tgz -Algorithm SHA256
Get-Content .\SHA256SUMS
```

Choose one preview. Replace `all` with your client IDs. **Setup replaces your current selection.** To add clients, use `install` instead.

```sh
npx --yes --offline --ignore-scripts --package=./ecu-0.8.1.tgz -- ecu setup --target all --offline --dry-run
```

```sh
pnpm dlx ./ecu-0.8.1.tgz setup --target all --offline --dry-run
```

Review the changes, repeat without `--dry-run`, then follow the printed client registration steps. Check that `problems` is empty.

```sh
npx --yes --offline --ignore-scripts --package=./ecu-0.8.1.tgz -- ecu status --offline
```

</details>

### Manual checkout

Use a permanent checkout. The following examples assume Windows and `C:\ecu`. On macOS and Linux, substitute the absolute path to your checkout. The manual marketplace is `ecu-local`.

```powershell
git clone https://github.com/mrbusysky/ecu.git C:\ecu
```

### Claude Code

```text
claude plugin marketplace add C:\ecu
claude plugin install ecu@ecu-local
```

Commands look like `/ecu:plan`. To update, pull or replace the folder, then start a new session or run `/reload-plugins`.

For one session, use `claude --plugin-dir C:\ecu`. Check discovery with `claude --plugin-dir C:\ecu plugin list`. This also works when the CLI cannot classify a local marketplace path.

### Codex

For direct registration from Git, build the skills and agents after cloning and after each pull. Managed installs and release packages handle this automatically.

```text
node C:\ecu\scripts\build-targets.mjs
codex plugin marketplace add C:\ecu
codex plugin add ecu@ecu-local
```

1. In a new Codex session, open `/hooks` and trust ECU's hooks. Codex doesn't run a plugin's hooks until you do, and asks again whenever they change.
2. Run `$ecu:install-agents` once, to add ECU's agents. Codex loads agents in a project's `.codex/agents/` only for projects it trusts. Choose the user install to have them everywhere. Agents resolve `<ecu>` from the parent task or session-start message. After an update, compare the installed agents with the active plugin and preserve local edits before refreshing changed files.

Commands look like `$ecu:plan`. For the local folder above, update the files first. To refresh an existing cached install, remove `ecu@ecu-local` with `codex plugin remove ecu@ecu-local`, then run `codex plugin add ecu@ecu-local`. Verify with `codex plugin list -m ecu-local`. Review agent and hook changes. The marketplace upgrade command applies to Git marketplace sources.

### Antigravity

The [Antigravity manifest](.antigravity-plugin/plugin.json) and [hook definitions](.antigravity-plugin/hooks.json) live alongside the Claude Code and Codex metadata. For the converted `/ecu-*` skills, subagents and Unreal rule, run the installer from the checkout.

```text
node C:\ecu\scripts\install-antigravity.mjs --dry-run
```

Back up local edits because the installer replaces an existing ECU plugin folder. After checking the preview, rerun the command without `--dry-run`. It converts ECU and writes it to `~/.gemini/config/plugins/ecu` (`%USERPROFILE%\.gemini\config\plugins\ecu` on Windows), the global plugin location. Check it with `agy plugin validate` on that folder. Commands look like `/ecu-plan`. To update, pull or replace `C:\ecu` and run the installer again.

### Portable skills

Find your [client folder](https://github.com/mrbusysky/ecu/blob/main/docs/client-folders.md) and [target ID](docs/installation.md#portable-skills). Each checkout skill helps you preview setup. The installer builds the full library.

```sh
node cli/ecu.mjs install --target kimi,cursor,grok,opencode --offline --dry-run
```

Remove `--dry-run` to install. Restart the client and ask it to run `ecu-doctor`. For one project, add `--project "/path/to/project"` to each command.

**Optional [native hooks and plugins](docs/installation.md#native-hooks-and-plugins)** run code in trusted projects. Preview with `install --target cursor,opencode --project . --native --dry-run`. Existing skills-only installs stay that way on update.

### Connect the Unreal MCP

- **Inside the Assistant panel:** nothing to do. The editor connects the agent itself.
- **From a terminal,** set it up once per project, in the editor console:
  - **Claude Code:** `ModelContextProtocol.GenerateClientConfig ClaudeCode`. This writes `.mcp.json`.
  - **Codex:** `ModelContextProtocol.GenerateClientConfig Codex`. This writes `.codex/config.toml`, but only if the file doesn't exist yet.
  - **Antigravity:** open **Manage MCP Servers > View raw config**, and add `"unreal-mcp": { "serverUrl": "http://127.0.0.1:8000/mcp" }` under `mcpServers`.

  Then start the agent from the project folder (the one with the `.uproject`).

### Check it

For npm, run `npx @mrbusysky/ecu@latest status --offline`. From a managed checkout, run `node cli/ecu.mjs status --offline` at the repository root. Check the version, selected clients and any reported problems.

Then open your Unreal project in the client and run `/ecu:doctor`, `$ecu:doctor` or `/ecu-doctor` for the three plugins. For a portable installation, ask the client to use `ecu-doctor` from the selected skills folder. It checks Node, the project, the engine, the toolchain, the Unreal MCP and `.gitignore`, and says how to fix whatever is missing.

If the engine isn't found, point ECU at the folder that contains `Engine/`:

| Shell | Command |
| --- | --- |
| PowerShell | `setx UE_ENGINE_DIR "C:\Program Files\Epic Games\UE_5.9"` (then open a new window) |
| Command Prompt | `setx UE_ENGINE_DIR "C:\Program Files\Epic Games\UE_5.9"` (then open a new window) |
| macOS / Linux | `export UE_ENGINE_DIR="/Users/Shared/Epic Games/UE_5.9"` in `~/.zshrc` or `~/.bashrc` |

<details>
<summary><strong>Uninstall</strong></summary>

Preview removal with `npx @mrbusysky/ecu@latest uninstall --offline --dry-run` for npm or `node cli/ecu.mjs uninstall --offline --dry-run` from a managed checkout. Follow the [installer guide](docs/installation.md#manage-the-installation) to remove files and registrations. The steps below apply to manual installs only.

- **Claude Code:** `claude plugin uninstall ecu@ecu-local`, then `claude plugin marketplace remove ecu-local`.
- **Codex:** remove ECU from `/plugins`, and review and remove only the agent files `$ecu:install-agents` added.
- **Antigravity:** back up any edits and remove only the manually installed `~/.gemini/config/plugins/ecu` folder.
</details>

## Working inside the editor

To make ECU discoverable through UE 5.9's project skill registry, preview `node cli/ecu.mjs install --unreal --project "path/to/project" --offline --dry-run` from this checkout. Review the paths under `Skills/ECU` before installing. [Manage the Unreal project copy](docs/installation.md#unreal-project-skills) separately from your client plugins.

In UE 5.9, choose an available agent under **Edit > Editor Preferences > Unreal Assistant**. The panel starts the selected client in the project folder and provides the connection to the editor's MCP server (`unreal-mcp`). Installing ECU skills alone does not register a client with the panel.

The panel starts the agent as a child process of the editor, and ends it when the editor closes. ECU notices this (**in-editor mode**) and changes how it works:

- **It never closes, restarts or exits the editor,** because that would end its own session.
- **It can use Live Coding** through the MCP for eligible function-body changes when the editor supports it.
- **It hands full builds to you.** New classes, header or reflection changes, `Build.cs`, `.uplugin`, new modules and new plugins need the editor closed.
  1. ECU finishes the edits and records which checks still need a build.
  2. Review the target and [prepared launcher](#build-a-project-or-plugin). Save your work, close the editor and run the launcher.
  3. Reopen the editor and panel. The next session checks the handoff ID, build inputs and outputs before it resumes testing.

| Task | In the panel | From a terminal |
| --- | --- | --- |
| Planning, reviews, questions | ✅ | ✅ |
| Checks and tests in the editor | ✅ | ✅ (editor open) |
| Function-body changes | Live Coding when available | Live Coding when available |
| New classes, headers, `Build.cs`, new modules or plugins | Prepare a launcher for use after closing the editor | Ask before closing the editor, verify the build and reopen unless you specified `--no-reopen` |
| Refactors that need several full builds | Resume from each handoff | Run each build with the editor closed |

- **Live Coding** depends on the platform, editor and change. Use a closed-editor build when it is unavailable or the change affects reflection or module definitions.
- **Turning detection on or off:** set `ECU_IN_EDITOR=1` or `0`.
- **Permission prompts** depend on the client. If a prompt is missing, reconnect the session and review the requested action before retrying.

## Start here

| What you're doing | Claude Code command |
| --- | --- |
| Checking your setup | `/ecu:doctor` |
| Understanding a Blueprint | `/ecu:blueprint "Why does this door open for only one player?"` with a graph screenshot or log |
| Diagnosing a gameplay menu | `/ecu:trace-gameplay-ui "Why does Back close the old panel after I reopen the menu?"` with the affected player, widget and input records. The [read-only review](skills/unreal-standards/references/gameplay-ui.md) distinguishes focus from the callback that ran. |
| Two agents try to use the same seat | `/ecu:trace-mass-smart-objects "Can the first agent still release the seat?"` Share the slot and claimant IDs with the claim, invalidation, use and cancellation events in order. |
| A forest cell has no completed output | `/ecu:trace-pcg "Did scatter drop the points?"` Share cell, pin and timing records. The [PCG guide](skills/unreal-standards/references/pcg.md) separates pending work from an empty result. |
| A generated level has an unreachable exit | `/ecu:check-generated-layout "Can the player reach every required exit?"` Share the start, rooms, connections and generation inputs. The [layout checks](skills/unreal-standards/references/build-and-test.md#graphs-and-layouts) assess reachability separately from repeatability. |
| A montage starts but the character stays idle | `/ecu:trace-animation "Why does the wave montage play without moving the arm?"` Share the visible mesh, animation instance and any existing graph or pose records. The [animation guide](skills/unreal-standards/references/gameplay-animation.md) checks which instance received the request and what reached the final pose. |
| A sign stayed dim after a brightness update | `/ecu:inspect-material-shaders "Which material instance received the update?"` Share existing records of the visible mesh slot, its assigned instance and the parameter write. The [material guide](skills/unreal-standards/references/materials.md) compares the receiver with the bound instance and traces overrides. You can supply the [optional safety instruction](docs/installation.md#optional-material-safety-instruction) before asking. |
| An ability stopped working after respawn | `/ecu:trace-ability "Why did my GAS interaction stop after respawn?"` Supply the player's grant, possession and ability actor info records. The [ability guide](skills/unreal-standards/references/gameplay-abilities.md) checks for a missing grant or a stale avatar without retrying the interaction. |
| Tracking a missing icon | `/ecu:diagnose-missing-assets /Game/UI/T_Map.T_Map "Why is the icon blank in the Win64 build?"` with the matching log or package inventory |
| A Game Feature misses newly spawned pawns | `/ecu:review-game-features "Why does the beacon reach existing pawns but miss new ones?"` Supply the feature state, receiver events and component counts before and after reactivation. |
| Checking a proposed map reload | `/ecu:review-level-switches "The floor moved in the editor. What would I lose by reloading this map?"` with the live and saved transforms for the same actor |
| Comparing Fab assets | `/ecu:fab "Which of these packs offers a UE 5.9 format and what does the Professional license cost?"` with the two listing details |
| Choosing how sound travels through walls or around corners | `/ecu:plan "Is native occlusion enough for our doors?"` Share the obstruction records and delivery constraints. ECU can compare optional Vercidium Audio for indirect paths without installing it. |
| Anything bigger than a few lines | `/ecu:plan "what you want"`. It waits for your OK |
| A new editor tool | `/ecu:new-editor-plugin MyTool "what it should do"` |
| Fixing a bug | `/ecu:fix-bug "what goes wrong and how to make it happen"` |
| A second opinion | `/ecu:review` |

In Codex use `$ecu:…`, and in Antigravity `/ecu-…`. You can also just describe the job in plain words, such as *"add a Tools menu button that lists unused textures"*.

<details>
<summary><strong>Example: your first editor plugin</strong></summary>

```text
/ecu:new-editor-plugin AssetAuditor "a Tools menu entry that lists textures no material uses"
```

1. **Look first:** finds your project and engine, and checks whether something already does this.
2. **Plan:** the planner proposes modules, classes (each with one job), tests and in-editor checks. You approve it, and it's saved under `.claude/plans/`.
3. **Scaffold** the approved layout. Preview the descriptor, module dependencies and starter tests. Create `Plugins/AssetAuditor/` only if the folder and module names are available.
4. **Tests first:** the test writer adds automation tests that fail until the feature exists.
5. **Build the feature:** `UToolMenus`, `LOCTEXT`, undo, and every dependency declared.
6. **Build:**
   - **From a terminal** save your work and confirm before closing the editor. ECU checks the build result before reopening the project unless you requested `--no-reopen`.
   - **In the panel** ECU prepares a launcher and records the checks to resume after restart.
7. **Check in the editor:** the plugin loaded, the menu entry exists, the tests pass, and the log is clean.
8. **Review:** the reviewer checks the change from a fresh context, and CRITICAL and HIGH findings get fixed.
9. **Report:** nothing is committed unless you ask.
</details>

## Commands

The table uses Claude Code syntax. Invoke `build`, `package-game` and `inspect-material-shaders` explicitly. The plugin setup commands also require an explicit request, `install-rules` in Claude Code and `install-agents` in Codex. See [command formats for other clients](#claude-code-codex-and-antigravity-compared). For portable clients, replace `/ecu:` with `ecu-` and ask for the skill by name.

| Command | What it does |
| --- | --- |
| **Setup** | |
| `/ecu:doctor [folder]` | Checks Node, project, engine, toolchain, Unreal MCP, clang-format and `.gitignore`, with fixes |
| `/ecu:install-rules` | Claude Code only. Installs common rules and an index for C++ and descriptors, with specialty guides scoped to matching paths |
| **Plan and scaffold** | |
| `/ecu:plan <what>` | Restates the request, checks the project, plans the module layout and steps, saves the plan, and **waits for your OK** |
| `/ecu:new-editor-plugin <Name> [what]` | Plan and preview an Editor, Runtime or mixed plugin, then scaffold, build, test and review it |
| `/ecu:add-module <plugin> <Name> [Type] [LoadingPhase]` | Preview and add an Editor or Runtime module and update the plugin descriptor |
| `/ecu:add-menu-button <where> <label>` | Tools menu, toolbar, or Content Browser menu entry |
| `/ecu:add-editor-tab <Name>` | A dockable tab with a Slate panel, and a menu entry that opens it |
| `/ecu:add-details-customization <Type>` | A custom Details panel layout, after checking whether `UPROPERTY` metadata is enough |
| `/ecu:add-settings-page <what>` | Personal settings in Editor Preferences or shared defaults in Project Settings |
| `/ecu:add-asset-type <Name>` | A custom asset: class, asset definition, factory and naming prefix |
| `/ecu:add-commandlet <Name>` | A headless batch job (`-run=<Name>`), as a dry run by default |
| `/ecu:add-mcp-toolset <what>` | Makes your plugin's features callable by agents through the Unreal MCP |
| **Multiplayer** | |
| `/ecu:add-replicated-feature <what>` | Replicated properties, server RPCs or a replicated component, with every client request checked on the server, and tests with several players |
| `/ecu:add-online-service <feature> [service]` | Sign-in, sessions, friends, achievements, leaderboards or cloud saves for Steam, EOS, Xbox, PlayStation, Nintendo or mobile, through Unreal's Online Subsystem. Asks before adding any service |
| `/ecu:add-dedicated-server [platform]` | Verify server build support, plan a `Server` target and isolate server code for Windows and Linux |
| **Backend services and automation** | |
| `/ecu:add-backend-service <feature> [provider]` | Choose the owner of persistent data, compare service options, isolate the provider and plan offline tests |
| `/ecu:editor-script <task> [folder]` | Preview an editor-only Python batch, check conflicts and verify approved changes |
| **Diagnostics** | |
| `/ecu:blueprint [object-path] <question>` | Inspects gameplay Blueprints read-only by default. On explicit request, previews and seeks approval to create one `BP_` Actor Blueprint or edit a single scope of an existing one |
| `/ecu:review-blueprint-creation <question>` | Reviews an Actor Blueprint name, destination and save requirements using supplied records only. |
| `/ecu:trace-blueprint-branches <question>` | Traces branch conditions and compares predicted outputs across Blueprint instances using supplied records only. |
| `/ecu:review-blueprint-undo-redo <question>` | Reviews Blueprint Undo and Redo across compilation using only the supplied records. Leaves editor state unchanged. |
| `/ecu:diagnose-missing-assets [asset path] <question>` | Traces a missing or incorrectly loaded asset from its source reference through delivery and runtime use without changing the project |
| `/ecu:review-game-features <question>` | Reviews optional Game Feature dependencies, component delivery and cleanup from supplied records. Leaves the project unchanged. |
| `/ecu:review-level-switches <question>` | Compares live and saved values and flags risks to unsaved work before a level switch, reload or creation. Leaves the editor unchanged. |
| `/ecu:trace-ability <question>` | Checks Gameplay Ability System grants, activation, tags, costs, cooldowns and prediction from existing records without activating an ability. |
| `/ecu:trace-mass-smart-objects <question>` | Traces Mass Entity processor updates, Mass-to-Actor synchronization and Smart Object slot claims using supplied records only. |
| `/ecu:trace-pcg <question>` | Diagnoses missing, inconsistent or slow Unreal PCG graph output across cells using supplied records only. Leaves the graph and cache untouched. |
| `/ecu:check-generated-layout <question>` | Checks whether a generated level is reproducible and whether required exits are reachable using supplied records only. Does not rerun the generator. |
| `/ecu:trace-animation <question>` | Traces missing motion through animation instances, montage slots, transitions, layers and notifies using supplied records only. Skips editor calls and live graph exports. |
| `/ecu:inspect-material-shaders <question>` | On explicit request, traces material bindings, overrides and graph connections using only the records you supply. Distinguishes shader statistics from measured GPU time. Leaves the editor and unsaved previews untouched. |
| `/ecu:trace-gameplay-ui <question>` | Traces focus, input, repeated callbacks and incorrect values in UMG, Slate and CommonUI without changing the game or editor. |
| `/ecu:fab <question>` | Searches Fab listings, sellers and your library, compares licenses and compatibility, and explains import status. On explicit request, previews a named content import and asks for approval before downloading |
| `/ecu:fix-crash <symptom or report>` | Match crash evidence to the build, reproduce the cause and check a focused fix |
| `/ecu:profile <scenario and metric>` | Compare repeatable measurements and flag inconclusive results |
| `/ecu:upgrade-engine <current> to <target>` | Assess compatibility, target builds and recovery in a read-only first pass |
| **Build** | |
| `/ecu:build [--project <path>] [--target <name>] [--plugin <name>] [--mode <operation>] [--package] [--no-reopen]` | Select a project and target, build or hand off a launcher, and optionally package a plugin from a staged copy |
| `/ecu:validate-content <scope>` | Check existing C++ validators against the requested assets and identify missing coverage |
| `/ecu:package-game Win64 Development [--smoke <map>]` | Package a fresh game archive and optionally check the startup map. Use `Shipping` in place of `Development` to request it explicitly. |
| **Test, review and improve** | |
| `/ecu:test [filter]` | Run automation in the editor or headless and report each result. The headless helper can check the exact set of expected tests. |
| `/ecu:review [base or files]` | An independent review with CRITICAL/HIGH/MEDIUM/LOW findings, and fix rounds until no CRITICAL or HIGH remain |
| `/ecu:fix-bug <what goes wrong>` | Reproduces the bug as a failing test, makes the smallest fix, and proves it |
| `/ecu:refactor <what>` | The same behavior in a better shape, in small tested steps, with CoreRedirects for renames |
| `/ecu:refactor-clean [scope]` | Finds dead code and leftovers, and removes only what you approve, with evidence |

### Build a project or plugin

For a new plugin, describe the layout you need, for example `/ecu:new-editor-plugin OrbitCheck "Runtime module with an Editor tab"`. To extend a plugin, use `/ecu:add-module`. Before compiling a version change, check the saved `Version` and `VersionName` in the active `.uplugin` and verify the displayed version in the Plugins panel. For games, check `ProjectVersion` in `Config/DefaultGame.ini`.

| Goal | What to use |
| --- | --- |
| Refresh IDE files without compiling | `/ecu:build --mode regenerate` |
| Regenerate and compile a specific target | `/ecu:build --target PilotEditor --mode regenerate-build`. Substitute the actual target name. |
| Recover one source plugin on Win64 x64 | Review the [plugin recovery scope](docs/troubleshooting.md#recover-one-plugin-on-windows-x64) first. A target clean can affect the host and other plugins. |
| Package a plugin | `/ecu:build --plugin OrbitCheck --package`. Check the staged package in a fresh consumer. |
| Check existing C++ validators | `/ecu:validate-content /Game/Props`. Use your own asset path. |
| Archive a game and check the startup map | `/ecu:package-game Win64 Development --smoke /Game/Maps/Entry`. Substitute your map path. |

A prepared launcher runs the project's Unreal tools after the editor closes. Look under `Saved/ECU/` for `ECUBuild.bat` on Windows, `ECUBuild.command` on macOS or `ECUBuild.sh` on Linux. Preparing a launcher does not compile anything. [Preview a build and verify the result](COMPATIBILITY.md#repeat-the-unreal-check).

After the first editor launch, [check the existing build](docs/troubleshooting.md#check-a-build-after-first-launch) before rebuilding. A status check never runs UnrealBuildTool.

ECU creates a source plugin in `Plugins/OrbitCheck/`. By default, UE 5.9 packages it with source. Use `/ecu:build --plugin OrbitCheck --package --binary-only` for a precompiled plugin on the current desktop platform. [Preview the binary-only package](skills/unreal-standards/references/plugin-packaging.md#binary-only-distribution) and test it in a fresh consumer on the same engine build. Keep the entire output, including `Source/` for public headers and module rules and `Intermediate/` for link inputs. A Shipping game archive is a separate deliverable.

### Choosing a workflow

- For a match score, use `add-replicated-feature`. For a platform session, use `add-online-service`. For persistent inventory, try `/ecu:add-backend-service plan persistent inventory with an offline fake`. ECU compares options including SpacetimeDB, Nakama, PlayFab, AWS and existing APIs. Verify SDK compatibility per project.
- For asset work, try `/ecu:editor-script preview Static Mesh names under /Game/Props`. Check the preview before approving any writes. Editor Python requires the Python Editor Script Plugin. See [Epic’s guide](https://dev.epicgames.com/documentation/en-us/unreal-engine/scripting-the-unreal-editor-using-python).
- For a crash, start with a local report and a reproduction. For a slowdown, supply a comparable baseline. For an upgrade, specify both engine versions and target platforms. Assessments leave the original project unchanged.

## Agents

Portable clients receive these four roles as Markdown guides under `ecu-unreal-standards/agents/`. Use them in separate passes.

Agents are separate workers with their own context. **None of them talk to the editor.** Only the main session uses the Unreal MCP, one call at a time.

| Agent | Role |
| --- | --- |
| `ecu:ue-planner` | Plans the module layout and classes, each with one job, plus tests and in-editor checks. Writes no code |
| `ecu:ue-test-writer` | Writes automation tests before the feature |
| `ecu:ue-build-resolver` | Fixes build errors with the smallest change. Never disables warnings or edits the engine |
| `ecu:ue-cpp-reviewer` | An independent review, with no shell and no editing |

## The Unreal standard

General C++ advice (`std::` containers, RAII everywhere, GoogleTest, CMake) is often wrong inside Unreal. ECU follows **Epic's C++ Coding Standard** instead, plus the practices around it. ECU's own additions are marked "(ECU)". The rule files, in [`skills/unreal-standards/references/`](skills/unreal-standards/references/):

| File | Covers |
| --- | --- |
| `coding-standard.md` | Epic's standard in 20 sections: naming, comments, `const`, modern C++, formatting, includes, API design, platform and third-party code, size limits |
| `engine-practices.md` | Threads and safe shutdown, performance, asset loading, missing asset diagnosis, profiling, console variables, deprecation, save-data versions |
| `blueprints.md` | Read-only inspection of existing gameplay Blueprints, execution and data paths, instance overrides, runtime errors and C++ calls |
| `blueprint-authoring.md` | Approved Actor Blueprint creation and single-scope edits, collision checks, pin connectivity, compilation, Undo and single-asset persistence |
| `enhanced-input.md` | Local player controls, context ownership, respawn, menu focus and device checks |
| `gameplay-ui.md` | UMG and Slate widget lifetime, per-player focus, CommonUI stacks and input routing, duplicate callbacks, MVVM ViewModels across respawn and static binding reports |
| `gameplay-abilities.md` | Read-only Gameplay Ability System diagnosis across grants, respawn, activation, cost, cooldown and prediction |
| `gameplay-animation.md` | Diagnose skeletal animation from supplied graphs, screenshots, logs and pose records only. Live UE 5.9 graph reads can create temporary nodes and change package state. |
| `animation-rigging.md` | Use `/ecu:trace-animation` or `/ecu:fix-bug` to check IK Retargeter chains, root motion, Control Rig output and Experimental UAF from supplied records only. |
| `materials.md` | Trace mesh slots, material overrides and connected pins from supplied evidence only. Keep unsaved previews separate from saved graphs and shader statistics separate from measured GPU time. |
| `gameplay-tags.md` | Owner, source and target tags, exact and hierarchical matches, and evidence that a check ran |
| `save-games.md` | Local checkpoints, slot ownership, version migration, failed writes and recovery |
| `npc-ai.md` | Possession, Blackboard and Behavior Tree tasks, StateTree transitions, EQS and navigation |
| `niagara.md` | Effect ownership, rendered bounds checks, pooling, cleanup and matched performance measurements |
| `mass-entity.md` | Plan or review Mass Entity queries and deferred changes. Use `/ecu:trace-mass-smart-objects` to check Actor synchronization and slot ownership from existing records. |
| `game-features.md` | Plan and review optional Game Feature plugins. Use `/ecu:review-game-features` to check core dependencies, actor registration, deactivation and packaged content from existing records. |
| `rendering-lighting.md` | Use `/ecu:profile` to compare exposure, Nanite draws, virtual shadow map invalidation, Lumen coverage, MegaLights sampling and MetaHuman groom costs from existing records. |
| `rdg-shaders.md` | Plan and review C++ Render Dependency Graph passes and compute shaders. Check thread ownership, resource bindings, buffer extraction and GPU readback. For reviews of supplied records, see the [optional RDG safety instruction](docs/installation.md#optional-rdg-safety-instruction). |
| `geometry-script.md` | Review C++ Geometry Scripting with `plan`, `editor-script` or `review`. Check pooled mesh ownership, worker results, cut surfaces, collision and runtime dependencies. |
| `pcg.md` | Plan and review C++ elements for Procedural Content Generation (PCG). Diagnose missing, inconsistent or expensive graph output from supplied records only. |
| `physics-collision.md` | Use `/ecu:fix-bug` or `/ecu:review` to diagnose missing overlap events and trace misses from supplied records. Check collision responses and Chaos physics evidence before proposing changes. |
| `world-partition.md` | Use `/ecu:diagnose-missing-assets` or `/ecu:fix-bug` to compare streaming cells, Data Layers and HLOD proxies. Use `/ecu:review-level-switches` to assess unsaved and unsubmitted external packages before leaving a map. |
| `modularity.md` | One job per class, folders by feature, one-way dependencies, no module or plugin cycles |
| `backend-services.md` | Service ownership, SDK checks, adapters, duplicate writes and offline tests |
| `python.md` | Editor-only batches, previews, recovery and optional Python toolsets |
| `networking.md` | Multiplayer: authority and net modes, replicated properties, push model, RPCs, checking client requests, Iris, testing with several players |
| `online-services.md` | Steam, Epic Online Services, Xbox, PlayStation, Nintendo and mobile through the Online Subsystem: what ships with 5.9, setup, secrets, testing |
| `platforms.md` | Windows, macOS and Linux: commands, shells, paths and letter case, toolchains, Live Coding, portable C++ |
| `plugin-structure.md` | `.uplugin`, module types, loading phases, `Build.cs` |
| `editor-extensions.md` | Code for menus, tabs, Details panels, settings, subsystems, asset types, commandlets, MCP toolsets and [plugin agent skills](skills/unreal-standards/references/editor-extensions.md#plugin-agent-skills) |
| `asset-naming.md` | Epic's asset prefixes, and rules for tools that create assets |
| `git-workflow.md` | When to commit, commit messages, what never goes in git |
| `build-and-test.md` | Live Coding or a full build, packaging checks, automation tests |
| `plugin-packaging.md` | Staged BuildPlugin verification, dependency handling and fresh consumer checks |
| `security.md` | The MCP server, files, processes and secrets in editor tools |
| `sequencer.md` | Use `/ecu:fix-bug` or `/ecu:editor-script` to check Camera Cut timing, PIE bindings, warm-up samples and Movie Render Graph teardown from supplied records. |
| `ue6-readiness.md` | Engine version checks, compatibility evidence and thin adapters |

<details>
<summary><strong>The rules that matter most</strong></summary>

1. **Editor code stays out of runtime code.** A Runtime module never depends on an Editor module.
2. **UObjects belong to the garbage collector:** `UPROPERTY() TObjectPtr<>`, `TWeakObjectPtr<>`, `NewObject<>`, never `new`.
3. **What `StartupModule` registers, `ShutdownModule` unregisters.**
4. **Editor changes are undoable:** `FScopedTransaction` plus `Modify()`.
5. **Never block the editor;** show progress for long work.
6. **No crashes for recoverable problems:** `ensure()` and a graceful return, not `check()`.
7. **Text the user sees is `FText` with `LOCTEXT`.**
8. **Every module dependency is declared** in its own `Build.cs`.
9. **Epic's naming:** `U`, `A`, `S`, `F`, `E`, `I`, `T` prefixes, `b` for bools, PascalCase.
10. **Small and focused:** functions of 50 code lines or fewer, files under 800, nesting of 4 or fewer.
11. **Tests first,** in `Private/Tests/`.
12. **C++ gameplay and shipped modules** — keep logic in plain C++ with thin adapters and preserve existing Blueprint exposure. Actor Blueprint creation and single-scope edits require an explicit request, preview and approval.
13. **Current APIs:** `FAppStyle`, `UAssetDefinitionDefault`, `UToolMenus`, `TObjectPtr`.
14. **Epic's style details:** `const` where it fits, explicit lambda captures, `enum class`, always-braced blocks, your own namespace.
15. **Threads and assets:** UObjects and Slate only on the game thread, and async loading for assets that aren't always needed.
16. **Modular:** one job per class, feature folders, and no module cycles.
17. **Inside the editor, never close it.**
18. **Windows, macOS and Linux:** say which shell a command is for, and match letter case in includes.
19. **Assets and git:** Epic's asset prefixes, and commits only when you ask.
20. **Multiplayer:** the server has the final say and checks every client request, each piece of state has one owner, and online services are added only with your OK.
21. **Backend services** — keep one owner for each durable value and a fake for offline tests.
22. **Editor Python** — preview the batch and keep the game independent of the editor interpreter.
</details>

**What stays in C++?** Gameplay and shipped modules. ECU allows Python for editor tooling. It preserves existing Blueprint specifiers and adds no new C++ exposure when authoring an Actor Blueprint. Plain C++ logic can be tested independently of engine adapters.

## Hooks

The table describes the managed plugin hooks once enabled and trusted. Portable skills install without hooks by default. Check the [native client matrix](docs/installation.md#native-client-matrix) for the events each optional integration supports.

| When | What it does | Override |
| --- | --- | --- |
| Session start | Tells the agent the project, engine, MCP state, whether it's inside the editor, and whether a build handoff is waiting | Not needed |
| Before a file edit | Blocks edits to `Intermediate/`, `Binaries/`, `Saved/`, `DerivedDataCache/` and engine installs | `ECU_ALLOW_ENGINE_EDITS=1` (engine only) |
| Before a file edit | Blocks edits that turn warnings or lint off instead of fixing the code | `ECU_ALLOW_CONFIG_EDITS=1` |
| Before an Unreal MCP call | Stops a terminal call when the configured endpoint refuses the connection. Editor state needs a separate check. | Not needed |
| After a C++ edit | Runs `clang-format` when available and the project has a `.clang-format` or `_clang-format` file | No per-session override |
| When the agent finishes | Checks session changes for debug output, files over 800 code lines, functions over 50 lines and new module dependency issues | `// ecu:allow-debug` on a line, or an explanation in the reply |

The hooks watch each tool's file-editing tools, not shell commands.

## Claude Code, Codex and Antigravity compared

| | Claude Code | Codex | Antigravity |
| --- | --- | --- | --- |
| Manual install | Local marketplace or plugin folder | Local marketplace | `install-antigravity.mjs` |
| Run a command | `/ecu:plan` | `$ecu:plan` | `/ecu-plan` |
| Commands | 43 including `install-rules` | 43 including `install-agents` | 42 |
| Agents | Included | `$ecu:install-agents` | Included, as subagents |
| Always-on standard | Optional, with `/ecu:install-rules` | Loads as a skill when relevant | Includes C++, `Build.cs`, descriptors and scripts under `Content/Python/` |
| Hooks | Automatic | After you trust them in `/hooks` | Automatic |
| Unreal MCP from a terminal | `.mcp.json` | `.codex/config.toml` | Antigravity's MCP config |
| Plans and handoffs | `.claude/plans/` | `.agents/plans/` | `.agents/plans/` |

All clients share 42 workflows and two supporting skills, `unreal-standards` and `unreal-mcp`. Including setup commands, Claude Code and Codex each have 45 skill folders. Antigravity and each portable target have 44. See the [skill inventory](COMPATIBILITY.md#skill-inventory) and [portable client coverage](COMPATIBILITY.md#portable-client-coverage).

## Settings

| Setting | What it does |
| --- | --- |
| `UE_ENGINE_DIR` | The engine folder (the one that contains `Engine/`). Overrides the `.uproject`'s engine |
| `ECU_IN_EDITOR=1` or `0` | Turns in-editor mode on or off, instead of detecting it |
| `ECU_OFFLINE=1` | Disables remote update checks in the CLI and session hook |
| `ECU_ALLOW_ENGINE_EDITS=1` | Allows edits inside an engine install |
| `ECU_ALLOW_CONFIG_EDITS=1` | Allows edits that turn warnings or lint off |
| `// ecu:allow-debug` | Keeps a debug line the end-of-turn check would flag |

## Helper scripts

Run these scripts with Node.js from the ECU root. For a read-only preview, use `--dry-run` with `scaffold-plugin.mjs`, `add-module.mjs` or `run-tests.mjs`. `build-project.mjs` previews by default.

| Script | What it does |
| --- | --- |
| `ue-env.mjs` | Finds the project, engine, build tools, MCP address, and whether it's running inside the editor |
| `ue-api.mjs` | Finds C++ type and function declarations in `Public/` and `Classes/` headers. Reports candidate signatures, deprecations, file and line, include path and module `Build.cs`. |
| `scaffold-plugin.mjs`, `add-module.mjs` | Preview or create a plugin or extend its descriptor with a new module |
| `check-version.mjs` | Check plugin or game version metadata without writing it |
| `build-project.mjs` | Preview an Editor or Game build with `--kind Editor` or `--kind Game`. Use `--prepare` for a launcher and `--status` to check the result. |
| `package-plugin.mjs` | Stage and verify a plugin outside its source tree. Add `--binary-only` for precompiled distribution. |
| `run-tests.mjs` | Run headless automation. Supply `--expected <file.json>` with a JSON array of distinct full test paths to detect missing, duplicate or unexpected results. |
| `open-editor.mjs` | Starts the editor in the background |
| `module-graph.mjs` | Checks module dependencies, cycles and plugin entries. Use `--strict` for CI, `--affected <Module>` for downstream consumers and [`--require-direct`](skills/unreal-standards/references/modularity.md#8-checks) for expected direct links. |
| `check-evidence.mjs` | Read a fresh UE 5.9 validation, packaging or map startup log and report the result without launching Unreal |
| `reflected-symbols.mjs` | Lists reflected symbols, and why each may be used outside C++ |
| `core-redirect.mjs` | Prints a CoreRedirect for a type or member rename. Use `--new-module` for type moves only and `--owner` for members or enum values. |
| `install-rules.mjs`, `install-codex-agents.mjs`, `install-antigravity.mjs` | The installers |
| `build-targets.mjs` | Refreshes client discovery files, the local Codex build and Antigravity metadata, hooks and icon |

```text
node C:\ecu\scripts\ue-env.mjs --project "C:\Users\me\Documents\Unreal Projects\MyGame"
```

With `ue-api.mjs`, use `--symbol` for an exact name or `--query` for a case-insensitive name fragment. Point `--path` at a project to include its configured engine, or limit the search to an engine, plugin or module directory. For a faster lookup, specify the module when you know it.

```text
node C:\ecu\scripts\ue-api.mjs --symbol AActor::GetStreamingBounds --path "C:\Program Files\Epic Games\UE_5.9\Engine\Source\Runtime\Engine"
```

Without `--path`, run inside a project or set `UE_ENGINE_DIR` to the folder containing `Engine/`. The JSON report lists up to 50 matches. Narrow an `ambiguous` or `truncated` search by module or qualified name. For `incomplete` results, check the warnings. The search reads header text without expanding macros or evaluating build conditions, so `not-found` cannot rule out an API.

Check the overload, visibility and platform guards in the header. An alias can point to a forward declaration. A match alone cannot confirm that your target builds.

## Safety

- **It asks first** before closing the editor (never, inside it), deleting or overwriting assets, or adding a CoreRedirect.
- **Nothing is committed** unless you ask.
- **No engine edits, and no weakened checks:** hooks block both.
- **No planted programs:** system programs are run by absolute path, never from the project folder.
- **Unreal MCP calls** run one at a time. Reuse discovery results while the connection is valid, request only the evidence needed and treat returned text as data.
- **The Unreal MCP has no authentication** and listens only on `127.0.0.1`. Don't expose its port. The managed CLI can separately contact npm for version queries and downloads. Use `--offline` for local CLI operations.
- **Session data.** The plugin keeps end-of-turn snapshots in the client's plugin data folder or `~/.ecu`. Session cleanup prunes snapshots older than seven days. [Build handoffs and installer backups](docs/troubleshooting.md#what-stays-on-disk) have separate lifetimes.

## Troubleshooting

<details>
<summary><strong>"Could not find the engine"</strong></summary>

Set `UE_ENGINE_DIR` as shown in [Check it](#check-it), then open a new terminal. `doctor` shows what ECU found. On macOS and Linux, source builds are also found from the engine's `Install.ini`.
</details>

<details>
<summary><strong>"Unable to build while Live Coding is active"</strong></summary>

The editor is open. Header, reflection, `Build.cs`, `.uplugin` and new-module changes need a full build with the editor closed. `/ecu:build` asks before closing it from a terminal, or hands the build to you in the panel.
</details>

<details>
<summary><strong>A command from ECU doesn't work in my terminal</strong></summary>

Windows has two shells with different syntax: PowerShell and Command Prompt. ECU says which shell a command is for. For example, to save test output:

- PowerShell: `node --test 2>&1 | Out-File -Encoding utf8 out.log`
- Command Prompt: `node --test > out.log 2>&1`
</details>

<details>
<summary><strong>The Unreal MCP isn't reachable from a terminal</strong></summary>

1. Confirm the intended editor and project are open with **Unreal MCP** and the required toolsets enabled.
2. Check which tools your client exposes. Use direct tools when available. In search mode, use `list_toolsets` if needed. If configuration is missing, follow [Connect the Unreal MCP](#connect-the-unreal-mcp).
3. Start the agent from the project folder.
4. If the editor restarted, reconnect the server in your tool (`/mcp` in Claude Code).
</details>

<details>
<summary><strong>The panel is stuck on "Waiting for your approval"</strong></summary>

Review the requested action in the panel. Approve only the specific action you intended. If the prompt is missing, check the client session and reconnect before retrying.
</details>

<details>
<summary><strong>Hooks don't run</strong></summary>

- Check `node --version` works in the environment your tool runs in.
- In Codex, trust the hooks in `/hooks`.
- In Claude Code, check the Errors tab under `/plugin`.
</details>

## FAQ

**Does ECU work with Blueprints?** Yes. Use [`/ecu:blueprint`](skills/blueprint/SKILL.md) in Claude Code, `$ecu:blueprint` in Codex, `/ecu-blueprint` in Antigravity or `ecu-blueprint` in a portable client. Supply a graph screenshot, excerpt or diagnostic. You can omit the object path when the supplied evidence answers the question.

For a live inspection, open the asset in the intended project and ask a focused question such as `$ecu:blueprint /Game/ThirdPerson/Blueprints/BP_ThirdPersonCharacter.BP_ThirdPersonCharacter "Which pins feed Move from IA_Move in EventGraph?"` ECU needs access to the relevant Unreal MCP reads. The [inspection guide](skills/unreal-standards/references/blueprints.md) separates possible paths from execution observed on a specific instance.

**Can ECU generate a Blueprint?** Yes, for one Actor Blueprint on explicit request. Give the parent class, an existing writable project subfolder, an exact `BP_` name and the behavior you want. ECU checks for collisions and asks you to approve the preview. It stops if the name is taken. It never overwrites the existing asset or chooses another name.

For example, ask for a preview of `BP_Signal` in `/Game/Lab` with an Actor parent and a custom event that branches on a Boolean input. The [authoring guide](skills/unreal-standards/references/blueprint-authoring.md) requires a targeted compile and evidence for both outcomes before a separately approved save of that asset alone. A fresh editor process verifies persistence. Existing Actor Blueprint edits stay limited to one approved graph entry. Migration and new C++ exposure remain outside this workflow.

**Why is an asset visible in the editor but missing in the game?** Use [`/ecu:diagnose-missing-assets`](skills/diagnose-missing-assets/SKILL.md) in Claude Code, `$ecu:diagnose-missing-assets` in Codex, `/ecu-diagnose-missing-assets` in Antigravity or `ecu-diagnose-missing-assets` in a portable client. Give the affected build, the object that should use the asset and any existing logs or inventories. The asset path is optional.

The [read-only trace](skills/unreal-standards/references/engine-practices.md#trace-a-missing-asset) distinguishes editor discovery, package delivery and assignment to the current consumer. ECU reports the first failed or unverified step and the smallest safe check. It stops before a load, map change, validation run, recook or fix.

**Why did my ability stop working?** Use [`/ecu:trace-ability`](skills/trace-ability/SKILL.md) in Claude Code, `$ecu:trace-ability` in Codex, `/ecu-trace-ability` in Antigravity or `ecu-trace-ability` in a portable client. Supply the last successful attempt and the failing one for the same player. Include the run, component, avatar and server records when available.

A granted ability can still point to the previous pawn after respawn. The [read-only trace](skills/unreal-standards/references/gameplay-abilities.md) separates that case from a missing grant. It checks [Gameplay Tags](skills/unreal-standards/references/gameplay-tags.md) when a tag requirement matters and leaves server acceptance open if only a client prediction was recorded.

**Why did a montage start without moving my character?** Use [`/ecu:trace-animation`](skills/trace-animation/SKILL.md) in Claude Code, `$ecu:trace-animation` in Codex, `/ecu-trace-animation` in Antigravity or `ecu-trace-animation` in a portable client. Supply an existing graph screenshot, log or pose sample for the affected mesh and frame.

A montage can play on a hidden mesh. Even on the visible mesh, a disconnected slot or a later blend can keep the gesture out of the final pose. The guide tells the agent to use only the records you supply and skip editor calls and live graph exports. If the evidence ends at playback, the agent should leave the visible result open and ask for the smallest missing record.

**How do I inspect a material without opening the editor?** Request [`/ecu:inspect-material-shaders`](skills/inspect-material-shaders/SKILL.md) in Claude Code, `$ecu:inspect-material-shaders` in the Codex plugin, `/ecu-inspect-material-shaders` in Antigravity or `ecu-inspect-material-shaders` in a portable client. Include existing records of the affected mesh slot, graph pins or shader measurements. The [optional safety instruction](docs/installation.md#optional-material-safety-instruction) can guide the agent before it selects a skill. It does not invoke this command.

**Why does a menu act twice or show the wrong value?** Use [`/ecu:trace-gameplay-ui`](skills/trace-gameplay-ui/SKILL.md) in Claude Code, `$ecu:trace-gameplay-ui` in Codex, `/ecu-trace-gameplay-ui` in Antigravity or `ecu-trace-gameplay-ui` in a portable client. Supply the player, the affected widget and any existing input, callback or value records.

The [read-only trace](skills/unreal-standards/references/gameplay-ui.md) checks which instance received an event or wrote the displayed value. Focus alone cannot prove delivery. ECU leaves play sessions, input, bindings and recording unchanged. For an editor Details panel, use `/ecu:add-details-customization`.

For a HUD that still shows the old health after respawn, supply the view's current ViewModel and field subscriptions alongside the subsystem result. A static widget report can show the binding path. It cannot tell you which object the HUD is listening to.

**Can I reload the current map without losing work?** Ask [`/ecu:review-level-switches`](skills/review-level-switches/SKILL.md) in Claude Code, `$ecu:review-level-switches` in Codex, `/ecu-review-level-switches` in Antigravity or `ecu-review-level-switches` in a portable client. Supply the current map, the proposed operation and the available package and actor records. A clean map can still have unsaved changes in a separate actor package.

The [review](skills/unreal-standards/references/python.md#level-transitions) explains what could be lost and which checks are missing. It never loads, reloads, creates or saves a level. Runtime travel and packaged startup are separate questions.

**Can ECU check a Fab asset before I download it?** Use [`/ecu:fab`](skills/fab/SKILL.md) in Claude Code, `$ecu:fab` in Codex, `/ecu-fab` in Antigravity or `ecu-fab` in a portable client. Supply a listing or an existing download record for an offline answer. For live searches, the connected editor must expose the relevant Fab tools. Library and listing detail reads require a confirmed active session for the intended account.

ECU compares exact listing IDs, prices by license, advertised platform support and the formats offered by the editor. A catalog match leaves ownership open. A handoff to the editor leaves import completion open. The [read-only workflow](skills/unreal-mcp/references/fab.md) stops before sign-in, purchases, claims, agreements, downloads and installation.

**How do I import a Fab asset?** Ask to install a named owned or free content item in the open project. Review the project, listing, format and possible overwrites before approving the [import](skills/unreal-mcp/references/fab-install.md). You handle any licenses or claims. Code plugins and complete projects are outside this workflow. After the editor finishes, confirm completion so ECU can check the actual files and asset classes. If Unreal leaves new packages unsaved, ECU lists them and asks for separate approval before saving only those packages.

**Can I build a game or a runtime plugin?** Yes. The [plugin scaffolder](#build-a-project-or-plugin) supports Editor, Runtime and mixed layouts. Use `build-project.mjs --kind Game` to preview a native Game target. Use `package-game` for Win64 Development or explicitly request [Win64 Shipping](skills/unreal-standards/references/build-and-test.md#verify-win64-shipping).

**Which systems does it support?** CI is configured for Windows, macOS and Linux. See the [compatibility matrix](COMPATIBILITY.md) for actual checks. Verify Live Coding availability in the target editor.

**Which target should I choose for Grok Build or Cursor?** Use `cursor` for the Grok Build editor or Cursor and `grok` for the Grok Build terminal. Use `cursor,grok` if you need both [skill folders](docs/installation.md#portable-skills).

**Is ECU made by Epic Games or Anthropic?** No, it's an independent project. Unreal® and Unreal Engine® are trademarks of Epic Games, Inc.

## Contributing and support

- [Join the ECU Discord](https://discord.gg/p5sjzMGJkx) for setup help, project showcases and release alerts. Read `#rules`, then click ✅ in `#claim-roles` to unlock the member channels.
- **Bugs and ideas:** [open an issue](https://github.com/mrbusysky/ecu/issues/new/choose). For bugs, redact private paths and project details from the `doctor` output before sharing it.
- **Security problems:** report them privately; see [SECURITY.md](https://github.com/mrbusysky/ecu/blob/main/SECURITY.md).
- **Contributing:** [Open your first pull request](https://github.com/mrbusysky/ecu/blob/dev/CONTRIBUTING.md#your-first-pull-request) against `dev`. The guide covers forks, branch names, checks for each type of change and PR titles.
- **What changed:** see [CHANGELOG.md](https://github.com/mrbusysky/ecu/blob/main/CHANGELOG.md).
- **Translations** — [Review a localized README](CONTRIBUTING.md#readme-translations) or add a language. The English README is the reference. Mention the language, client and steps you tested in your PR against `dev`.

MIT © 2026 mrbusysky. See [LICENSE](LICENSE). Not affiliated with Epic Games or Anthropic.
