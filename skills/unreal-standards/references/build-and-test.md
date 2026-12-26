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

UnrealBuildTool may leave a `Module.<Module>.cpp.old` unity backup. Recovery accepts that exact name only alongside its current file in the matching module folder. Both must fit the 256 KiB verification buffer and contain the recognized generator header and C++ includes only. Leave unmatched backups for review. After a restore, compare the full relative file list and hashes with the original inventory and check neighboring files separately.

## Content validation

For `CompileAllBlueprints` scope or log review, follow **Review a headless compile** in `${ECU_ROOT}/skills/unreal-standards/references/blueprints.md`. Skip Data Validation and stop after the read-only review. If the guide is unavailable, leave the switch unverified.

Use existing C++ validation rules. For an approved class selection in a closed editor with current binaries, use the engine's discovered commandlet executable. For example, in PowerShell with a new absolute log path outside the project and a verified class path:

```powershell
$started = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
& "<tools.editorCmd>" "<uproject>" -run=DataValidation "-AssetType=/Script/Inventory.ItemData" -IncludeOnlyOnDiskAssets -unattended -nop4 -nosound "-abslog=$log"
$code = $LASTEXITCODE
```

Check the Data Validation plugin and project rules first. Include subclasses when determining scope. Never drop a filter on failure. Provide comma-separated object paths such as `/Game/Items/Apple.Apple,/Game/Items/Pear.Pear` from an independent inventory. UE 5.9 may emit only per-asset outcomes. Compare those identities and the commandlet completion with the process exit, errors and warning counts. Record unresolved validation separately from a known failure.

An internal commandlet completion line can say `result 0` even when an asset is invalid and the process exits with an error. Preserve the actual exit, the final error summary and the failing object paths together.

### Cross-asset references

An internal path to an ending proves nothing about links to another asset. Report each rule actually observed. Keep known failures separate from missing evidence. During review, outline the checks without loading, compiling or repairing assets.

For stock `UDataTable` assets, a native rule belongs in an Editor module with a private `DataValidation` dependency. When outlining a `UEditorValidatorBase` rule, identify both UE 5.9 overloads by their parameters.

```cpp
bool CanValidateAsset_Implementation(const FAssetData& Data, UObject* Asset, FDataValidationContext& Context) const override;
EDataValidationResult ValidateLoadedAsset_Implementation(const FAssetData& Data, UObject* Asset, FDataValidationContext& Context) override;
```

Select the intended source assets by identity and schema in the first hook. In the second, report the source table, row, field, expected and actual target with `AssetFails` and return `Invalid` for a broken link. Only call `AssetPasses` and return `Valid` after all required checks succeed. A skipped rule cannot establish coverage.

- **Dialogue and quest rows.** `FDataTableRowHandle::IsNull()` is true only when both the table and row name are empty. Allow that only for an optional link. Reject partial handles even though `IsNull()` is false. Check full table identity before checking the required row type with `GetRowStruct()` and looking up the key with `FindRow<ExpectedRow>(RowName, ContextString, false)`. A same-named row in another table can pass a typed lookup. Claim a missing row only with complete evidence for the right table.
- **Explicit StateTree destinations.** Avoid `IsReadyToRun()` during review. It can synchronously compile a pending tree in the editor. Pending or missing compiled data leaves the target unverified. With current data from the owning tree, resolve the stored GUID with `GetStateHandleFromId` and confirm the state with `GetStateFromHandle`. Cached indices can refer to different states across trees or revisions. A resolved target alone cannot prove a transition will fire.

### Graphs and layouts

Use these checks when the requested assets represent connected data. Read the project's schema, entry points, required goals and allowed endings first. Keep the current middleware. A valid package can still contain an impossible path.

- **Dialogue and quests.** Check stable IDs before constructing a lookup. Include duplicates after the importer's name normalization, missing targets and missing localization keys. Separate key presence from translated text. Traverse forward from each entry. Traverse in reverse from allowed endings to find reachable choices that cannot reach any ending. A loop with an exit can be intentional. Report the first affected ID and a path to it.
- **Conditions.** A structural path may require a key obtained only beyond its own locked door. Check the initial state and transitions, including mutually exclusive flags, costs and one-time rewards. If a validator ignores conditions or reaches a search limit, report runtime feasibility as unverified.
- **Generated layouts.** Record the generator revision, seed, settings, ordered inputs and start and exit rules. Recreate the same seed in a clean run and compare a canonical list of cells and connections. Preserve order where it affects gameplay. Check bounds, legal edges and disconnected required goals independently of repeatability. Include an invalid seed and a known broken layout. Record the failing seed before any retry.

Separate ID checks, graph reachability, generator repeatability, navigation and actual play. Report only the layers exercised by the selected rules. A passing seed sample cannot establish all possible layouts.

## Game packaging

### Diagnose an existing run

Use the matching UAT log, cook log and process exit code. Follow the first actionable error back to its stage, source line or package path. Quote only the relevant sanitized line. Use the engine's log triage guide when available. A final `Unknown Cook Failure` or `BUILD FAILED` alone leaves the cause unknown. If markers stop partway, distinguish the last completed stage from the interrupted one. Never rerun a build just to explain a log.

For a missing map, compare the expected long package name, configured default map, cook selection and staged content or container manifest from this run. Check the project's actual pak and IoStore settings. A file extension alone cannot prove a particular map shipped. A successful archive can still open the wrong map. Compare the final completed load without a command-line map override. Report a missing load marker as unverified. Keep packaging, startup and gameplay results separate.

### Verify Win64 Shipping

Only for an explicit Shipping request, replace `-clientconfig=Development` in the example with `-clientconfig=Shipping`. Keep `-platform=Win64` and select one configuration. UE 5.9 also accepts `-config` and `-configuration` as fallbacks for `-clientconfig`. A requested configuration or a passing `--artifact` check alone cannot prove what shipped.

Check the same-run Game target receipt for the requested target, Win64 and Shipping. Trace its `Launch` executable through the staging manifest to the inner archived game and verify the file identity, for example with matching hashes. Windows can use `BootstrapPackagedGame-Win64-Shipping.exe` for the root launcher even in Development. Reject a mismatch. Missing links leave the configuration unverified and block launch.

Shipping logging can be compiled out. Silence alone cannot establish the cause. For an authorized smoke check use an external timeout and record the inner game's process ID and exit code. Without a completed default map load or equivalent observation from that same process, report startup as unverified even on exit 0. Do not rebuild or change logging to prove startup of an existing archive. A different binary needs its own evidence.

### Create a fresh archive

For Win64 Development use the engine's AutomationTool. Preserve the project's configured map selection and container settings. Check the current target and adjust the example for a verified custom Game target. Use a new archive destination outside the project. Never reuse a previous output folder. Cooking, staging and archiving can each consume significant space.

Check the effective Windows packaging settings, including inherited defaults. The example below assumes a standalone archive with `UsePakFile=True` and `bUseIoStore=True`. Pass `-pak -iostore` explicitly for that combination. For Pak alone use `-pak`. For loose files confirm the cook can produce them. Do not change project settings to fit the example.

```powershell
if (Test-Path -LiteralPath $archive) { throw 'Choose a new archive folder.' }
$started = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
& "<tools.runUat>" BuildCookRun "-project=<uproject>" -platform=Win64 -clientconfig=Development -build -cook -pak -iostore -stage -package -archive "-archivedirectory=$archive" -unattended -nop4 -utf8output
$code = $LASTEXITCODE
```

Capture the fresh UAT console stream once or use the matching run log. If using an existing UAT log, confirm its format includes the stage markers. A successful prebuilt game package can omit the native build stage. Report missing evidence for requested compilation. Check the exact project executable in the archive. Never run a binary located in the project tree.

Check the archive against the intended delivery mode. In UE 5.9 a root `ue.projectstore` pointing at Zen with no local game containers can indicate file-server staging. A successful archive alone cannot establish standalone readiness. For an IoStore build verify the expected local containers and their mount in the game log. If reusing a cook, keep the original build and cook evidence separate from the staging log and match their project, platform and cooked inputs.

For an unattended startup check use a new log, a fresh start time and a bounded wait. For a compatible 5.9 Development build, `-unattended -AgentMode -nosound -Seconds=10 -ExitTimeout=120` bounds a short run. Use `-nullrhi` only when graphics are outside the check. Record the actual exit code. Compare the final completed map load to the requested long package name. A forced map argument would hide an incorrect default.

## Playable session

Use this check when the developer requests an end-to-end playthrough. Select one observable goal, such as collecting an item, saving at a checkpoint and completing the route after a restart. Record the target, build identity, map, input path and expected state before starting. Use a disposable profile isolated from real saves and cloud sync.

1. Start a fresh session. Check that a single interaction changes state once. Open the inventory, try a gameplay input while it is open and verify the world did not advance. Check selection, cancel and return to gameplay.
2. Save, return to the title and exit normally. Record the checkpoint, inventory IDs and quantities, settings in scope and save revision. Preserve the original evidence on failure.
3. Start a second process with the same build and isolated profile. Load through the normal continue path. Compare the recorded state before taking another action, then finish the goal. A successful map load or visible Continue button alone cannot establish restoration.
4. Verify visible focus, text and controls at the requested aspect ratios. Separate rendered observations from headless assertions. Identify each physical device tested and distinguish simulated keys, injected actions and real input. Mark missing device checks unverified.

Report archive, startup, restored state and gameplay completion independently. A lost item, wrong map, duplicate interaction or blocked route fails the affected check even when the process exits zero. Stop on an unexpected profile, build or save destination.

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
- For work that spans frames, simple tests use latent commands (`ADD_LATENT_AUTOMATION_COMMAND`) and specs use `LatentIt`.

### CQTest fixtures

Choose `IMPLEMENT_SIMPLE_AUTOMATION_TEST` for an independent check or a spec for nested `Describe` / `It` cases. Choose CQTest when several methods need the same setup and cleanup, each with a fresh fixture. Preserve an existing suite's style when it fits.

In UE 5.9, verify `Source/Developer/CQTest/Public/CQTest.h` and `CQTest.Build.cs` in the selected engine. The CQTest plugin contains the framework's own tests. No plugin toggle is needed. If the module is unavailable, use a simple test or spec.

Keep these tests in an Editor module, even when testing Runtime logic. `CQTest.h` includes `Engine/Engine.h`. Check that the Editor module already depends on `Engine` or add it privately if missing. In its `Build.cs` constructor, gate the private CQTest dependency and define the same switch for every target. A non-Shipping check alone would also admit Development games.

```csharp
bool bUseCQTest = Target.Type == TargetType.Editor
    && Target.bBuildDeveloperTools
    && Target.Configuration != UnrealTargetConfiguration.Shipping
    && !Target.bForceDisableAutomationTests
    && (Target.Configuration != UnrealTargetConfiguration.Test || Target.bForceCompileDevelopmentAutomationTests);
PrivateDefinitions.Add("WITH_MYTOOL_CQTEST=" + (bUseCQTest ? "1" : "0"));
if (bUseCQTest)
{
    PrivateDependencyModuleNames.Add("CQTest");
}
```

`TEST_CLASS` defaults to all application contexts. For this editor suite use `TEST_CLASS_WITH_FLAGS` with one filter. Give the class a unique name and each `TEST_METHOD` one bare identifier. Use the directory, class and method to check discovery, for example `MyTool.Editor.FMyToolQueueTest.ReportsName`.

This example assumes a private queue with a game-thread completion delegate and synchronous cancellation. Adapt the queue API and timeout to the feature. Keep constructors free of side effects because registration also creates a fixture.

```cpp
#if WITH_DEV_AUTOMATION_TESTS && WITH_MYTOOL_CQTEST
#include "MyToolQueue.h"
#include "CQTest.h"

TEST_CLASS_WITH_FLAGS(FMyToolQueueTest, "MyTool.Editor",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
{
	FMyToolQueue Queue;
	FDelegateHandle Handle;
	FString Result;
	bool bCompleted = false;

	BEFORE_EACH()
	{
		// CQTest keeps this fixture alive through Then. Teardown unbinds and cancels synchronously.
		Handle = Queue.OnComplete.AddLambda([this](const FString& Name)
		{
			Result = Name;
			bCompleted = true;
		});
	}

	TEST_METHOD(ReportsName)
	{
		ASSERT_THAT(IsTrue(Queue.Submit(TEXT("Rock"))));
		TestCommandBuilder.Until([this]()
		{
			return bCompleted;
		}, FTimespan::FromSeconds(2)).Then([this]()
		{
			ASSERT_THAT(AreEqual(FString(TEXT("Rock")), Result));
		});
	}

	TEST_METHOD(RejectsEmptyName)
	{
		ASSERT_THAT(IsFalse(Queue.Submit(TEXT(""))));
	}

	AFTER_EACH()
	{
		if (Handle.IsValid())
		{
			Queue.OnComplete.Remove(Handle);
		}
		Queue.CancelPending();
	}
};
#endif
```

A setup error skips the method, a timeout skips `Then` and `ASSERT_THAT` can return early. Make `AFTER_EACH` safe after partial setup, remove only owned bindings and stop outstanding work before destroying the fixture. Wait for an observable condition with a timeout and keep captured state alive through completion. Avoid sleeps and references to stack locals.

For a shared service, store the submitted job ID, ignore unrelated callbacks and cancel only that job if still pending. Never drain a shared queue. If cancellation can finish asynchronously, prevent late callbacks from touching a destroyed fixture.

Report CQTest build, discovery, execution and packaged dependency exclusion separately, even for a design. Mark each unsupported result **unverified**. With no reports, state all four explicitly.

- **Build** needs a successful build of the intended Editor target and revision.
- **Discovery** needs the expected full test paths including the class and each method in the current test inventory.
- **Execution** needs fresh results for each requested method. Reserve “not run” for evidence that a test was skipped. A missing report leaves prior execution unknown.
- **Packaged dependency exclusion** needs evidence from the actual game target that CQTest is absent from its dependencies. Editor compilation alone cannot establish this.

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
