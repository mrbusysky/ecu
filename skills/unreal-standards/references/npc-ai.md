# Diagnose an NPC that stopped moving

Start read-only. Identify one affected NPC and one working control in the same world. Record engine build, map, authority, pawn, controller, current goal and the first frame where their behavior differs. Trace the existing decision system before changing a tree or rebuilding navigation.

## Separate the failure layers

| Layer | Minimum useful evidence | Next check |
| --- | --- | --- |
| Possession | Controller and pawn point to each other on the instance responsible for AI | Check spawn, possession, restart and unpossess order. Verify that the brain started. |
| Target | Current actor or location, validity, last update and source | Compare loss of perception with actual loss of the actor. Clear stale values on the affected instance only. |
| Decision | Active branch or state, task, request ID and last transition | Follow the matching framework below. Confirm the movement request was issued before investigating path following. |
| Navigation | Agent properties, usable navigation data, projected endpoints, filter and path result | A partial path can be valid and still end short of the goal. Record the last reachable point and whether the request allows partial paths. |
| Movement | Request status, progress, acceptance radius and final callback | Separate an accepted request from arrival. Check movement mode, collisions and interruptions. |

Compare a connected goal with a disconnected goal using the same agent and filter. Verify that both endpoints project to navigation data. Missing tiles, a build in progress or a failed projection leave reachability unresolved. A successful synchronous path query alone cannot prove locomotion.

## Inspect the active framework

- **Behavior Tree.** Check the assigned Blackboard asset, key type and instance value. Trace services, decorator conditions and observer abort settings when the target changes. Check the active task and its completion or abort path. Keep mutable task state per execution in node memory or an instanced node. Inspect synchronized keys before assuming independent state.
- **StateTree.** Check schema, bound context, selected state path and active tasks. Trace enter conditions, completion participation, transition trigger, priority and destination. Identify a missing transition separately from a task still running. On stop, release subscriptions. Restart with fresh execution state and verify the expected state is entered again.
- **EQS.** For a goal selected by a query, record the querier, context, candidate count, filters and selected result. Distinguish an empty result from navigation rejecting a selected point. Avoid adding a query when the project already has a valid target.

Use the Gameplay Debugger, Visual Logger or available editor inspection tools for the affected instance. Discover the actual tool names and schemas through the Unreal MCP guide. A missing tool leaves that observation pending. Keep editor compilers out of shipped modules.

## Regression check

1. Run two NPCs with the same tree and separate execution state. Capture both requests before changing one target.
2. Interrupt the first task. Verify one cleanup, no pending work on the first instance and no change to the second. Reacquire the target and issue a distinct request.
3. Deliver an old completion deliberately in a disposable test. Check the owner and request generation before applying the result. The replacement request must remain active. Test the current completion separately.
4. Report direct task interruption separately from automatic decorator or perception behavior. Record which path queries, actual moves and transitions were observed. An untested layer stays unverified.
