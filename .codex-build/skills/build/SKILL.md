---
name: build
description: Build the Unreal project and its plugins - choose Live Coding or a full build, close the editor safely, run Build.bat (or the plugin packaging check), fix errors, and reopen the editor.
---

# Build

Usage: `$ecu:build [--package] [--no-reopen]`

Options: the text given after the skill name

1. **Paths.** Run `node "<ecu>/scripts/ue-env.mjs"`. If `engineDir` is null, stop and show `problem`. Read `<ecu>/.codex-build/skills/unreal-standards/references/build-and-test.md`.
2. **Live Coding or full build?** Use `git diff --name-only` and what you changed this session.
   - Only `.cpp` function bodies changed and the editor is open: tell the user that Live Coding (Ctrl+Alt+F11) is enough, and stop unless they want a full build.
   - Headers, reflection macros, new files, `Build.cs`, `.uplugin` or a new module or plugin changed: do a full build.
3. **Close the editor if it's open.** Check whether the Unreal MCP answers. Also check for a running editor, in case its MCP is off: `tasklist /FI "IMAGENAME eq UnrealEditor.exe"` on Windows, or `pgrep -f UnrealEditor` elsewhere. If the editor is open, follow "Closing and reopening the editor" in `<ecu>/.codex-build/skills/unreal-mcp/SKILL.md`. **Ask the user to save, and wait for their OK, before closing.**
4. **Build.**
   - Target: `<projectName>Editor` if `Source/<projectName>Editor.Target.cs` exists, otherwise `UnrealEditor`.
   - Command: `"<tools.build>" <Target> Win64 Development "-Project=<uproject>" -WaitMutex`. Use `Linux` or `Mac` in place of `Win64` on those systems. In PowerShell, start it with `&`.
   - Give it a long timeout (up to 10 minutes), or run it in the background and check its output. A build is done when the output shows `Result: Succeeded` or `Result: Failed`.
5. **If it fails:**
   1. Give the first errors (not the last) and the changed files to the `ue_build_resolver` agent.
   2. Apply its smallest fix and rebuild.
   3. Stop after 3 rounds, and report the remaining errors with what was tried.

   Never "fix" a build by disabling warnings, deleting `Intermediate/` or `Binaries/` without saying so, or editing engine files.
6. **Packaging check** (when `--package` was given, or before calling a plugin finished): `"<tools.runUat>" BuildPlugin "-Plugin=<.uplugin>" "-Package=<temp folder outside the project>" -TargetPlatforms=Win64`.
7. **Reopen the editor** (unless `--no-reopen`) with `node "<ecu>/scripts/open-editor.mjs"`, and wait for the MCP to answer, as the MCP skill describes.
8. **Report:** the build result, the time it took, warnings from the plugin's own files, and whether the editor is open again.

---

**Using ECU in Codex:**

- `<ecu>` is the ECU plugin folder. The ECU session-start message gives its path. Without that message, it is three folders above this SKILL.md: the folder that holds `.codex-plugin/`, `scripts/` and `hooks/`.
- ECU's agents (`ue_build_resolver`, `ue_cpp_reviewer`, `ue_planner`, `ue_test_writer`) are Codex custom agents, added to a project by $ecu:install-agents. If one isn't installed, start a subagent with `<ecu>/.codex-build/agents/<agent>.md` as its instructions. If subagents aren't available, follow that file yourself, in a separate pass.
- When you start an ECU agent, put the ECU plugin folder's path in its task.
