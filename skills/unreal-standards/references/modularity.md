# Modularity

Epic's standard covers the physical side of modules: `Public/` and `Private/`, includes and exports (see `coding-standard.md`, section 12). This file covers how to split work into plugins, modules, folders and classes. It is all **(ECU)** guidance, except where it says "engine rule".

## 1. One job per piece

- **A class has one job.** You can say what it does in one sentence without "and".
  - The name says the job: `FMyToolTextureScanner`, not `FMyToolManager`, `FMyToolHelper` or `FMyToolUtils`.
  - When a class starts doing a second job, move that job into its own class.
- **A header holds one main type**, and the file is named after it. Small helper types used only by that type may share the file.
- **A function does one thing at one level of detail**, within the 50-line limit.
- **No grab-bag files.** `Utils.h`, `Helpers.h` and `Common.h` collect unrelated code that everything then includes. Name small helpers by what they do instead: `TexturePaths.h` with `namespace MyTool::TexturePaths`.

## 2. Folders by feature

Group files by feature, not by kind of file:

```text
Private/
├── TextureAudit/          (scanner, report, the feature's logic)
├── Menus/                 (menu and toolbar adapters)
├── Settings/
└── Tests/
    └── TextureAudit/
```

- Don't group by kind (`Private/Widgets/`, `Private/Structs/`, `Private/Helpers/`). A change to one feature then touches every folder.
- `Public/` holds only what other modules use, in the same feature folders.
- Removing a feature should mean deleting its folders, its tests and its registration, and little else.

## 3. Layers: dependencies point one way

```text
Adapters        Actors, Components, widgets, menus, details panels, commandlets
   ↓
Feature logic   plain C++: F classes, namespaces, subsystems
   ↓
Core types      data structs, interfaces, settings
```

- **Dependencies only point down.**
  - Core types never include feature or adapter code.
  - Logic never includes Slate, `GameFramework/*`, `Components/*` or editor UI headers (see `ue6-readiness.md`).
- **To call upward**, declare a delegate or an interface in the lower layer and implement it in the higher one.
- **Features don't reach into each other.** One feature uses another only through that feature's public header or an interface, never its private classes.
- **No cycles** between modules or plugins. A cycle means neither side can be built, loaded, tested or reused alone. ECU's module check reports them.

## 4. Modules

Add a module when one of these is true:

- **Different load rules.** Editor code and game code are separate modules (engine rule: a Runtime module can never depend on an Editor module).
- **Reuse.** Another module or plugin needs this feature without the rest. Give it its own module with a small `Public/` API.
- **Heavy dependencies.** Only one feature needs `HTTP`, `Json` or a third-party library. A separate module keeps the others from linking it.
- **Build time.** The module is so big that small changes rebuild a lot.

Don't split only to have more modules. Each module costs a `Build.cs`, a module class, a load order and exported symbols. Start a plugin with one module, and add one when a reason above appears.

A typical plugin:

| Module | Type | Holds | Depends on |
| --- | --- | --- | --- |
| `MyToolCore` | Runtime | Data types, asset classes, interfaces, and logic the game needs | Engine runtime modules only |
| `MyToolEditor` | Editor | Menus, tabs, details panels, asset definitions, editor-only logic | `MyToolCore`, editor modules |

Pure editor tools need only the Editor module.

**Keep each module's API small:**

- Put only what other modules call in `Public/`.
- Export (`MYTOOLCORE_API`) only those classes and functions.
- For a `UCLASS` other modules only reference or cast to, `UCLASS(MinimalAPI)` exports just its type information.
- Dependencies used only inside `.cpp` files go in `PrivateDependencyModuleNames`.

## 5. Plugins

- **One plugin is one thing you could enable, disable or ship on its own**: a tool, or a system.
- **Shared code** used by two plugins goes in a third, lower plugin that both depend on. Two plugins never depend on each other.
- **Plugins never depend on the game project's modules.** The game may depend on plugins.
- **Engine rule:** every plugin whose modules you use is listed in your `.uplugin` `Plugins` array, and enabled.

## 6. Game code

```text
Source/
├── MyGame/            (Runtime: the primary game module, kept thin)
├── MyGameCore/        (Runtime: shared types and logic, if the game is big enough to need it)
└── MyGameEditor/      (Editor: editor tools for this game)
```

- The primary game module (`IMPLEMENT_PRIMARY_GAME_MODULE`) holds startup and glue, not features.
- Features that could stand alone, or be reused in another project, become plugins under `Plugins/`, where they can be built and tested on their own.
- An editor module for the game is listed in the `.uproject` with `"Type": "Editor"`, and added only in `MyGameEditor.Target.cs` (`ExtraModuleNames.Add("MyGameEditor")`).

## 7. Plan the layout first

Before writing code for anything bigger than a few files, the plan lists:

- each module, with its type, its one-line job and what it depends on;
- each class, with its job, its layer (adapter, logic or core) and its feature folder.

Check that every dependency points down, and that no feature reaches into another.

## 8. Checks

For a public API used across projects, run the graph from **each host project directory**. A scan rooted inside a plugin excludes the host and sibling plugins. Derive the expected consumers from the intended calls before examining the graph.

```sh
node "${ECU_ROOT}/scripts/module-graph.mjs" --path "<projectDir>" --strict --affected InventoryRuntime --require-direct MyGame,InventoryEditor
```

Replace the sample names with actual module names. The optional `--require-direct` list checks for explicit public or private dependency declarations. Include-only and transitive paths cannot satisfy it. A missing declaration or a consumer outside the scan appears in `direct.missing` and sets exit code 2. Other consumers are allowed. Invalid arguments or an unknown provider return 1.

Inspect `direct.editorOnly` for links found solely behind recognized editor guards. Those declarations count as present. Dynamic rules and other conditions require build evidence. Build the relevant targets, call an exported non-inline function from the consumer and verify the selected descriptor and loaded module paths in each host. Record binary hashes per build. Identical version labels alone cannot identify a loaded copy.

- **Module check:** `node "${ECU_ROOT}/scripts/module-graph.mjs" --path <project or plugin folder>`. It reads the `.uproject`, every `.uplugin` and every `Build.cs`, and reports:

  | Problem | Reported as |
  | --- | --- |
  | A Runtime module depends on an Editor module, outside a `Target.bBuildEditor` check | CRITICAL |
  | A cycle between modules, or between plugins | HIGH |
  | A module uses another plugin that its `.uplugin` doesn't list | HIGH |
  | A plugin module depends on a game module | HIGH |
  | A module listed without a `Build.cs`, or an unreadable descriptor | HIGH |
  | A `Build.cs` whose module isn't listed in any descriptor | MEDIUM |

  The reviewer's checklist uses the same severities. The check only sees the project's own modules, plus a short list of well-known engine editor modules. Engine plugins aren't checked for the `Plugins` list.
- **When Claude finishes:** if it changed a `Build.cs`, `.uplugin` or `.uproject` this session, a hook runs the same check and reports only the problems the session added.
- **In review:** the reviewer checks what a script can't: one job per class, feature folders, layers inside a module, and grab-bag files.
