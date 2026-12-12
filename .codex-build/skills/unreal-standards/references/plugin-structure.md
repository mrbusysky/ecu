# Plugin and module structure

## Layout

```text
Plugins/MyTool/
├── MyTool.uplugin
├── Resources/Icon128.png         (optional plugin icon)
├── Content/                      (only if CanContainContent is true)
├── Config/                       (optional default settings)
└── Source/
    ├── MyToolEditor/             (Editor module)
    │   ├── MyToolEditor.Build.cs
    │   ├── Public/               (headers other modules may include)
    │   └── Private/              (everything else, plus Tests/)
    └── MyToolCore/               (Runtime module, only if the game needs it)
```

`scripts/scaffold-plugin.mjs` creates this with one module, and `scripts/add-module.mjs` adds more. Never create `Binaries/` or `Intermediate/` by hand, because the build makes them.

## The .uplugin descriptor

```json
{
	"FileVersion": 3,
	"Version": 1,
	"VersionName": "0.1.0",
	"FriendlyName": "My Tool",
	"Category": "Editor",
	"CreatedBy": "Your Name",
	"CanContainContent": false,
	"IsBetaVersion": true,
	"Modules": [
		{ "Name": "MyToolEditor", "Type": "Editor", "LoadingPhase": "Default" }
	],
	"Plugins": [
		{ "Name": "EditorScriptingUtilities", "Enabled": true }
	]
}
```

- `Version` is an integer that goes up with each release. `VersionName` is what people read.
- `Plugins` lists every other plugin whose modules you depend on, such as `EditorScriptingUtilities` or `ModelContextProtocol`. A module dependency on a plugin that isn't listed and enabled fails at load time.
- Leave out `EngineVersion` for your own plugins, because it causes a warning on every other engine version. Set it only when publishing to Fab.
- Use tabs, as Unreal writes them.

## Module types

| Type | Loaded in | Use for |
| --- | --- | --- |
| `Editor` | The editor only | Almost all editor tooling: menus, tabs, details customizations, asset editors |
| `EditorNoCommandlet` | The editor, but not commandlets | UI that must not load in `-run=` commandlets |
| `Runtime` | Everywhere, including the packaged game | Data types and logic the game needs at runtime |
| `DeveloperTool` | Non-shipping builds | Debug tools that may run in development games |

The rules:

- Keep editor Python outside shipped modules. ECU does not generate Blueprint graph nodes. Check the actual module type before adding dependencies.
- **A Runtime module must never depend on an Editor or UncookedOnly module.** The game will fail to package. Split shared types into a Runtime module that the Editor module depends on.
- Prefer one Editor module for a pure editor tool. Add a Runtime module only when the game itself must load types, such as a custom asset class used at runtime. `modularity.md` says when other splits are worth it.
- The asset class goes in the Runtime module. Its asset definition, factory and editor UI go in the Editor module.

## Loading phases

- `Default`: the right choice for nearly everything. Register `UToolMenus` from `RegisterStartupCallback`, which waits until menus are ready.
- `PostEngineInit`: when startup code needs `GEditor`, editor subsystems or loaded assets right away.
- `PreDefault`/earlier: only for modules that other modules' startup depends on. This is rare in tooling.

## Build.cs

```csharp
public class MyToolEditor : ModuleRules
{
	public MyToolEditor(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
		PublicDependencyModuleNames.AddRange(new string[] { "Core" });
		PrivateDependencyModuleNames.AddRange(new string[]
		{
			"CoreUObject", "Engine", "Slate", "SlateCore", "UnrealEd", "ToolMenus"
		});
	}
}
```

- **Public** dependencies are modules whose types appear in your `Public/` headers. Everything else is **Private**.
- Declare every module you include from. When a link error says `unresolved external symbol`, it nearly always means a missing dependency here or a missing `_API` export.

Common editor dependencies:

| Module | Needed for |
| --- | --- |
| `UnrealEd` | `GEditor`, `FScopedTransaction`, editor utilities |
| `ToolMenus` | `UToolMenus` menus and toolbars |
| `Slate`, `SlateCore` | Widgets, `FAppStyle` |
| `InputCore` | Keys and `FUICommandInfo` shortcuts |
| `EditorFramework` | Editor modes, toolkits |
| `PropertyEditor` | Details panel customizations |
| `AssetDefinition` | `UAssetDefinitionDefault` |
| `AssetTools`, `AssetRegistry` | Creating, finding and renaming assets |
| `ContentBrowser` | Content Browser menus and selection |
| `LevelEditor` | Level editor tabs and viewport |
| `EditorSubsystem` | `UEditorSubsystem` |
| `DeveloperSettings` | `UDeveloperSettings` (Project Settings pages) |
| `Projects` | `IPluginManager` (finding your plugin's folder and resources) |
| `Json`, `JsonUtilities` | Reading and writing JSON |
| `HTTP` | Web requests |

## Module class

The module class lives in `Private/<Module>Module.h/.cpp` and ends with `IMPLEMENT_MODULE(F<Module>Module, <Module>)`. The module name in that macro must match the folder, the `Build.cs` class and the `.uplugin` entry exactly.

`StartupModule` registers, and `ShutdownModule` unregisters the same things in reverse order. Store any names you need for unregistering (class FNames, tab IDs) as members at startup, rather than calling `StaticClass()` during shutdown.
