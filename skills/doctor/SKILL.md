---
description: Check that this machine and project are ready for ECU - Node, the Unreal project and engine, build tools, the Unreal MCP, clang-format - and say how to fix whatever is missing.
argument-hint: "[project folder]"
---

# ECU doctor

Check each item, then report a table: **Check · Result · Fix**. Use ✅, ⚠️ or ❌ for the result. Don't change anything; this only reports.

1. **Node**: run `node --version`. Version 18.17 or later is needed for ECU's scripts and hooks.
2. **Project and engine**: run `node "${ECU_ROOT}/scripts/ue-env.mjs" --harness claude`. Pass the supplied project folder or `.uproject` file with `--project "$ARGUMENTS"`. Reuse matching session results.
   - No `.uproject`: say Claude Code must be started in, or pointed at, the Unreal project folder.
   - `engineDir` is null: show `problem`. It already says how to set `UE_ENGINE_DIR` in the shells of the user's system.
3. **Engine tools exist**: check that `tools.build`, `tools.runUat`, `tools.editorCmd` and `tools.editor` are files. A launcher install without "Engine Source" can still build plugins. A missing `Build.bat` means the engine path is wrong.
4. **C++ toolchain**, by `platform` (see `${ECU_ROOT}/skills/unreal-standards/references/platforms.md`):
   - **Windows:** Visual Studio 2022 or later with "Game development with C++". Use `vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64` if `vswhere` is on PATH; otherwise look under `C:\Program Files (x86)\Microsoft Visual Studio\Installer\`.
   - **macOS:** `xcodebuild -version` and `xcode-select -p`. The full Xcode app is needed, not only the command line tools.
   - **Linux:** the engine's bundled clang toolchain, from running `Setup.sh` in a source build, or the version Epic lists for the engine.

   Check Epic's requirements page for the exact versions the engine expects. If nothing is found, warn that the build will tell you for certain.
   - **Live Coding:** say it's available on Windows; on Linux every change needs a full build; on macOS check Editor Preferences.
   - **Shell:** when giving commands, say which shell they're for.
4b. **Engine build**: `engineBuild` from `ue-env` is `installed` (the Epic Games Launcher, or a team installed build) or `source`. Both build editor plugins and games. Only a source build, or an installed build made with server support, can build dedicated `Server` and `Client` targets. Report it as information, not a problem.
5. **Build targets.** Preview `node "${ECU_ROOT}/scripts/build-project.mjs" --project "<uproject>"`. Check custom Editor and Game rules, generated hybrid rules and content-only projects. A missing conventional filename alone cannot establish project type. If ambiguous, use the build skill's `--mode query` workflow with Unreal closed. Report uncertainty until verified.
6. **Where ECU runs**: from `ue-env`, `inEditor` true means inside the Unreal Editor (the Assistant panel). There, the editor connects the session to its MCP itself: skip the config checks in the next step, and check only that the `list_toolsets` tool answers.
7. **Unreal MCP** (terminal sessions). Report any `mcpWarnings` without printing config contents. A supplied path selects the project. It does not start the editor.
   - `mcpUrl` is null: give the setup steps. Enable the **Unreal MCP** and **All Toolsets** plugins, run `ModelContextProtocol.GenerateClientConfig All` in the editor console, then restart Claude Code in the project folder.
   - `mcpProblem` is set: show it, because the `.mcp.json` file is broken.
   - `mcpUrl` is set: if `mcp__unreal-mcp__list_toolsets` is available, call it once and report the toolset count. If it isn't available or doesn't connect, report the editor as closed, or say that `/mcp` may need to reconnect if the editor is open.
8. **clang-format** (optional): `clang-format --version`, and whether the project has a `.clang-format`. ECU formats C++ only when both are present.
9. **Modules**: run `node "${ECU_ROOT}/scripts/module-graph.mjs" --path <projectDir>`. Report the module count and any CRITICAL or HIGH problems (a Runtime module depending on an Editor module, cycles, missing `Plugins` entries). Don't fix them here.
10. **Git**: whether the project is a git repo, and whether `Binaries/`, `Intermediate/`, `Saved/` and `DerivedDataCache/` are ignored in `.gitignore`. Warn if not.
11. **Optional services** — inspect declared online plugins, provider modules and SDK version evidence, without connecting or showing credentials. Report configured, absent or unknown per requested target. Only require a provider for a feature that uses it. See `${ECU_ROOT}/skills/unreal-standards/references/backend-services.md`.
12. **Editor Python** — check `PythonScriptPlugin` separately for installed, enabled and available in this editor. Discover applicable tools if connected. Report unknown when the session cannot verify loading. System Python alone does not qualify. See `${ECU_ROOT}/skills/unreal-standards/references/python.md`.

End with one line: **ready**, **ready with warnings** or **not ready**, and the first thing to fix.
