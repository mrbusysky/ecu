---
name: unreal-standards
description: "Unreal Engine 5.9 C++ standards - Epic's full coding standard (naming, comments, const, lambdas, enums, namespaces, includes, API design, formatting) plus engine practices (UObject lifetime, threads, performance, asset loading, profiling), modularity (one job per class, feature folders, one-way dependencies, no module cycles), multiplayer and replication, online services (Steam, EOS, consoles), modules, Build.cs, .uplugin, Slate, tests, security, size limits, backend services, editor-only Python tooling and engine upgrades. Use whenever writing, changing or reviewing Unreal C++, Build.cs, .uplugin or Slate code."
---

# Unreal standards

These rules apply to every Unreal change. They follow Epic's C++ Coding Standard (C++20) section by section, plus the engine practices and limits below; ECU's own additions are marked "(ECU)" in the reference files. Where generic C++ advice differs, the Unreal rule wins, because it reflects how the engine works.

## The rules that matter most

1. **Editor code stays out of runtime code.** A `Runtime` module never depends on an `Editor` module, and editor-only code in a runtime module sits inside `#if WITH_EDITOR` (`WITH_EDITORONLY_DATA` for data). Breaking this makes the game fail to package.
2. **UObjects are owned by the garbage collector.** Every `UObject*` member is a `UPROPERTY()` `TObjectPtr<>`, or a `TWeakObjectPtr<>` when it doesn't own the object. Create them with `NewObject<>`, never `new`. Plain C++ objects use `TUniquePtr`/`TSharedPtr`/`MakeShared`.
3. **What `StartupModule` registers, `ShutdownModule` unregisters**: menus, tabs, details customizations, delegates, console commands. Guard each one with `FModuleManager::Get().IsModuleLoaded(...)` where the other module may already be gone.
4. **Editor changes are undoable.** Wrap user-visible changes in `FScopedTransaction` and call `Modify()` on each object before changing it.
5. **Never block the editor.** Show progress for long work (`FScopedSlowTask`). Never wait on the game thread for a network or file call that might hang.
6. **No crashes for recoverable problems.** In editor tools, use `ensure()` plus a graceful return, not `check()`. Never put side effects inside `check()`, because it is compiled out of shipping builds.
7. **Text the user sees is `FText`** with `LOCTEXT`, and `#define LOCTEXT_NAMESPACE` / `#undef` around it. `FName` is for identifiers, `FString` for everything else, and `TEXT("")` for literals.
8. **Every module dependency is declared** in its own `Build.cs`. Never rely on another module pulling it in.
9. **Naming**: `U` for UObjects, `A` for Actors, `S` for Slate widgets, `F` for structs and plain classes, `E` for enums, `I` for interfaces, `T` for templates, `b` for bools. PascalCase everywhere.
10. **Small and focused**: functions of 50 code lines or fewer, files under 800 (aim for 200–400), nesting of 4 or fewer, about 4–5 parameters at most, one main type per header. Blank and comment-only lines don't count. A hook warns when Codex goes over.
11. **Tests first**: write an automation test for each new behavior before the code, under `Private/Tests/`, inside `#if WITH_DEV_AUTOMATION_TESTS`.
12. **C++ gameplay and shipped modules.** No new Blueprint exposure or Blueprint assets. Keep logic in plain C++ and engine adapters thin. Python is limited to editor automation. See `ue6-readiness.md`.
13. **Use current APIs**: `FAppStyle` (not the deprecated `FEditorStyle`) and `UAssetDefinitionDefault` (not the deprecated `FAssetTypeActions_Base`). Prefer `UToolMenus` over `FExtender`, `TObjectPtr` over raw pointer members, and `std::atomic` over `TAtomic`.
14. **Epic's style details**:
    - public section first;
    - JavaDoc comments at public declarations;
    - `const` everywhere it fits, but never on a return by value;
    - explicit lambda captures, with no raw `this` or `UObject*` in deferred lambdas;
    - `enum class`, with `None = 0` and `ENUM_CLASS_FLAGS` for flags;
    - always-braced blocks, and every `switch` has a `default`;
    - no global `using`;
    - your own namespace, not `UE::`;
    - enums instead of bool parameters, and parameter structs for long lists.
15. **Threads and assets**: UObjects and Slate only on the game thread; background work on plain data with `UE::Tasks`; soft references and async loading for assets that aren't always needed; no `FindObject`/`LoadObject` in loops.
16. **Modular**:
    - one job per class, and one main type per file;
    - folders by feature, not by kind of file, and no `Utils`/`Helpers` grab-bags;
    - dependencies point one way: adapters → logic → core types;
    - no cycles between modules or plugins;
    - a new module or plugin only for a real reason (load rules, reuse, heavy dependencies, build time).

    See `modularity.md`. Check module dependencies with `node "<ecu>/scripts/module-graph.mjs"`.
17. **Inside the editor, never close it.** When the session runs in the Unreal Assistant panel (`inEditor: true` from `ue-env`, or the session-start message says so), closing or restarting the editor ends the session. Compile body changes with Live Coding through the MCP, and hand full builds to the user, as the `ecu:build` skill says.
18. **Windows, macOS and Linux**:
    - check `platform` from `ue-env` before giving commands, and say which shell a command is for (PowerShell, Command Prompt, or bash/zsh);
    - match letter case exactly in includes and file names (Linux is case-sensitive);
    - Linux has no Live Coding, and macOS may not have it, so use full builds there;
    - keep platform code in platform folders. See `platforms.md`.
19. **Assets and git**:
    - tools that create assets follow Epic's naming pattern and prefixes (`asset-naming.md`);
    - commit only when the user asks, with conventional messages, and never commit generated folders or secrets (`git-workflow.md`).
20. **Multiplayer and online services**:
    - the server has the final say: server RPCs are requests, and the server checks every value a client sends;
    - replicated properties change only through setters that check authority, and are push-based;
    - each piece of state has one owner: Unreal replication, an online service or a backend;
    - use the project's existing online framework behind the game's own subsystem. Default to Online Subsystem for a new project. Confirm new services with the user before adding them.
    - trusted-server credentials never go in the client, in config or in git. See `networking.md` and `online-services.md`.
21. **Backend services (ECU).** Define one writer per durable value. Keep provider dependencies in an adapter with an offline fake. Reconcile uncertain writes before retrying. See `backend-services.md`.
22. **Editor Python (ECU).** Prefer a focused existing tool. Preview changes, get approval for the exact scope and verify results. Keep Python out of packaged runtime dependencies. See `python.md`.

## Reference files

Read the one that fits the task before writing code:

- `<ecu>/.codex-build/skills/unreal-standards/references/coding-standard.md`: Epic's full C++ coding standard, section by section (class organization, naming, inclusive words, portable types, standard library, comments, const, modern C++, formatting, namespaces, includes, encapsulation, API design, general style, platform and third-party code), plus Unreal object rules, size limits and changed APIs.
- `<ecu>/.codex-build/skills/unreal-standards/references/engine-practices.md`: threads, performance, asset references and loading, profiling, console variables, deprecating your own APIs, and save-data versions.
- `<ecu>/.codex-build/skills/unreal-standards/references/modularity.md`: one job per class, feature folders, layers, when to add a module or plugin, game code layout, and the module check.
- `<ecu>/.codex-build/skills/unreal-standards/references/plugin-structure.md`: `.uplugin`, module types, loading phases, `Build.cs` dependencies.
- `<ecu>/.codex-build/skills/unreal-standards/references/networking.md`: multiplayer, authority and net modes, replicated properties, push model, RPCs and checking client requests, Iris, and testing with several players.
- `<ecu>/.codex-build/skills/unreal-standards/references/online-services.md`: Steam, Epic Online Services, Xbox, PlayStation, Nintendo and mobile services through the Online Subsystem, what ships with 5.9, configuration, secrets and testing.
- `<ecu>/.codex-build/skills/unreal-standards/references/backend-services.md` covers durable state, provider choices, service interfaces and offline tests.
- `<ecu>/.codex-build/skills/unreal-standards/references/python.md` covers editor-only Python, safe batch previews, recovery and optional toolsets.
- `<ecu>/.codex-build/skills/unreal-standards/references/platforms.md`: commands, shells, paths, toolchains and Live Coding on Windows, macOS and Linux, and writing C++ that builds on all three.
- `<ecu>/.codex-build/skills/unreal-standards/references/asset-naming.md`: Epic's asset naming pattern and prefixes, and rules for tools that create or rename assets.
- `<ecu>/.codex-build/skills/unreal-standards/references/git-workflow.md`: when to commit, commit messages, and what never goes in git.
- `<ecu>/.codex-build/skills/unreal-standards/references/editor-extensions.md`: menus, toolbar buttons, tabs, Slate, details panels, settings, subsystems, asset types, commandlets and MCP toolsets, with code.
- `<ecu>/.codex-build/skills/unreal-standards/references/build-and-test.md`: building, Live Coding limits, packaging check, automation tests.
- `<ecu>/.codex-build/skills/unreal-standards/references/security.md`: the MCP server, files, processes, secrets and network access in editor tools.
- `<ecu>/.codex-build/skills/unreal-standards/references/ue6-readiness.md`: version checks and how to isolate engine dependencies before a migration.

For in-editor checks through the Unreal MCP, follow `<ecu>/.codex-build/skills/unreal-mcp/SKILL.md`.

Version note: these rules target UE 5.9 (in preview as of December 2026), and nearly all of them hold from UE 5.2 onwards. When an API looks different in the engine source you have, the source wins. Say so in your report.

---

**Using ECU in Codex:**

- `<ecu>` is the ECU plugin folder. The ECU session-start message gives its path. Without that message, it is three folders above this SKILL.md: the folder that holds `.codex-plugin/`, `scripts/` and `hooks/`.
- ECU's agents (`ue_build_resolver`, `ue_cpp_reviewer`, `ue_planner`, `ue_test_writer`) are Codex custom agents, added to a project by $ecu:install-agents. If one isn't installed, start a subagent with `<ecu>/.codex-build/agents/<agent>.md` as its instructions. If subagents aren't available, follow that file yourself, in a separate pass.
- When you start an ECU agent, put the ECU plugin folder's path in its task.
