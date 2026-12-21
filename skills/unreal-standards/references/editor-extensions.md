# Editor extensions: patterns with code

Each pattern lists its `Build.cs` dependencies. The snippets assume `#define LOCTEXT_NAMESPACE "MyTool"` at the top of the .cpp and `#undef LOCTEXT_NAMESPACE` at the end. Replace `MyTool` with the plugin's name.

Keep reusable C++ extensions separate from editor-only Python batches and toolsets. Follow `python.md` for the Python route. Avoid new Blueprint assets and Editor Utility Widgets. If a one-off change needs no lasting tool, a few Unreal MCP calls may be enough. Say so, and ask before building a plugin for it.

## Verify the editor lifecycle

In a disposable host record the starting menu entries, tab spawners, Details customizations and settings sections for the feature. Open the tab twice, confirm one live instance, close it and reopen it. Count one command invocation per action. Check that teardown removes only the feature's registrations. Register again and repeat the checks. Distinguish an explicit registration cycle from an actual module reload or a fresh editor launch.

Test undo and settings persistence separately. Record whether the value belongs to the user or the project and compare the intended config after restarting. Headless registration checks leave rendered layout, pointer input and focus unverified.

## Menu entry (Tools menu)

Dependencies: `ToolMenus`, `Slate`, `SlateCore`.

```cpp
void FMyToolEditorModule::StartupModule()
{
	UToolMenus::RegisterStartupCallback(
		FSimpleMulticastDelegate::FDelegate::CreateRaw(this, &FMyToolEditorModule::RegisterMenus));
}

void FMyToolEditorModule::ShutdownModule()
{
	UToolMenus::UnRegisterStartupCallback(this);
	UToolMenus::UnregisterOwner(this);
}

void FMyToolEditorModule::RegisterMenus()
{
	FToolMenuOwnerScoped OwnerScoped(this);
	UToolMenu* Menu = UToolMenus::Get()->ExtendMenu("LevelEditor.MainMenu.Tools");
	FToolMenuSection& Section = Menu->FindOrAddSection("MyTool", LOCTEXT("MyToolSection", "My Tool"));
	Section.AddMenuEntry(
		"OpenMyTool",
		LOCTEXT("OpenMyToolLabel", "Open My Tool"),
		LOCTEXT("OpenMyToolTooltip", "Opens the My Tool panel."),
		FSlateIcon(),
		FUIAction(FExecuteAction::CreateRaw(this, &FMyToolEditorModule::OpenMyTool)));
}
```

`FToolMenuOwnerScoped` + `UnregisterOwner(this)` removes every entry the module added. `CreateRaw(this, ...)` is safe here only because the module outlives its menus and unregisters them at shutdown.

## Toolbar button (level editor)

Same dependencies. This is the menu and section Epic's own "Editor Toolbar Button" plugin template uses:

```cpp
UToolMenu* Toolbar = UToolMenus::Get()->ExtendMenu("LevelEditor.LevelEditorToolBar.PlayToolBar");
FToolMenuSection& Section = Toolbar->FindOrAddSection("PluginTools");
Section.AddEntry(FToolMenuEntry::InitToolBarButton(
	"MyToolButton",
	FUIAction(FExecuteAction::CreateRaw(this, &FMyToolEditorModule::OpenMyTool)),
	LOCTEXT("MyToolButtonLabel", "My Tool"),
	LOCTEXT("MyToolButtonTooltip", "Opens the My Tool panel."),
	FSlateIcon(FAppStyle::GetAppStyleSetName(), "Icons.Settings")));
```

Other common menu names:

- `LevelEditor.MainMenu.Window`
- `ContentBrowser.AssetContextMenu`: the right-click menu on assets. Read the selection from `UContentBrowserAssetContextMenuContext` in the `FToolMenuContext`.
- `ContentBrowser.FolderContextMenu`

To find the exact name of any other menu, inspect it with the Unreal MCP's Slate inspection tools or the Widget Reflector. Don't guess. An icon name must exist in the style set. When unsure, use `FSlateIcon()` (no icon) or register your own `FSlateStyleSet`.

## Dockable tab with a Slate panel

Dependencies: `Slate`, `SlateCore`, plus `ToolMenus` for the menu entry that opens it.

```cpp
// Module .cpp
static const FName MyToolTabName("MyTool");

void FMyToolEditorModule::RegisterTab()   // call from StartupModule
{
	FGlobalTabmanager::Get()->RegisterNomadTabSpawner(
			MyToolTabName, FOnSpawnTab::CreateRaw(this, &FMyToolEditorModule::SpawnTab))
		.SetDisplayName(LOCTEXT("MyToolTabTitle", "My Tool"))
		.SetMenuType(ETabSpawnerMenuType::Hidden);
}

void FMyToolEditorModule::UnregisterTab() // call from ShutdownModule
{
	FGlobalTabmanager::Get()->UnregisterNomadTabSpawner(MyToolTabName);
}

TSharedRef<SDockTab> FMyToolEditorModule::SpawnTab(const FSpawnTabArgs& Args)
{
	return SNew(SDockTab).TabRole(ETabRole::NomadTab)[SNew(SMyToolPanel)];
}

void FMyToolEditorModule::OpenMyTool()
{
	FGlobalTabmanager::Get()->TryInvokeTab(MyToolTabName);
}
```

```cpp
// SMyToolPanel.h
class SMyToolPanel final : public SCompoundWidget
{
public:
	SLATE_BEGIN_ARGS(SMyToolPanel) {}
	SLATE_END_ARGS()

	void Construct(const FArguments& InArgs);

private:
	FReply OnRunClicked();
};
```

Slate rules:

- Lay out with `SVerticalBox`/`SHorizontalBox` slots and `.AutoHeight()`/`.FillHeight()`. Keep `Construct` under 50 lines by building sections in helper functions.
- Bind with `SNew(...).Text(this, &SMyToolPanel::GetStatusText)` or `.OnClicked(this, &SMyToolPanel::OnRunClicked)`. Inside a widget, `this` binding is safe.
- Keep logic out of widgets: the widget calls a plain class or subsystem, and that is what the tests test.
- Use `FAppStyle` for brushes and fonts, never `FEditorStyle`.

## Details panel customization

Dependencies: `PropertyEditor`, `Slate`, `SlateCore`.

### Mixed numeric values

In UE 5.9.0 tests, Escape after typing over **Multiple Values** committed the integer to both actors in stock and standalone Details. A finished-edit callback also fired in a control with no write. Check the target build.

- Test Enter and Escape separately with different starting values. Keep an unselected object unchanged. Check actual writes and history. Verify transaction ownership before undoing an unexpected edit.
- After undo and redo, compare each object with the aggregate handle and rendered field. Even the text getter can disagree with the screen. If the objects are correct but the field is stale, refresh after the operation and reacquire the handle. Never write the display back.
- If the view targets the wrong objects, stop writes and recheck the selection. See **Inspector targets** in the Details customization workflow.

### Custom rows

```cpp
class FMyAssetDetails final : public IDetailCustomization
{
public:
	static TSharedRef<IDetailCustomization> MakeInstance() { return MakeShared<FMyAssetDetails>(); }
	virtual void CustomizeDetails(IDetailLayoutBuilder& DetailBuilder) override;
};

void FMyAssetDetails::CustomizeDetails(IDetailLayoutBuilder& DetailBuilder)
{
	TArray<TWeakObjectPtr<UObject>> Objects;
	DetailBuilder.GetObjectsBeingCustomized(Objects);

	IDetailCategoryBuilder& Category = DetailBuilder.EditCategory("My Tool");
	Category.AddCustomRow(LOCTEXT("RebuildRowFilter", "Rebuild"))
		.WholeRowContent()
		[
			SNew(SButton)
			.Text(LOCTEXT("RebuildButton", "Rebuild"))
			.OnClicked_Lambda([Objects]() { /* use weak pointers, check IsValid */ return FReply::Handled(); })
		];
}
```

Register and unregister:

```cpp
// StartupModule
CustomizedClassName = UMyAsset::StaticClass()->GetFName();   // stored member
FPropertyEditorModule& PropertyModule = FModuleManager::LoadModuleChecked<FPropertyEditorModule>("PropertyEditor");
PropertyModule.RegisterCustomClassLayout(
	CustomizedClassName, FOnGetDetailCustomizationInstance::CreateStatic(&FMyAssetDetails::MakeInstance));
PropertyModule.NotifyCustomizationModuleChanged();

// ShutdownModule
if (FModuleManager::Get().IsModuleLoaded("PropertyEditor"))
{
	FModuleManager::GetModuleChecked<FPropertyEditorModule>("PropertyEditor").UnregisterCustomClassLayout(CustomizedClassName);
}
```

For a struct, implement `IPropertyTypeCustomization` (`CustomizeHeader` + `CustomizeChildren`) and register it with `RegisterCustomPropertyTypeLayout(FMyStruct::StaticStruct()->GetFName(), FOnGetPropertyTypeCustomizationInstance::CreateStatic(...))`. Capture `TWeakObjectPtr`s in lambdas, never raw `UObject*`.

## Settings page

Dependency: `DeveloperSettings`.

```cpp
UCLASS(config = EditorPerProjectUserSettings, meta = (DisplayName = "My Tool"))
class UMyToolSettings final : public UDeveloperSettings
{
	GENERATED_BODY()

public:
	virtual FName GetCategoryName() const override { return TEXT("Plugins"); }

	UPROPERTY(config, EditAnywhere, Category = "General")
	bool bShowSummaryWhenDone = true;
};
```

Read settings with `GetDefault<UMyToolSettings>()`. In UE 5.9, `GetContainerName()` selects the viewer and `GetCategoryName()` selects a group within it. Check overrides and `SupportsAutoRegistration()`. The example above belongs in Editor Preferences. Choose the config class separately from its display label.

| Owner | Class specifiers | Default viewer with this category | File to check |
| --- | --- | --- | --- |
| Personal editor preference for this project | `config = EditorPerProjectUserSettings` | Editor Preferences > Plugins | Resolve `GEditorPerProjectIni` for the active profile. Keep the generated file local. |
| Shared editor policy | `config = Editor, defaultconfig` | Project Settings > Plugins | `Config/DefaultEditor.ini` |
| Shared game setting | `config = Game, defaultconfig` | Project Settings > Plugins | `Config/DefaultGame.ini` and the intended runtime target |

Use separate classes when ownership differs. An editor-only config is unsuitable for a packaged game. Keep viewer dependencies in the Editor module.

### Check registration, saving and reset

1. For a headless UE 5.9 registration check, load `Settings` before `SettingsEditor` and call `ISettingsEditorModule::UpdateSettings(true)` on the editor game thread to register pending sections. Check the expected container, category, section and settings object. Verify the opposite container has no duplicate. Report rendered UI separately.
2. Use transient copies for logic tests. For persistence, use a disposable project and two separate user directories. Confirm resolved config paths before writing. Set distinct personal values and a shared value. Compare file hashes and reload each profile in a fresh process. A successful `ISettingsSection::Save()` alone cannot prove that a file changed.
3. Check `CanResetDefaults()` before a section reset. For personal settings, a project baseline in `Config/DefaultEditorPerProjectUserSettings.ini` can supersede a C++ initializer. Verify the effective value after reopening. Preserve the other profile, shared policy and unrelated sections. Review changes to shared defaults separately. Never delete the entire user INI to reset one section.

## Editor subsystem (shared state and services)

Dependency: `EditorSubsystem`. Prefer a subsystem to a static singleton, because the engine creates it, keeps it alive for exactly as long as the editor, and the GC tracks it.

```cpp
UCLASS()
class UMyToolSubsystem final : public UEditorSubsystem
{
	GENERATED_BODY()

public:
	virtual void Initialize(FSubsystemCollectionBase& Collection) override;
	virtual void Deinitialize() override;
};
// Elsewhere: if (UMyToolSubsystem* Tool = GEditor->GetEditorSubsystem<UMyToolSubsystem>()) { ... }
```

## Custom asset type

The asset class (`UMyAsset : public UObject`) lives in a Runtime module if the game uses it. Its editor pieces live in the Editor module.

The asset definition needs the `AssetDefinition` dependency. It is discovered automatically, so no registration call is needed:

```cpp
UCLASS()
class UAssetDefinition_MyAsset final : public UAssetDefinitionDefault
{
	GENERATED_BODY()

public:
	virtual FText GetAssetDisplayName() const override;
	virtual FLinearColor GetAssetColor() const override;
	virtual TSoftClassPtr<UObject> GetAssetClass() const override;
	virtual TConstArrayView<FAssetCategoryPath> GetAssetCategories() const override;
};
```

The factory makes the asset appear in the Content Browser's "Add" menu. It needs `UnrealEd`:

```cpp
UMyAssetFactory::UMyAssetFactory()
{
	SupportedClass = UMyAsset::StaticClass();
	bCreateNew = true;
	bEditAfterNew = true;
}

UObject* UMyAssetFactory::FactoryCreateNew(
	UClass* InClass, UObject* InParent, FName InName, EObjectFlags Flags, UObject* Context, FFeedbackContext* Warn)
{
	return NewObject<UMyAsset>(InParent, InClass, InName, Flags);
}
```

## Commandlet (headless batch job)

```cpp
UCLASS()
class UMyToolCommandlet final : public UCommandlet
{
	GENERATED_BODY()

public:
	virtual int32 Main(const FString& Params) override;   // 0 = success
};
```

Run it with `UnrealEditor-Cmd.exe Game.uproject -run=MyTool -unattended -nopause`. The name after `-run=` is the class name without `U` and `Commandlet`.

## Undo, dirty state, progress and messages

```cpp
const FScopedTransaction Transaction(LOCTEXT("RenameAssetsTransaction", "Rename Assets"));
for (UObject* Object : Objects)
{
	Object->Modify();          // records undo state and marks the package dirty
	// ...change Object...
}
```

```cpp
FScopedSlowTask SlowTask(Items.Num(), LOCTEXT("ProcessingAssets", "Processing assets..."));
SlowTask.MakeDialog(/*bShowCancelButton=*/true);
for (const FAssetData& Item : Items)
{
	if (SlowTask.ShouldCancel())
	{
		break;
	}
	SlowTask.EnterProgressFrame(1.0f);
	// ...work...
}
```

```cpp
FNotificationInfo Info(FText::Format(LOCTEXT("MyToolDone", "My Tool finished: {0} assets updated"), FText::AsNumber(UpdatedCount)));
Info.ExpireDuration = 4.0f;
FSlateNotificationManager::Get().AddNotification(Info);
```

For assets, query the Asset Registry (`IAssetRegistry::Get()`, or `FAssetRegistryModule`) with an `FARFilter`, and load only the assets you change. Loading every asset to inspect it is slow and uses a lot of memory.

## Plugin agent skills

**Fixed instructions.** In an enabled plugin, ship `Skills/<name>/SKILL.md` with YAML frontmatter (`name` and `description` on separate single lines) followed by the procedure. For example, `MyPlugin/Skills/ops/audit/SKILL.md` maps to `/Skills/MyPlugin/ops/audit`. The relative folders determine the suffix regardless of the frontmatter name. No new module, toolset, search root or permission change is needed. Keep `/Skills/Project/` (including project ECU installs), `/Skills/Engine/`, `/Skills/PCG/` and `/Skills/Platforms/Wasm/` distinct even when suffixes match.

UE 5.9 `BuildPlugin` omits `Skills/` by default. Check the packaged plugin for `SKILL.md` and linked files. If missing, propose a narrow include in `Config/FilterPlugin.ini` under `[FilterPlugin]` such as `/Skills/ops/audit/...`. Preserve existing rules and review everything the include would ship. For an approved packaging check, build a disposable copy because UAT can create the filter file in the input plugin.

**Dynamic instructions.** Only when the prompt needs code, use an Editor module with a `ToolsetRegistry` dependency in the module rules and plugin descriptor. Include `ToolsetRegistry/AgentSkill.h`. Give a concrete `UAgentSkill` subclass nonempty `Description` and `Instructions` on its class default object. The Asset Registry supplies derived class paths such as `/Script/MyPluginEditor.AuditSkill` for `UAuditSkill`. Keep `GeneratePrompt_Implementation` free of side effects. Retrieval can run it on the default object. The editor already registers `UAgentSkillToolset`. Leave that registration alone.

**Visibility.** `UAgentSkillToolset::SetSkillPathPermissionList()` exposes a shared filter. It does not register skills. An allow list can hide unrelated entries and a deny takes precedence. Never clear restrictions to diagnose visibility. Only for explicitly authorized policy work, change the filter on the game thread with a unique owner and the narrowest path. Include `Misc/NamePermissionList.h` for `FPathPermissionList`. In `ShutdownModule` call `UnregisterOwner(Owner)` for that owner alone and verify another owner's deny survives.

**Evidence.** For offline review, use supplied records only. A missing key alone cannot identify the cause. Only in an approved live check with exposed tools, compare `ListSkills` keys and request just the intended key with `GetSkills`. Listing can load classes. Match the returned key and Markdown `Skill file:` header to the intended source before trusting relative links. This confirms retrieval only. To verify selection, require a client trace identifying the selected skill key for that request. Without that trace, report selection as unverified and name the missing evidence. A later check cannot establish past use. Report file presence, listing and execution separately. Never run linked scripts as a check.

`CreateSkill` and `UpdateSkill` are editor Blueprint asset writes requiring explicit approval. Neither publishes Markdown or C++. `UpdateSkill` rejects native and transient classes. A dirty package does not prove a save. Stop on an uncertain result.

## MCP toolset (exposing your tool to agents)

A toolset lets agents call your tool through the Unreal MCP, in the Unreal Assistant panel or from a terminal. The Toolset Registry and Unreal MCP plugins are **experimental**. The names below are from the UE 5.9 headers (`Engine/Plugins/Experimental/ToolsetRegistry/Source/ToolsetRegistry/Public/ToolsetRegistry/`). Check them again after an engine update.

- **Where it goes:** a separate Editor module, or a separate small plugin, that depends on your tool's module. Then your main plugin still loads where the experimental plugins are off.
- **Dependencies:**
  - `Build.cs`: `ToolsetRegistry`. It brings `ToolsetCore`, where the toolset interface lives, as a public dependency.
  - `.uplugin` `Plugins`: `ToolsetRegistry`.
- **The class:** derives from `UToolsetDefinition` (`#include "ToolsetRegistry/ToolsetDefinition.h"`), marked `UCLASS(BlueprintType, Hidden)`. These specifiers are what the registry needs; they're the allowed exception to ECU's no-new-Blueprint-exposure rule.
- **Each tool is a `static` `UFUNCTION`** with `meta = (AICallable)` and an accurate `AIAccessMode`:
  - `"Read"` for tools that only look;
  - `"Write"` for tools that change assets or files;
  - `"Execute"` for anything else.

  Unreal MCP turns the access mode into the hint clients use to decide whether to ask for confirmation. Mark helper functions that aren't tools with `meta = (AIIgnore)`.
- **The doc comment is the tool's description.** Comments on the function and on each parameter go into the schema the agent reads, so say what the tool does, what each parameter means, and what it returns. A plain `USTRUCT` return type becomes a JSON schema.
- **Naming:** the toolset's name is `<Plugin>.<Class without U>`, for example `MyToolToolsets.AuditToolset`.

```cpp
UCLASS(BlueprintType, Hidden)
class UAuditToolset final : public UToolsetDefinition
{
	GENERATED_BODY()

public:
	/**
	 * Lists textures under a folder that are larger than a size limit.
	 * @param Folder       Content folder to scan, for example /Game/Props.
	 * @param MaxSize      Largest allowed width or height, in pixels.
	 * @return             One line per oversized texture: path and size.
	 */
	UFUNCTION(meta = (AICallable, AIAccessMode = "Read"), Category = "Audit")
	static FString FindOversizedTextures(const FString& Folder, int32 MaxSize);
};
```

- **Registration** (`#include "ToolsetRegistry/UToolsetRegistry.h"`):
  - In `StartupModule`, call `UToolsetRegistry::RegisterToolsetClass(UAuditToolset::StaticClass())`, only when `UToolsetRegistry::IsAvailable()` is true.
  - Toolsets aren't discovered on their own: without this call, the tools never appear.
  - `IsAvailable()` is false very early in startup and late in shutdown. Use the `PostEngineInit` loading phase, or register from `FCoreDelegates::OnPostEngineInit`.
  - In `ShutdownModule`, call `UToolsetRegistry::UnregisterToolsetClass(UAuditToolset::StaticClass())`, again only when `IsAvailable()` is true.
- **Keep tools small and safe:**
  - Tools run on the game thread, one at a time. Each one should finish in seconds.
  - Write tools wrap changes in `FScopedTransaction` and call `Modify()`.
  - Tools validate their inputs, such as paths inside `/Game`, sizes and names, and never run shell commands built from parameters.
  - Report failures with `UE::ToolsetRegistry::RaiseScriptError(TEXT("..."))` (`#include "ToolsetRegistry/RaiseScriptError.h"`), and say what went wrong and what to do next. The registry turns it into a tool error the agent sees.
  - A tool without `AIAccessMode` counts as `Execute`, the most powerful mode, so always set it.
- **Test it:**
  - Automation tests call the static functions directly.
  - After a rebuild, run `ModelContextProtocol.RefreshTools` in the editor console, reconnect the agent, and find the toolset with `list_toolsets`.
  - `Log LogModelContextProtocol Verbose` and `LogToolsetRegistry` show registration problems.
  - A new `UFUNCTION` tool needs a full build and an editor restart, because Live Coding doesn't pick it up.
