# Building and testing

## Find the paths first

Reuse complete `ue-env` results for the current project, engine, configuration and host. If missing, changed or uncertain, run this command.

```text
node "${ECU_ROOT}/scripts/ue-env.mjs"
```

This prints JSON with `uproject`, `projectName`, `engineDir` and `tools.build` / `tools.runUat` / `tools.editorCmd` / `tools.editor`, plus `mcpUrl`. If `engineDir` is null, `problem` says why. The usual fix is to set `UE_ENGINE_DIR`. Use these exact paths in commands. Don't guess engine paths.

## Live Coding or a full build?

| Change | What to do |
| --- | --- |
| Only the body of existing functions in a `.cpp` | Live Coding is enough: through the MCP (`LiveCodingToolset.CompileLiveCoding`), or Ctrl+Alt+F11 in the editor |
| A header, a new `.cpp`/`.h`, `UPROPERTY`/`UFUNCTION`/`UCLASS`/`USTRUCT` changes, `Build.cs`, `.uplugin`, a new module or plugin | **Close the editor and do a full build** |

**Inside Unreal Assistant** never close the editor. Follow `/ecu:build` for the full-build handoff and pending checks. From a terminal, obtain confirmation that work is saved and permission to close before stopping an editor that conflicts with the build.

## Opening the editor

Use `node "${ECU_ROOT}/scripts/open-editor.mjs"`. It starts the editor in the background and returns at once. Never start `UnrealEditor.exe` as a foreground command: the tool call would wait until its timeout, and the timeout can kill the editor.

## Full build and IDE refresh

Use a trusted checkout and the project's exact engine. Run as the regular developer account. Preview first, without starting Unreal or creating files.

```text
node "${ECU_ROOT}/scripts/build-project.mjs" --project "<uproject>" --plugin MyTool --mode regenerate-build
```

Omit `--plugin` for a host build. A named plugin selects extra verification within the host target. For a game use `--kind Game` with its actual target and `--configuration Development`, `DebugGame` or `Shipping`. Shipping is unavailable for Editor. Game compilation leaves cooking and archiving to `/ecu:package-game`.

- **Version before build.** Only for an approved change or release, save the plugin's Version and VersionName in the Plugins panel or descriptor, or ProjectVersion in Project Settings → Description. Check the exact file on disk and any duplicate install. Use `node "${ECU_ROOT}/scripts/check-version.mjs" --plugin "<file.uplugin>" --version 12 --version-name "1.2"` or `--project "<uproject>" --project-version "1.2"`. Use the requested values. Never bump on retry.
- **Resolve the target.** Inspect source and generated rules. A custom name is valid. With ambiguous rules use `--mode query --execute` after shutdown to run UnrealBuildTool (UBT), then specify `--target <Name>`. A content-only host can use UnrealEditor. For hybrid projects needing temporary rules, explicitly select the project-specific target after checking its name. UBT may write generated files even during discovery. Stop if the actual targets disagree.
- **Choose the smallest operation.** Default `build` uses the resolved Build.bat or Build.sh, native Win64, Mac or Linux, `-WaitMutex` and `-NoHotReloadFromIDE`. Use `regenerate` to refresh IDE files alone or `regenerate-build` to follow with compilation. The runner uses UBT `-ProjectFiles` against the host .uproject, the command-line counterpart of Generate Visual Studio project files. Confirm the selected IDE workspace. Generation alone proves nothing about binaries.
- **Run once.** With Unreal closed in an external terminal, repeat the reviewed command with `--execute`. For later execution add `--prepare` instead. Save, close, then run the returned `Saved/ECU/ECUBuild.bat`, `.command` or `.sh` once. It uses the installed ECU and Node paths. If paths change, prepare again. Do not chain a retry after a timeout. Check live processes and UBT's current log first.
- **Resume.** Repeat the original options with `--status`. Compare the operation ID, digest, target, engine and product evidence in `Saved/ECU/BuildResult.json` with the handoff. A stale, failed or incomplete result requires investigation. A lock may indicate an interrupted operation. Verify no writer remains before manually resolving it. Preserve pending work before explicitly superseding it with `--replace <id>`. Keep logs in their original locations.
- **Verify.** Inspect new errors and warnings, including the first compiler error. Check actual loaded paths and the process start time after restart. Recheck external dependencies, editor state and test scope separately. To detect missing includes hidden by unity builds, use a separate verified native build with `-DisableUnity`.

## Plugin recovery on Windows x64

This is optional recovery for a specific source plugin. From an external terminal with Unreal closed, preview `--mode reset-build --plugin MyTool`. Review the absolute path, bytes, files and all affected configurations. Only `Plugins/MyTool/Intermediate/Build/Win64/x64` is eligible. Never search for other x64 directories or remove project outputs, plugin Binaries, Saved, content or sibling plugins.

After explicit approval of that scope, repeat with `--execute --confirm <preview-token>`. The runner rechecks the tree, moves it to a unique sibling of the host project with a restore manifest, regenerates the host workspace and builds. A missing tree needs no move. Stop on unknown files, links or locks. Account for the retained copy. To restore, stop all writers, verify the manifest and original project, and rename the retained tree back only if the original location is absent. Never merge trees or automatically purge a backup.

## Separate target clean

Use only on explicit request. A target can include the project and multiple plugins. Review custom clean scripts and referenced targets first. Run `--mode preview-clean --execute` against trusted rules. This invokes Clean.bat on Windows or Build.sh with `-Clean` on other hosts and includes `-DryRun`. Preview can evaluate code and update generated state. Inspect every proposed path and stop on shared, unrelated or uncertain outputs.

Only after approval repeat the same project and target options with `--mode clean --execute --confirm <token>` or `--mode clean-build --execute --confirm <token>`. The runner repeats the preview under lock. A clean failure stops compilation. Never use a target clean as a plugin reset.

## Plugin packaging check

Follow [isolated plugin packaging](plugin-packaging.md). Use `node "${ECU_ROOT}/scripts/package-plugin.mjs" --plugin "<file.uplugin>" --project "<uproject>" --output "<new external folder>"` to preview. RunUAT BuildPlugin operates on a staged copy. Verify the package in a clean consumer before reporting it loaded.

## Content validation

Use existing C++ validation rules. For an approved class selection in a closed editor with current binaries, use the engine's discovered commandlet executable. For example, in PowerShell with a new absolute log path outside the project and a verified class path:

```powershell
$started = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
& "<tools.editorCmd>" "<uproject>" -run=DataValidation "-AssetType=/Script/Inventory.ItemData" -IncludeOnlyOnDiskAssets -unattended -nop4 -nosound "-abslog=$log"
$code = $LASTEXITCODE
```

Check the Data Validation plugin and project rules first. Include subclasses when determining scope. Never drop a filter on failure. Provide comma-separated object paths such as `/Game/Items/Apple.Apple,/Game/Items/Pear.Pear` from an independent inventory. UE 5.9 may emit only per-asset outcomes. Compare those identities and the commandlet completion with the process exit, errors and warning counts. Record unresolved validation separately from a known failure.

## Game packaging

For Win64 Development use the engine's AutomationTool. Preserve the project's configured map selection and container settings. Check the current target and adjust the example for a verified custom Game target. Use a new archive destination outside the project. Never reuse a previous output folder. Cooking, staging and archiving can each consume significant space.

```powershell
if (Test-Path -LiteralPath $archive) { throw 'Choose a new archive folder.' }
$started = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
& "<tools.runUat>" BuildCookRun "-project=<uproject>" -platform=Win64 -clientconfig=Development -build -cook -stage -package -archive "-archivedirectory=$archive" -unattended -nop4 -utf8output
$code = $LASTEXITCODE
```

Capture the fresh UAT console stream once or use the matching run log. If using an existing UAT log, confirm its format includes the stage markers. A successful prebuilt game package can omit the native build stage. Report missing evidence for requested compilation. Check the exact project executable in the archive. Never run a binary located in the project tree.

For an unattended startup check use a new log, a fresh start time and a bounded wait. For a compatible 5.9 Development build, `-unattended -AgentMode -nosound -Seconds=10 -ExitTimeout=120` bounds a short run. Use `-nullrhi` only when graphics are outside the check. Record the actual exit code. Compare the final completed map load to the requested long package name. A forced map argument would hide an incorrect default.

## Reading run evidence

The `check-evidence.mjs` helper reads one new English UE 5.9 log up to 64 MiB and writes JSON to stdout. Pass the start time in UTC epoch milliseconds recorded immediately **before** the operation. Use a fresh file for each requested run. Reuse that same file for analysis. If the format, timestamp, scope or result is ambiguous, inspect the corresponding run manually. Never infer success from exit zero alone.

## Automation tests

### Writing them

Simple test:

```cpp
#if WITH_DEV_AUTOMATION_TESTS

IMPLEMENT_SIMPLE_AUTOMATION_TEST(
	FMyToolNamingAddsPrefixTest,
	"MyTool.Editor.Naming.AddsPrefix",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)

bool FMyToolNamingAddsPrefixTest::RunTest(const FString& Parameters)
{
	// Arrange
	const FString Input = TEXT("Rock");
	// Act
	const FString Result = MyTool::MakeAssetName(Input);
	// Assert
	return TestEqual(TEXT("prefix added"), Result, FString(TEXT("SM_Rock")));
}

#endif
```

Spec test (BDD style), for several cases of one behavior:

```cpp
#if WITH_DEV_AUTOMATION_TESTS

BEGIN_DEFINE_SPEC(FMyToolNamingSpec, "MyTool.Editor.Naming",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
END_DEFINE_SPEC(FMyToolNamingSpec)

void FMyToolNamingSpec::Define()
{
	Describe("MakeAssetName", [this]()
	{
		It("adds the prefix", [this]()
		{
			TestEqual(TEXT("name"), MyTool::MakeAssetName(TEXT("Rock")), FString(TEXT("SM_Rock")));
		});
		It("leaves an existing prefix alone", [this]()
		{
			TestEqual(TEXT("name"), MyTool::MakeAssetName(TEXT("SM_Rock")), FString(TEXT("SM_Rock")));
		});
	});
}

#endif
```

Rules:

- Tests go in `Private/Tests/`, wrapped in `#if WITH_DEV_AUTOMATION_TESTS`, and are named `<Plugin>.<Module>.<Feature>.<Behavior>`, so one filter runs them all.
- Write the test first and see it fail, then write the code.
- Test logic, not pixels. Keep logic in plain classes or subsystems that tests call directly. For Slate, test that the widget builds and that its handlers call the right logic.
- Tests must not depend on whatever level or selection the editor happens to have. Create what they need, and clean it up afterwards.
- Work that spans frames uses latent commands (`ADD_LATENT_AUTOMATION_COMMAND`) or spec `LatentIt`.

### Running them

With the editor open, use the Unreal MCP's automation tools (see the MCP skill) and filter to the plugin's prefix.

With the editor closed, use the headless runner below. It reports per-test results as JSON. A pass requires a clean editor exit and a fresh, nonempty report in which every listed test succeeded. Use a new directory when passing `--report`. Check that the expected tests actually appear.

```text
node "${ECU_ROOT}/scripts/run-tests.mjs" --filter MyTool
```

`--dry-run` shows the command without running it. `--timeout-min` (default 30) limits the run. A first run can take a long time, so run it in the background and check its output rather than in the foreground. Fix the code, not the test, unless the test is wrong, and say which it was.

### Coverage

Unreal has no built-in coverage report. The usual "80% coverage" rule becomes:

- Every public function and every bug fix has a test.
- Every test fails without its code.

If you need a number, OpenCppCoverage on Windows can measure the headless test run.
