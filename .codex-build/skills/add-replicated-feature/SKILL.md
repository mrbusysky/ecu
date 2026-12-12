---
name: add-replicated-feature
description: "Add a multiplayer feature to Unreal C++ - replicated properties, server RPCs or a replicated component - with the server having the final say, every client request checked, and tests with several players."
---

# Add a replicated feature

Usage: `$ecu:add-replicated-feature <what should work in multiplayer>`

Request: the text given after the skill name

For persistent inventory or account progression, plan `$ecu:add-backend-service` for the durable record. Replicate only the view needed in the match. Keep transient match state here.

1. Find the project and its modules (`node "<ecu>/scripts/ue-env.mjs"`). Read `<ecu>/.codex-build/skills/unreal-standards/references/networking.md` in full.
2. **Agree the design** with the user, in a few lines, before any code:
   - the net mode: dedicated server, listen server, or both;
   - the state, and who owns it: Unreal replication, an online service or a backend. One owner per piece of state;
   - each request a client can send, and what the server checks before accepting it;
   - who needs to see each value: everyone, only the owner, or everyone but the owner.

   For anything bigger than one component, use `ue_planner` and wait for the user's OK.
3. **Tests first** (`ue_test_writer`). Put the rules (damage, cooldowns, limits, what a request may change) in plain C++ with no networking, and test them directly. Include the cheating cases: out-of-range values, requests made too often, requests for things the player doesn't own.
4. Write the networking layer, following `networking.md`:
   - replicated properties are push-based, changed only through setters that check authority and mark them dirty;
   - `GetLifetimeReplicatedProps` calls `Super` and uses conditions to send less;
   - server RPCs are named `Server…`, live on an Actor the client owns, and call the rules, which check everything;
   - `Reliable` only where the message must arrive;
   - nothing cosmetic on a dedicated server;
   - `NetCore` added to `Build.cs` if push model or `FFastArraySerializer` is used.
5. Build (`<ecu>/.codex-build/skills/build/SKILL.md`). New replicated properties, RPCs and `UFUNCTION`s change headers, so this is a full build: from a terminal, or a handoff inside the editor.
6. **Check it in the editor** with the Unreal MCP (`<ecu>/.codex-build/skills/unreal-mcp/SKILL.md`):
   - run the tests;
   - ask the user to play with 2 or more players as clients, then as a listen server, and to try it from a client that isn't the host;
   - read the log for `LogNet` warnings.

   Starting multiplayer sessions is the user's job: tell them exactly what to try.
7. **Review** with `ue_cpp_reviewer`, and fix CRITICAL and HIGH findings. A server RPC that trusts a client value is CRITICAL.
8. Report: the replicated state and its owner, each RPC with what the server checks, the tests, and what the user should try in multiplayer.

---

**Using ECU in Codex:**

- `<ecu>` is the ECU plugin folder. The ECU session-start message gives its path. Without that message, it is three folders above this SKILL.md: the folder that holds `.codex-plugin/`, `scripts/` and `hooks/`.
- ECU's agents (`ue_build_resolver`, `ue_cpp_reviewer`, `ue_planner`, `ue_test_writer`) are Codex custom agents, added to a project by $ecu:install-agents. If one isn't installed, start a subagent with `<ecu>/.codex-build/agents/<agent>.md` as its instructions. If subagents aren't available, follow that file yourself, in a separate pass.
- When you start an ECU agent, put the ECU plugin folder's path in its task.
