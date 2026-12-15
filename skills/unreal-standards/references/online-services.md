# Online services: Steam, EOS, Xbox, PlayStation, Nintendo and others

Platform services handle accounts and sign-in, friends, presence, sessions and lobbies, achievements, leaderboards, stats, stores and cloud saves. Unreal reaches all of them through one shared interface, so game code doesn't depend on any single platform. Plugin names and APIs were checked against the UE 5.9 engine source (`Engine/Plugins/Online`); when your engine looks different, the source wins.

## Ask first (ECU)

Each service is an outside dependency, often with a contract, an app ID and keys. **Ask the user before enabling any of them.** Settle:

- which platforms the game ships on, and which services each one needs (Steam on PC, Xbox Live on Xbox, and so on);
- whether players on different platforms play together (crossplay), which usually means EOS alongside the platform service;
- whether the game has its own backend, which may own accounts or saves instead. See `backend-services.md` for the service contract and offline checks.

## Two frameworks

| | Online Subsystem (OSS) | Online Services |
| --- | --- | --- |
| Status in 5.9 | Mature, used by shipped games | Newer; Epic's docs mark it Beta and say it hasn't been tested in shipping titles |
| Entry point | `IOnlineSubsystem::Get()`, or `Online::GetSubsystem(World)` from `OnlineSubsystemUtils.h` | `UE::Online::GetServices()` from `Online/OnlineServices.h` |
| Interfaces | `Interfaces/Online*Interface.h`: Identity, Session, Friends, Presence, Achievements, Leaderboard, Stats, Store, Purchase, UserCloud, Party, Voice and more | `Online/*.h`: Auth, Sessions, Lobbies, Social, Presence, Achievements, Leaderboards, Stats, Commerce, TitleFile, UserFile, UserInfo, Privileges, Connectivity, ExternalUI |
| Steam | `OnlineSubsystemSteam` | No Steam plugin; only through `OnlineServicesOSSAdapter` |

**ECU default: Online Subsystem.** Use Online Services only when the project already uses it, or for an EOS-only game (or one with its own backend) that accepts a Beta framework. Never mix both for the same feature.

## What ships with 5.9

| Service | Online Subsystem plugin | Online Services plugin | Network driver |
| --- | --- | --- | --- |
| Steam | `OnlineSubsystemSteam` (Win64, Mac, Linux) | Through the adapter | `SocketSubsystemSteamIP`, `USteamNetDriver` (Win64, Mac) |
| Epic Online Services | `OnlineSubsystemEOS` (+ EOS Plus for EOS with another platform) | `OnlineServicesEOS`, `OnlineServicesEOSGS` | `SocketSubsystemEOS`, `UNetDriverEOS` |
| Xbox / Microsoft GDK (PC) | `OnlineSubsystemGDK` | `OnlineServicesXbl` | `GDKNetDriver`; `PlayFabParty` |
| Google Play | `OnlineSubsystemGooglePlay` | | |
| iOS / Game Center | `OnlineSubsystemIOS`, `OnlineSubsystemApple` | | |
| Amazon, Facebook, Google, Tencent | `OnlineSubsystemAmazon`, `…Facebook`, `…Google`, `…Tencent` | | |
| Local testing | `OnlineSubsystemNull` | `OnlineServicesNull` | Normal IP driver |

- **PlayStation, Nintendo and Xbox consoles** need each platform's SDK and Epic's platform extensions, which are only for registered developers under NDA. ECU can't include that code. Keep it in the project's `Platforms/<Name>/` folders, and keep the shared code talking only to the interfaces above.
- **Other services plug into the same layer.** For example, Microsoft's PlayFab ships an Online Subsystem plugin of its own. Prefer a service that does, so the game code stays the same.
- **Check the project's engine, not this table.** Run `ls "<engine>/Engine/Plugins/Online"` (or list it with `dir` on Windows). Plugins move between releases.

## Configuration

Settings live in `Config/DefaultEngine.ini` (or a platform's own ini, such as `Config/Windows/WindowsEngine.ini`). Steam, for example:

```ini
[OnlineSubsystem]
DefaultPlatformService=Steam

[OnlineSubsystemSteam]
bEnabled=true
SteamDevAppId=480
```

- `480` is Valve's public test app (Spacewar). Replace it with the game's own app ID before release. An app ID isn't a secret.
- To use Steam for the game's connection too, add the Steam net driver to the engine's `NetDriverDefinitions`, as Epic's Steam page shows. Leave it out to use plain IP.
- EOS keeps its product, sandbox, deployment and client IDs in **Project Settings > Epic Online Services** (`UEOSSettings`, saved to `DefaultEngine.ini`).
- Enable the plugin in the `.uproject` (or with the editor's plugin tools through the MCP), and add the module you call to `Build.cs`: `OnlineSubsystem` and `OnlineSubsystemUtils`, not the platform's own module.

## Secrets (ECU)

- **Credentials for trusted servers** (EOS's trusted-server client, PlayFab title secret keys, backend admin keys) never go in the game players download, in `DefaultEngine.ini`, or in git. Servers read them from environment variables or a secret store at startup.
- Credentials the client needs end up in the shipped game anyway. Give them a client-only policy with the fewest permissions, so a copied key can't do server work.
- Never paste a real key into code, a test, a log line or a reply.

## Writing the code

```cpp
#include "OnlineSubsystemUtils.h"
#include "Interfaces/OnlineIdentityInterface.h"

void UMyLoginSubsystem::Login(int32 LocalUserNum)
{
	IOnlineSubsystem* Subsystem = Online::GetSubsystem(GetWorld());
	IOnlineIdentityPtr Identity = Subsystem ? Subsystem->GetIdentityInterface() : nullptr;
	if (!Identity.IsValid())
	{
		OnLoginFinished.Broadcast(false, LOCTEXT("NoOnline", "Online services are not available."));
		return;
	}
	if (LoginHandle.IsValid())
	{
		return; // A login is already in flight for this single-user example.
	}
	LoginHandle = Identity->AddOnLoginCompleteDelegate_Handle(
		LocalUserNum, FOnLoginCompleteDelegate::CreateUObject(this, &ThisClass::HandleLoginComplete));
	const FDelegateHandle Attempt = LoginHandle;
	if (!Identity->AutoLogin(LocalUserNum) && LoginHandle == Attempt)
	{
		Identity->ClearOnLoginCompleteDelegate_Handle(LocalUserNum, LoginHandle);
		LoginHandle.Reset();
		OnLoginFinished.Broadcast(false, LOCTEXT("LoginStartFailed", "Sign-in could not start."));
	}
}
```

- **Put the service behind your own subsystem** (a `UGameInstanceSubsystem` such as `UMyLoginSubsystem`). The rest of the game calls that, never `IOnlineSubsystem` directly, and never Steam's or another platform's own API.
- **Handle immediate failure and synchronous completion.** In `HandleLoginComplete`, clear the delegate and reset the handle before broadcasting. The attempt comparison prevents a second notification if completion already ran. Retain the local user number for cleanup on shutdown. For multiple users, keep a separate handle per user. Never wait on the game thread.
- **Handle failure every time:** no subsystem (the plugin is off), not signed in, no network, the platform overlay cancelled. Show the player a clear message.
- **Remove every delegate you add** (`Clear…Delegate_Handle`) when the call finishes and in `Deinitialize`.
- **Player IDs:** pass `FUniqueNetIdRepl` when an ID goes over the network, and never compare IDs as strings.
- Use `GetSubsystem(World)` rather than `IOnlineSubsystem::Get()` in game code, so Play In Editor gets a separate instance for each player.
- Calling a platform SDK directly (`SteamUser()`, `EOS_*`) is a last resort for features the interface lacks. Keep it in one platform-only module, inside `#if` checks for that platform.

## Testing

With a fake provider, cancel one sign-in and begin another in the same slot. Deliver the old success after the new one. Check the attempt generation and account before updating state, including after sign-out or an offline transition. Verify that stale callbacks cannot clear a newer delegate or restore the old session.

- **Unit tests** cover your subsystem against a fake: give it an interface you can replace in tests, or run with the Null subsystem (`DefaultPlatformService=Null`).
- **Confirm the provider in Play In Editor.** Use Null only when it is actually configured. In editor builds, the Steam plugin only starts in standalone game mode (`-game`) or on a dedicated server, never in PIE. Test Steam with **Standalone Game** or a packaged build, with the Steam client running and signed in.
- **EOS** has its own Dev Auth Tool, so several test accounts can sign in on one machine.
- Read the log for `LogOnline` warnings.
- Test failure too: start with the network off, cancel the sign-in overlay, sign out mid-session.

## Review checklist

- Game code goes through your subsystem and Unreal's interfaces, never a platform SDK directly.
- No call waits for a result; every delegate is removed.
- Every failure path shows the player something useful.
- No trusted-server credential is in the client, in `DefaultEngine.ini` or in git.
- Console-only code sits in `Platforms/` folders.
