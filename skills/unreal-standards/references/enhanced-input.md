# Enhanced Input in C++

Use this guide for local controls in projects using Enhanced Input. Check the project's engine version, existing input code and assets first. A project using another input system needs a separate migration decision. Keep diagnosis read-only.

## Diagnose startup errors

In UE 5.9, `Null player input` from `RemoveTagsFromInputMode` or `AppendTagsToInputMode` can mean the controller already has a legacy input object. The local player subsystem casts `PlayerController->PlayerInput` to `UEnhancedPlayerInput`. Check the live class in the failing build. In a Development game, `getall PlayerController PlayerInput` can show it for each controller.

- If the controller or input object is missing, check local ownership and initialization order.
- If its class is incompatible, check the controller's `OverridePlayerInputClass` before the effective `DefaultPlayerInputClass` in the Input configuration. Editor auto-upgrade can mask a missing packaged default. A deliberately legacy project needs a migration decision.
- For a project intended to use Enhanced Input, the standard player class is `/Script/EnhancedInput.EnhancedPlayerInput`. Preserve compatible subclasses. Verify a fresh launch without a command-line override and check both the live class and log. Check the input component separately for binding issues.

## Follow one action

1. Identify the affected local player, world, controller, possessed pawn and device. Compare a working moment with the first failure. Trace one key through its active mapping context, modifiers, triggers, action value, binding and resulting game state.
2. Check the existing module's `EnhancedInput` dependency and how C++ resolves the action and context assets. Match the action value type to the handler. Check the selected trigger event against the intended behavior. A discrete press and continuous movement need different assertions.
3. Inspect the owning player's `UEnhancedInputLocalPlayerSubsystem`. Compare context presence and priority with `HasMappingContext`. Check collisions, consumption and the active user's remaps. Inspect effective keys after the control mappings rebuild. An add notification alone cannot confirm the new mapping is active.
4. For a menu issue, record the focused widget, input mode and active contexts before opening, while open and after closing. Check viewport routing and CommonUI when present. Restore only the state owned by the closing layer. Preserve other menus and players.

## Inspect saved defaults

In UE 5.9, read the default bindings with `UInputMappingContext::GetMappings()` in C++ or `context.default_key_mappings.mappings` in editor Python. The deprecated top-level Python property `context.mappings` can return an empty list on a populated asset. Compare action object paths and keys with the expected defaults. Check profile overrides and the local player's effective mappings separately. Asset references alone cannot establish an active binding.

## Assign a lifetime

For example, keep a persistent menu context with its local player. A temporary interaction context can belong to the current possession. Bind the interaction to the current input component. Keep the interaction rules in testable C++ and check multiplayer requests on the server.

- Trace the existing setup and teardown paths before adding callbacks. In UE 5.9, `PawnClientRestart` can run repeatedly while `SetupPlayerInputComponent` runs when the pawn creates its input component. Check both replacement and reuse. Do not bind twice to a surviving component.
- Record the subsystem and context acquired by this owner. Avoid duplicate acquisitions on restart. Release owned registrations when possession or the owning mode ends, even if the current controller has changed. Do not assume a pawn callback runs on every client.
- Check `RegistrationTrackingMode` in the installed `InputMappingContext.h`. With `CountRegistrations`, balance each owned `AddMappingContext` with one `RemoveMappingContext`. With `Untracked`, a single removal drops the context. Give a shared untracked context one coordinator. Presence alone cannot establish ownership.
- Never use `ClearAllMappings` to fix one missing binding. Preserve other contexts, user profiles and asset defaults. For a rebind request check the project's user settings, conflict policy and reload behavior separately.

## Verify a saved rebind

- For projects using UE 5.9 Enhanced Input user settings, check `bEnableUserSettings` and the owning local player's `GetUserSettings()`. Confirm the player-mappable name, active key profile and mapping slot. Check how the project registers the context with settings. It can use `RegisterInputMappingContext` directly or opt into `bNotifyUserSettings` when adding the context. The flag defaults to false. Avoid duplicate registration and release only registrations you own.
- Use a disposable save location. Check the project's conflict and cancellation rules before confirming a change. Preserve the default mapping. For `SaveSettings` verify a completed write to the intended save slot. For an asynchronous save, wait for confirmed completion before exiting.
- Launch a fresh process with the same user directory, active key profile and save slot. Without reapplying the change, verify the new key fires once when held, the old key no longer fires that action and the menu still works. Check respawn if possession owns the context.
- Use a clean user directory to check the original default. To test a missing override, set aside the save in a disposable copy and keep the good save intact. A memory round trip alone cannot prove restart persistence.

## Verify the affected path

Use an authorized test session. Repeat two respawns and one menu open/close cycle. Test press, hold and release. Expect one interaction per intended press, movement while held and no residual movement after release. Check the menu shortcut and any unaffected player. If a second player is unavailable, record the gap.

| Check | Evidence to report |
| --- | --- |
| Injected action | Record handler calls and the observed state change. `InjectInputForAction` bypasses the physical key mapping. |
| Simulated key | If the connected editor exposes `InputToolset.ApplyInput`, inspect its schema and target world first. Use a key entry and check the mapped action, handler and resulting state. UE 5.9 simulation bypasses window focus and viewport UI routing and cannot target a separate Play In Editor process. |
| Physical device | In the focused game window, test each requested keyboard or controller binding through the real menu transition. Record which devices, players and modes passed, failed or remain unverified. |

Use the existing build and test workflows for a requested fix. A passing handler test, asset validation or successful build cannot establish device coverage.
