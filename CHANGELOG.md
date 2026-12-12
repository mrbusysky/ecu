# Changelog

## 0.5.0 (11 Dec 2026)

Built for the Unreal Assistant panel.

- **In-editor mode.** ECU detects when it runs inside the Unreal Editor: it checks for an `UnrealEditor` parent process, and `ECU_IN_EDITOR=1`/`0` overrides the check. There, it:
  - never closes, restarts or exits the editor;
  - uses the panel's MCP tools with no config file, whatever the server is called;
  - skips the closed-editor check;
  - hands full builds to the user with `.claude/plans/ecu-handoff.md`, which the next session picks up at start.
- **Live Coding through the MCP.** `build` compiles function-body changes with `LiveCodingToolset.CompileLiveCoding`, in the panel and from a terminal, and fixes compile errors with the build fixer.
- **New commands:** `add-settings-page`, `add-asset-type`, `add-commandlet` and `add-mcp-toolset` (a `UToolsetDefinition` with static `AICallable` tools, registered with the Toolset Registry).
- **New rule files:** `asset-naming.md` (Epic's pattern and prefixes, plus rules for tools that create assets) and `git-workflow.md` (commit only when asked, conventional messages, what never goes in git, Git LFS).
- `ue-env` reports `inEditor`. `doctor`, `new-editor-plugin`, `refactor` and the `add-*` commands follow in-editor mode. The reviewer checks toolset access modes and asset naming.
- `build-targets` overwrites generated files in place and removes only stale ones.

- **Project files:**
  - CI on Windows and Linux (`.github/workflows/ci.yml`), which also checks that the Codex files are up to date;
  - issue and pull request forms;
  - Dependabot for the CI actions;
  - a Patreon Sponsor button (`.github/FUNDING.yml`);
  - `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` and `SPONSORING.md`.
- `.gitattributes` keeps LF line endings on every OS, so generated files match on Windows checkouts.

## 0.4.1 (11 Dec 2026)

One folder for all three tools; no more `dist/`.

- **Codex installs straight from the ECU folder.** Generated files sit next to the Claude Code ones:
  - `.codex-plugin/plugin.json` (the manifest);
  - `.agents/plugins/marketplace.json` (the local marketplace, whose plugin is the folder itself);
  - `hooks/codex-hooks.json`;
  - `.codex-build/` (converted skills and agent files).

  Scripts are shared with Claude Code. Install with `codex plugin marketplace add C:\Tools\ecu`.
- **Antigravity installs with `scripts/install-antigravity.mjs`.** It converts ECU and writes the plugin to `~/.gemini/config/plugins/ecu`. It replaces its own earlier install, and never another folder.
- `npm run build:targets` regenerates the Codex files. A test fails if they are out of date with the source.
- Checked again with Codex CLI 0.177.3, installing from the ECU folder: the skills load from `.codex-build/` only, the five hooks register, and the agents install.

## 0.4.0 (11 Dec 2026)

ECU for Codex and Antigravity, built from the same source.

- **`scripts/build-targets.mjs`** generates the Codex and Antigravity plugins from the Claude Code plugin (in 0.4.0, into `dist/`; see 0.4.1):
  - skills are converted: paths, command names, agent names and Claude-only wording;
  - Codex runs them as `$ecu:plan`, Antigravity as `/ecu-plan`;
  - a build fails if a Claude-only sentence it replaces has changed.
- **Hooks work in all three tools.** A small adapter reads each tool's input and writes the answer it expects:
  - Codex `apply_patch` patches (several files at once);
  - Antigravity `write_file`/`edit_file`, `deny`/`continue` decisions and `injectSteps`.
- **Agents:**
  - Antigravity gets them as bundled subagents; the reviewer can't run commands.
  - Codex gets custom-agent files plus `$ecu:install-agents` (`scripts/install-codex-agents.mjs`), which writes them with ECU's real folder; the reviewer has no shell.
- **Antigravity** also gets the Unreal standard as a rule that loads on C++, `Build.cs` and descriptor files.
- **Unreal MCP config** is found in `.mcp.json`, `.codex/config.toml` or Antigravity's `mcp_config.json`. Setup hints are given for each tool.
- In Codex and Antigravity, the session-start message gives ECU's own folder, which the skills call `<ecu>`.
- **Checked with Codex CLI 0.177.3:**
  - the marketplace and plugin install;
  - all skills load, and `build` and `install-agents` only run when asked;
  - all five hooks register;
  - the four agents appear as roles.

  The Antigravity build was checked against Antigravity's documentation only.

## 0.3.1 (11 Dec 2026)

Modular code, written down and checked.

- **New rule file `modularity.md`:**
  - one job per class, one main type per file, no `Utils`/`Helpers` grab-bags;
  - folders by feature, not by kind of file;
  - layers whose dependencies only point one way: adapters → logic → core types;
  - no cycles between modules or plugins;
  - when a new module or plugin is worth it, and a layout for game code modules.
- **New script `module-graph.mjs`:** reads the `.uproject`, every `.uplugin` and every `Build.cs`. It reports:
  - Runtime modules depending on Editor modules (CRITICAL), outside `if (Target.bBuildEditor)`;
  - module and plugin cycles;
  - plugin dependencies missing from `Plugins`;
  - plugins depending on game modules;
  - descriptor mismatches.
- **Stop hook:** when Claude changes a `Build.cs`, `.uplugin` or `.uproject`, the same check runs and reports only the problems the session added.
- **Planner and plan skill** decide the module layout first: each module's job and dependencies, a reason for each new module, and classes marked adapter, logic or core.
- **Reviewer** checks modularity: one job per class, grab-bag files, features reaching into each other, folders by kind, needless modules or exports, and dependencies pointing up a layer.
- `add-module`, `new-editor-plugin`, `refactor` and `doctor` use the new rules and check.

## 0.3.0 (11 Dec 2026)

- **Epic's full C++ coding standard.** `coding-standard.md` now follows Epic's C++ Coding Standard for Unreal Engine section by section, with an example for each rule. New sections:
  - class organization and copyright notice;
  - inclusive word choice;
  - portable types;
  - the standard library (which `std` headers to use);
  - JavaDoc comments;
  - `const` rules;
  - modern C++: `static_assert`, `virtual` + `override`, `auto`, lambdas, flag enums, `MoveTemp`, default member initializers;
  - formatting (braces, switch);
  - namespaces;
  - physical dependencies;
  - encapsulation;
  - API design;
  - general style;
  - platform and third-party code;
  - the C++20 baseline.
- **New `engine-practices.md`:**
  - threads (game thread, `UE::Tasks`, `ParallelFor`, locks, cancellation);
  - performance;
  - asset references and async loading;
  - profiling (trace scopes, Unreal Insights);
  - console variables and commands;
  - deprecating your own APIs and saved properties;
  - save-data custom versions.
- **Size rules made precise:**
  - typical file size 200–400 lines;
  - blank and comment-only lines don't count;
  - about 4–5 parameters at most;
  - exceptions for test specs, generated files and constant data.
- **New size check when Claude finishes:** it warns about edited C++ files over 800 code lines and touched functions over 50.
- **Reviewer, planner and test writer** check the new rules. The reviewer is the single place that sets severities:
  - threading and deferred lambdas are HIGH;
  - API design and performance are MEDIUM;
  - pure style is LOW, reported once per file.
- **Review fixes before release:**
  - ECU's own additions are marked "(ECU)", and missing Epic items are added (the `In` prefix for template parameters, testing flag enums, `uint8` Blueprint enums, Epic's third-party markers);
  - safe cancellation of background tasks, with a shared flag and waiting in `ShutdownModule`;
  - `PrimaryActorTick` for actors;
  - the async-load snippet keeps its handle;
  - no `Exec` on subsystems;
  - the size reader handles trailing return types, brace-init initializer lists, `#if`/`#else` branches and test `It` blocks, and is faster;
  - the size check no longer pushes Claude to refactor code that was already too big;
  - the README no longer mentions any other Claude Code plugin.

## 0.2.1 (11 Dec 2026)

- **Renamed from Toolsmith to ECU** (Engine Control Unit). The commands are now `/ecu:...`, the agents `ecu:...` and the settings `ECU_ALLOW_ENGINE_EDITS` / `ECU_ALLOW_CONFIG_EDITS`. The debug marker is `// ecu:allow-debug`, the rules folder `.claude/rules/ecu/`, and the fallback data folder `~/.ecu`.
- **New README:**
  - what ECU is and why to use it;
  - install, update and uninstall;
  - terminal vs the Unreal Assistant panel;
  - a start-here table and a walkthrough;
  - the full reference: commands, agents, standard, hooks, settings, scripts and the MCP;
  - safety, troubleshooting, FAQ and roadmap.

## 0.2.0 (11 Dec 2026)

- **C++ only.** Removed Blueprint, Editor Utility Widget and Python suggestions. No new Blueprint exposure; existing specifiers are kept because UE5 Blueprints may use them.
- **UE6-friendly C++ rule** (`ue6-readiness.md`): logic in plain C++, with Actors, Components and widgets as thin adapters. The planner marks classes as logic or adapter, and the reviewer flags new Blueprint exposure and logic in adapters.
- **New commands:**
  - `plan`: a planning mode that waits for your OK.
  - `fix-bug`: failing test first.
  - `refactor`: behavior-preserving, with CoreRedirects.
  - `refactor-clean`: Unreal-aware dead-code removal.
- **New scripts:** `reflected-symbols.mjs` and `core-redirect.mjs`.
- **New hooks:**
  - Config protection, which stops edits that turn warnings or lint off.
  - An Unreal MCP health check.
  - A leftover-debug check when Claude finishes.
- The `UncookedOnly` and `Developer` module types are no longer suggested.
- **Fixes from the 0.2 review:**
  - Interface redirects now strip the U/I prefix.
  - The parser handles `UE_DEPRECATED`/`alignas` types, interface owners, dynamic delegates, old-style namespaced enums, enum values and character literals.
  - Refactor adds each CoreRedirect before any build or editor launch, and says not to save assets until it's verified.
  - Clean-up requires "Find in Blueprints" plus no assets of the owning class before removing reflected functions or properties.
  - The debug check only covers lines Claude added this session, not the user's work.
  - The config guard allows scoped deprecation shims and catches more suppression forms.
  - A refused `localhost` no longer blocks MCP calls.

## 0.1.0 (11 Dec 2026)

- First version:
  - Unreal standards;
  - scaffold, add-module, menu, tab and Details panel commands;
  - build, test and review;
  - 4 agents;
  - session, path-guard and clang-format hooks;
  - helper scripts.
