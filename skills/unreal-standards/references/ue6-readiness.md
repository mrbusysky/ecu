# Preparing for engine migrations

Use `/ecu:upgrade-engine` to compare the exact source and target versions. Verify current release notes, plugin support and installed headers. Keep future engine assumptions separate from confirmed changes. These ECU design preferences reduce coupling and do not guarantee compatibility.

## Rules

1. **C++ gameplay and shipped modules.** Editor-only Python follows `python.md`. Don't make Blueprint assets, Blueprint subclasses or Editor Utility Widgets part of a feature. Don't add new Blueprint specifiers (see coding-standard.md). Keep existing ones that UE5 Blueprints still use.
2. **Logic in plain C++.** Put decisions and calculations in:
   - free functions in a namespace (`namespace MyTool { ... }`),
   - `F` classes and structs, or
   - a subsystem whose methods take inputs and return results.

   They shouldn't depend on Actors, Components, the GameFramework or Slate.
3. **Thin adapters.** Actors, Components, GameMode/Pawn/Controller classes, Slate widgets and details customizations only:
   - gather input,
   - call the logic,
   - apply the result.

   As a guide: an adapter method of more than about 15 lines that *computes* something holds logic that belongs in plain C++.
4. **Separate folders or modules.** Logic doesn't include `GameFramework/*`, `Components/*` or Slate headers. Adapters live apart from it, for example in `Private/Adapters/` or a separate module. Then a later move to UE6 replaces the adapters and keeps the logic.
5. **Data as plain structs.** Keep saved data in `USTRUCT`s (or plain structs) that hold data only. Keep behavior in the logic layer, not in the data types.
6. **Tests target the logic.** Automation tests call the plain C++ layer directly, so they carry over even when the adapters don't.
7. **New gameplay systems are a decision.** Before starting a large gameplay system, document its engine dependencies and ask about migration goals.
8. **Editor tools depend on engine APIs too.** Keep menus, tabs and Details panels thin so changes to the engine have a smaller footprint.

For Mass Entity data and processor boundaries or Smart Object ownership, see `${ECU_ROOT}/skills/unreal-standards/references/mass-entity.md`.

## In review

The reviewer flags these as MEDIUM:

- new Blueprint exposure;
- logic inside an Actor, Component, game framework class or widget that could live in plain C++;
- logic files that include `GameFramework/*`, `Components/*` or Slate headers.
