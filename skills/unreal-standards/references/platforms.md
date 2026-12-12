# Windows, macOS and Linux

ECU runs on all three. The agent, the engine and the shell differ on each, so check `platform` in the output of `node "${CLAUDE_PLUGIN_ROOT}/scripts/ue-env.mjs"` (`win32`, `darwin` or `linux`) before giving commands. Never assume Windows.

## Commands per system

`ue-env` gives the full paths in `tools`. Use those, not paths typed from memory.

| Job | Windows | macOS | Linux |
| --- | --- | --- | --- |
| Full build | `Engine\Build\BatchFiles\Build.bat` | `Engine/Build/BatchFiles/Mac/Build.sh` | `Engine/Build/BatchFiles/Linux/Build.sh` |
| Build platform name | `Win64` | `Mac` | `Linux` |
| Packaging check | `RunUAT.bat BuildPlugin` | `RunUAT.sh BuildPlugin` | `RunUAT.sh BuildPlugin` |
| Editor | `Engine\Binaries\Win64\UnrealEditor.exe` | `Engine/Binaries/Mac/UnrealEditor.app` | `Engine/Binaries/Linux/UnrealEditor` |
| Headless editor (tests, commandlets) | `UnrealEditor-Cmd.exe` | `UnrealEditor.app/Contents/MacOS/UnrealEditor` | `Engine/Binaries/Linux/UnrealEditor-Cmd` |
| Is the editor running? | `tasklist /FI "IMAGENAME eq UnrealEditor.exe"` | `pgrep -x UnrealEditor` | `pgrep -x UnrealEditor` |
| Default engine folder | `C:\Program Files\Epic Games\UE_5.9` (from the registry) | `/Users/Shared/Epic Games/UE_5.9` | None; set `UE_ENGINE_DIR` |
| C++ toolchain | Visual Studio with "Game development with C++" | Xcode | The clang toolchain Epic lists for the engine version |

Check Epic's requirements page for your engine version's exact Visual Studio, Xcode or clang version: the wrong version is the most common first build error.

ECU's scripts (`run-tests`, `open-editor`, `module-graph` and the rest) already pick the right program for the system. Prefer them to hand-written commands.

## Shells

The agent's shell decides the syntax. **Windows has two shells that don't share syntax**, so check which one a user is in before giving them a command.

| | PowerShell | Command Prompt (`cmd`) | bash / zsh (macOS, Linux) |
| --- | --- | --- | --- |
| Run a program with spaces in its path | `& "C:\Program Files\...\Build.bat" ...` | `"C:\Program Files\...\Build.bat" ...` | `"/Users/Shared/Epic Games/.../Build.sh" ...` |
| Set a variable for this session | `$env:UE_ENGINE_DIR = "C:\..."` | `set UE_ENGINE_DIR=C:\...` | `export UE_ENGINE_DIR="/..."` |
| Set it permanently | `setx UE_ENGINE_DIR "C:\..."` (new windows only) | `setx UE_ENGINE_DIR "C:\..."` | add the `export` line to `~/.zshrc` or `~/.bashrc` |
| Change folder and drive | `cd C:\Games\MyGame` | `cd /d C:\Games\MyGame` | `cd ~/Games/MyGame` |
| Save output to a file | `... 2>&1 \| Out-File -Encoding utf8 out.log` | `... > out.log 2>&1` | `... > out.log 2>&1` |

When you tell a user to run something, say which shell it's for. If they might be in either Windows shell, give the form that works in both, such as `node script.mjs` with quoted paths.

## Paths and files

- **Separators:** in C++ and `Build.cs`, build paths with `FPaths::Combine` and `Path.Combine`, never by joining strings with `\`. Forward slashes work in Unreal paths on every system.
- **Case:** macOS and Windows usually ignore letter case in file names, but Linux doesn't. `#include "myheader.h"` for `MyHeader.h` builds on Windows and fails on Linux. Match the case exactly in includes, `Build.cs` module names and asset paths.
- **Spaces:** engine and project folders often contain spaces (`Program Files`, `Unreal Projects`, `Epic Games`). Quote every path in commands.
- **Long paths on Windows:** Windows has a 260-character path limit in many tools. Keep project, plugin, module and file names short, because `Intermediate/` paths get long.
- **Line endings:** keep LF in the repository (`.gitattributes` with `* text=auto eol=lf`). Windows tools handle LF, and mixed endings break diffs and generated-file checks.
- **Permissions:** shell scripts (`.sh`) need the execute bit on macOS and Linux (`chmod +x`). Windows has no execute bit.
- **Deleting and renaming:** Windows can't delete or rename a file or folder that a process has open, including the folder a program is running in, and DLLs the editor has loaded. Close the editor, or move out of the folder, first.

## Live Coding

- **Windows:** Live Coding works. ECU compiles function-body changes through the MCP (`LiveCodingToolset.CompileLiveCoding`).
- **Linux:** the editor has no Live Coding. Every C++ change needs a full build with the editor closed. Inside the editor's Assistant panel, that means each compile is a handoff.
- **macOS:** check whether **Editor Preferences > Live Coding** exists in your engine version. If it doesn't, or the compile tool reports Live Coding as unavailable, treat it like Linux.

The build skill falls back to a full build when Live Coding isn't available.

## Writing C++ that builds everywhere

- **Platform code goes in platform folders** (`Private/Windows/`, `Private/Mac/`, `Private/Linux/`), and the rest of the code calls it through one shared interface. Prefer the engine's HAL (`FPlatformProcess`, `FPlatformMisc`, `FPlatformFileManager`, `FPaths`) to platform APIs.
- **`PLATFORM_WINDOWS`, `PLATFORM_MAC` and `PLATFORM_LINUX`** checks only appear inside those folders, or around a single include.
- **Windows headers:** never include `<windows.h>` directly in shared code. Inside `Private/Windows/`, wrap it in `#include "Windows/AllowWindowsPlatformTypes.h"` and `#include "Windows/HideWindowsPlatformTypes.h"`.
- **No compiler-specific code** outside platform folders: no MSVC-only pragmas, no `__declspec`. Use the engine's macros (`FORCEINLINE`, `DEPRECATED` macros, `_API` exports).
- **Clang is stricter than MSVC:**
  - code that builds on Windows can fail on macOS and Linux;
  - common causes are a missing `#include` (MSVC is lenient about includes that arrive indirectly), a missing `typename` or `template` keyword, and narrowing conversions.
  - Build for another platform before calling a plugin cross-platform.
- **Text:** use `TCHAR`, `TEXT("")` and `FString`, never `wchar_t` or `char` strings in engine APIs. `TCHAR` isn't the same size on every system.
- **Per-platform modules and libraries:**
  - limit a module with `"PlatformAllowList": ["Win64"]` in the `.uplugin`;
  - in `Build.cs`, add platform libraries under `if (Target.Platform == UnrealTargetPlatform.Win64)` (or `.Mac`, `.Linux`);
  - a plugin that ships for several systems needs each third-party library built for each of them.

## Claims about support

Only call a plugin "Windows, macOS and Linux" after it has built and its tests have passed on each one, for example in CI. Otherwise, say which systems it was tested on.
