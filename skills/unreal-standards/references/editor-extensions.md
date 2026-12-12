# Editor extensions: patterns with code

Each pattern lists its `Build.cs` dependencies. The snippets assume `#define LOCTEXT_NAMESPACE "MyTool"` at the top of the .cpp and `#undef LOCTEXT_NAMESPACE` at the end. Replace `MyTool` with the plugin's name.

ECU is C++ only: no Blueprints, Editor Utility Widgets or Python scripts as part of a feature (Blueprints don't exist in UE6). If a one-off change needs no lasting tool, a few Unreal MCP calls may be enough. Say so, and ask before building a plugin for it.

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

## Settings page (Project Settings > Plugins)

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

Read settings with `GetDefault<UMyToolSettings>()`. Pick the config to match who the setting belongs to:

- `config = EditorPerProjectUserSettings`: per person, stored under `Saved/`, not committed.
- `config = Editor, defaultconfig`: shared, stored in `Config/DefaultEditor.ini`, committed.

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

## Exposing your tool to agents

To let agents call your tool through the Unreal MCP, write an MCP toolset: a class registered with the Toolset Registry whose static functions are marked as agent-callable. Follow Epic's Unreal MCP documentation ("Authoring MCP Tools"). A new C++ `UFUNCTION` tool needs a full build and an editor restart, because Live Coding doesn't pick it up.
