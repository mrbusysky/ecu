# Multiplayer and replication

Unreal multiplayer is client-server. **The server has the final say** on game state, and clients only ask for changes and show the result. Every rule here follows from that. Names and paths were checked against the UE 5.9 engine source; when your engine looks different, the source wins.

## Before writing code (ECU)

Settle these with the user, and put the answers in the plan:

- **Net mode.** Dedicated server, listen server (one player hosts), or both? A dedicated server needs a `Server` target and a source build or an installed build with verified server support (see `$ecu:add-dedicated-server`).
- **Who owns each piece of state.** Unreal replication, an online service (see `online-services.md`), or a backend such as SpacetimeDB or Nakama (see `backend-services.md`). One owner per piece of state. Two owners means two sources of truth, and they drift apart.
- **What a cheating client could do.** List every value a client sends. Each one gets checked on the server.

## Authority and net mode

- `HasAuthority()` is true on the server for server-spawned Actors. Change replicated state only where it's true.
- `GetLocalRole()` / `GetRemoteRole()` say who controls an Actor: `ROLE_Authority`, `ROLE_AutonomousProxy` (the player's own Pawn on their client), `ROLE_SimulatedProxy` (everyone else's).
- `GetNetMode()` returns `NM_Standalone`, `NM_DedicatedServer`, `NM_ListenServer` or `NM_Client`. A listen server is a server **and** a client, so code that checks only `NM_DedicatedServer` breaks there.
- Cosmetic work (sounds, particles, UI) never runs on a dedicated server. Check `GetNetMode() != NM_DedicatedServer`, or use `IsNetMode`.

## Replicated properties

```cpp
// MyHealthComponent.h
UPROPERTY(ReplicatedUsing = OnRep_Health)
float Health = 100.f;

UFUNCTION()
void OnRep_Health(float OldHealth);

virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override;
```

```cpp
// MyHealthComponent.cpp
#include "Net/UnrealNetwork.h"
#include "Net/Core/PushModel/PushModel.h"

UMyHealthComponent::UMyHealthComponent()
{
	SetIsReplicatedByDefault(true);
}

void UMyHealthComponent::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
	Super::GetLifetimeReplicatedProps(OutLifetimeProps);

	FDoRepLifetimeParams Params;
	Params.bIsPushBased = true;
	DOREPLIFETIME_WITH_PARAMS_FAST(UMyHealthComponent, Health, Params);
}

void UMyHealthComponent::SetHealth(float NewHealth)
{
	if (!ensure(GetOwner() && GetOwner()->HasAuthority()))
	{
		return;
	}
	Health = FMath::Clamp(NewHealth, 0.f, MaxHealth);
	MARK_PROPERTY_DIRTY_FROM_NAME(UMyHealthComponent, Health, this);
}
```

- **Always call `Super::GetLifetimeReplicatedProps`.** Leaving it out silently stops the parent's properties replicating.
- Actors set `bReplicates = true` in the constructor, or call `SetReplicates(true)`. Components call `SetIsReplicatedByDefault(true)` in the constructor and `SetIsReplicated` later.
- Use conditions to send less: `DOREPLIFETIME_CONDITION(Class, Prop, COND_OwnerOnly)` for data only the owner needs, `COND_SkipOwner` for data the owner predicts itself, `COND_InitialOnly` for values that never change.
- `OnRep_` functions run on clients only, not on the server. If the server needs the same reaction, call the shared function yourself after changing the value.
- **Push model (ECU default).** Write properties as push-based and mark them dirty in their setter, as above. It's off by default in 5.9 (`Net.IsPushModelEnabled 0`), and the code works either way, so turning it on later costs nothing. Push model needs `NetCore` in `Build.cs`.
- Change replicated properties only through setters, so the authority check and the dirty mark can't be forgotten.
- Large arrays that change often use `FFastArraySerializer` (`Net/Serialization/FastArraySerializer.h`, `NetCore` module), which sends only the changed items.
- Replicated UObjects that aren't Actors or components: set `bReplicateUsingRegisteredSubObjectList = true` on the owning Actor and call `AddReplicatedSubObject` / `RemoveReplicatedSubObject`. Don't override `ReplicateSubobjects` in new code.
- Use `SetNetUpdateFrequency()` and `SetMinNetUpdateFrequency()`. Direct access to those members was deprecated in UE 5.5.

## RPCs

```cpp
UFUNCTION(Server, Reliable, WithValidation)
void ServerRequestUseItem(int32 SlotIndex);
```

```cpp
bool AMyPlayerController::ServerRequestUseItem_Validate(int32 SlotIndex)
{
	return SlotIndex >= 0 && SlotIndex < MaxSlots;
}

void AMyPlayerController::ServerRequestUseItem_Implementation(int32 SlotIndex)
{
	Inventory->TryUseItem(SlotIndex); // checks cooldowns, ownership and the item itself
}
```

- **Server RPCs are requests, not commands.** The server checks everything: ranges, ownership, cooldowns, distance, whether the action is possible right now. Never accept damage amounts, positions, prices or results from a client.
- `_Validate` returning false disconnects the client, so use it only for values no honest client could send. Normal "not allowed right now" cases are a quiet early return in `_Implementation`.
- Server RPCs only work on Actors the client's connection owns: its `PlayerController`, its Pawn, its `PlayerState`, or Actors whose owner chain leads there. On anything else they are dropped.
- Name RPCs `Server…`, `Client…` and `Multicast…`, so the direction is obvious at the call.
- `Reliable` only for things that must arrive: a purchase, a match result. Frequent or cosmetic messages are `Unreliable`. Too many reliable calls overflow the buffer and disconnect the client.
- Prefer replicated properties over multicast RPCs for state. A late joiner gets current properties, but misses earlier multicasts.
- Limit how often a client can send each request. A flood of server RPCs is a cheap attack.

## Structure (ECU)

- Game rules live in plain C++ (`F` classes, subsystems) that take values and return results, with no networking inside. Actors and components do the networking and call the rules. The rules get fast unit tests; the networking stays thin. This limits the code affected by engine changes (see `ue6-readiness.md`).
- Server-only code that must not ship to players goes inside `#if WITH_SERVER_CODE`, or in a module that loads only on servers. See `$ecu:add-dedicated-server`.
- No new Blueprint exposure for RPCs or replicated properties (`BlueprintCallable`, `BlueprintAuthorityOnly`), as for all ECU code.

## Iris

Iris is Epic's newer replication system. In 5.9 the Iris plugin is marked Beta, and `net.Iris.UseIrisReplication` defaults to 0 in the engine code, so the older system is used unless the project turns Iris on. Check the project's config before assuming either.

Code that follows this file works with both: push-based properties, the registered subobject list, `FFastArraySerializer`, and no custom `ReplicateSubobjects`. Don't write code that only works with one system unless the project has chosen it.

## Listen-server and peer-to-peer play through Steam or EOS

Steam and EOS can carry the game's network connection themselves, which lets players host without public servers. The 5.9 plugins are `SocketSubsystemSteamIP` (Windows and macOS only) and `SocketSubsystemEOS`. Setting them up is part of `online-services.md`.

## Testing

- **Unit tests** for the rules, as plain C++ automation tests, with no network.
- **In the editor:** Play In Editor with 2 or more players and the net mode set to "Play As Client" or "Play As Listen Server". Check each feature from a client that isn't the host. Most replication bugs only show up there.
- **Bad networks:** turn on network emulation in the multiplayer play settings (lag and packet loss) and test again.
- **Logs:** `LogNet` and `LogNetTraffic` warnings, such as dropped RPCs and properties that failed to replicate, are bugs.
- **Dedicated server:** start a server with `-server -log` and clients with `-game`, once the `Server` target builds.

## Review checklist

- Every server RPC checks its inputs on the server, and none trusts a client value for an outcome.
- Every replicated property is changed through a setter that checks authority and marks it dirty.
- `Super::GetLifetimeReplicatedProps` is called.
- Nothing cosmetic runs on a dedicated server.
- Listen-server play works: the host is both server and client.
- No reliable RPC is sent every frame.
