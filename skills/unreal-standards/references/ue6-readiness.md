# Keeping C++ ready for UE6

## What is known (December 2026)

- Epic has announced that UE6, including Early Access, will not include **Blueprints** or the **Actor Gameplay Framework** (Actors, Components, GameMode, Pawn, Controller and so on).
- UE6 gameplay is written in **Verse**, on the **Scene Graph** framework. Epic expects AI-assisted conversion to move UE5 projects across.
- UE5 keeps Blueprints and Actors. Projects can stay on the UE5 line.
- Epic has **not** published what UE6 keeps for C++ editor plugins and engine modules. The engine itself is C++, so editor tooling is the most likely part to survive, but that is an assumption, not a promise.

These rules lower the cost of moving to UE6. They don't guarantee anything. If Epic publishes UE6 C++ guidance, it wins over this file.

## Rules

1. **C++ only.** Don't make Blueprint assets, Blueprint subclasses or Editor Utility Widgets part of a feature. Don't add new Blueprint specifiers (see coding-standard.md). Keep existing ones that UE5 Blueprints still use.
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
7. **New gameplay systems are a decision.** Before starting a large Actor-based gameplay system (for example a heavy Gameplay Ability System design), say that it is UE5-only, and let the user decide.
8. **Editor tools are probably the safest bet, but not a sure one.** Epic hasn't said what UE6 keeps for C++ editor plugins. Menus, tabs and Details panels are adapters too, so keep their logic in plain classes as well.

## In review

The reviewer flags these as MEDIUM:

- new Blueprint exposure;
- logic inside an Actor, Component, game framework class or widget that could live in plain C++;
- logic files that include `GameFramework/*`, `Components/*` or Slate headers.
