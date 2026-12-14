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

## Full build (Windows)

The target is `<ProjectName>Editor` when `Source/<ProjectName>Editor.Target.cs` exists. A project with no C++ of its own (no `Source/` folder) builds the `UnrealEditor` target with `-Project`.

PowerShell:

```powershell
& "<tools.build>" <ProjectName>Editor Win64 Development "-Project=<uproject>" -WaitMutex
```

Git Bash:

```bash
"<tools.build>" <ProjectName>Editor Win64 Development "-Project=<uproject>" -WaitMutex
```

Linux and macOS use `Build.sh` with `Linux` or `Mac` in place of `Win64`.

A build can take several minutes. Run it with a long timeout, or in the background and check the output, rather than letting a 2-minute tool timeout cut it off. A successful build ends with `Result: Succeeded`. Read the first `error` lines, not the last ones, because later errors usually follow from the first.

To find missing includes that unity builds hide, add `-DisableUnity` once before you call a plugin done.

## Plugin packaging check (before calling a plugin finished)

```powershell
& "<tools.runUat>" BuildPlugin "-Plugin=<path>\MyTool.uplugin" "-Package=$env:TEMP\MyToolPackage" -TargetPlatforms=Win64
```

This builds the plugin on its own, the way Fab and other projects would. It catches missing dependencies and editor code leaking into Runtime modules. The `-Package` folder must be **outside** the project, or the editor sees two copies of the plugin.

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
