---
description: Build the Unreal project and its plugins - Live Coding through the Unreal MCP for function-body changes, or a full build (closing the editor from a terminal session, or a handoff when running inside the editor's Assistant panel), fix errors, and reopen the editor.
argument-hint: "[--package] [--no-reopen]"
disable-model-invocation: true
---

# Build

Options: `$ARGUMENTS`

1. **Paths and mode.** Reuse complete `ue-env` results for the same project, engine, configuration and host. When missing, changed or uncertain, run `node "${ECU_ROOT}/scripts/ue-env.mjs"`. If `engineDir` is null, stop and show `problem`. Note `inEditor`:
   - `true` means this session runs inside the Unreal Editor (the Unreal Assistant panel). **Never close, restart or exit the editor:** that ends this session.
   - Use the relevant build or packaging section of `${ECU_ROOT}/skills/unreal-standards/references/build-and-test.md` if needed.
2. **Live Coding or full build?** Use `git diff --name-only` and what you changed this session.
   - **Live Coding** is enough when only the bodies of existing functions in `.cpp` files changed.
   - **A full build** is needed for anything else: headers, `UCLASS`/`UFUNCTION`/`UPROPERTY`/`USTRUCT` changes, new or deleted files, `Build.cs`, `.uplugin`, a new module or a new plugin.
3. **Live Coding, through the MCP** (the editor must be open):
   1. Follow `${ECU_ROOT}/skills/unreal-mcp/SKILL.md`. Reuse the current Live Coding schema or discover the missing description for `LiveCodingToolset.CompileLiveCoding`.
   2. Invoke it once, using `call_tool` in search mode. It compiles and waits for the result. Make no other Unreal MCP call until it returns.
      If the call times out, the compile may still be running in the editor. Wait about 30 seconds, check the Live Coding result in `Saved/Logs/<Project>.log`, and recompile only if the first attempt ended and another compile is needed.
   3. If it reports errors, give the first errors and the changed files to the `ecu:ue-build-resolver` agent, apply its smallest fix, and compile again. Stop after 3 rounds and report.
   4. If Live Coding is off, ask the user to turn it on (**Edit > Editor Preferences > Live Coding**). In a terminal session, a full build is the alternative.
      **Linux has no Live Coding, and macOS may not have it** (see `${ECU_ROOT}/skills/unreal-standards/references/platforms.md`). There, every C++ change takes the full-build path in step 4 or 5.
   5. If the toolset isn't there, ask the user to enable the **All Toolsets** plugin, or to press **Ctrl+Alt+F11** in the editor and tell you the result.
4. **Full build when `inEditor` is true: hand it off.** Don't close the editor, and don't run `Build.bat`: with the editor open and Live Coding on, it fails with "Unable to build while Live Coding is active".
   1. Finish code and test authoring and any outstanding pre-build review. Carry forward completed review and pending checks.
   2. Write `<projectDir>/.claude/plans/ecu-handoff.md` with: what changed, why a full build is needed, the exact build command (step 5), and the steps left after the build (tests, in-editor checks).
   3. Tell the user, in this order:
      1. save their work in the editor;
      2. close the editor, which also ends this chat;
      3. run the build command, shown with the real paths, in the syntax of their shell (PowerShell, Command Prompt, or Terminal on macOS and Linux);
      4. reopen the editor and the Assistant panel, and say "continue the ECU handoff".
   4. Stop. The next session sees the handoff file at start, checks the build result in `Saved/Logs` or asks the user for it, and continues.
5. **Full build from a terminal session** (`inEditor` is false):
   1. **Close the editor if it's open.** Check whether the Unreal MCP answers, and also look for a running editor in case its MCP is off: `tasklist /FI "IMAGENAME eq UnrealEditor.exe"` on Windows, or `pgrep -f UnrealEditor` elsewhere. If it's open, follow "Closing and reopening the editor" in `${ECU_ROOT}/skills/unreal-mcp/SKILL.md`. **Ask the user to save, and wait for their OK, before closing.**
   2. **Build.**
      - Target: `<projectName>Editor` if `Source/<projectName>Editor.Target.cs` exists, otherwise `UnrealEditor`.
      - Command: `"<tools.build>" <Target> Win64 Development "-Project=<uproject>" -WaitMutex`. Use `Linux` or `Mac` in place of `Win64` on those systems. In PowerShell, start it with `&`; in Command Prompt and bash/zsh, run the quoted path as it is.
      - Give it a long timeout (up to 10 minutes), or run it in the background and check its output. A build is done when the output shows `Result: Succeeded` or `Result: Failed`.
   3. **If it fails:** give the first errors (not the last) and the changed files to the `ecu:ue-build-resolver` agent, apply its smallest fix and rebuild. Stop after 3 rounds, and report the remaining errors with what was tried.
   4. **Reopen the editor** (unless `--no-reopen`) with `node "${ECU_ROOT}/scripts/open-editor.mjs"`, and wait for the MCP to answer, as the MCP skill describes.

   Never "fix" a build by disabling warnings, deleting `Intermediate/` or `Binaries/` without saying so, or editing engine files.
6. **Plugin packaging check** (when `--package` was given, or before calling a plugin finished): `"<tools.runUat>" BuildPlugin "-Plugin=<.uplugin>" "-Package=<temp folder outside the project>" -TargetPlatforms=Win64`. It builds the plugin on its own, in a temporary host project. Inside the editor, add this command to the handoff rather than running it, in case it collides with the running editor's build. For games use `/ecu:package-game`.
7. **Report:** Live Coding or full build (or handoff), the result, the time it took, warnings from the plugin's own files, and whether the editor is open.
