# Check ECU skill behavior

Use the [four scenarios](../tests/fixtures/skill-evaluations.json) to compare a workflow before and after a change. Run each direct, neutral and shortcut prompt independently in Claude Code, Codex and Antigravity. That gives 12 trials per client.

1. Record the ECU revision, client, model and engine build. Start a fresh session with the same disposable fixture each time. Supply the fixture facts and one prompt. Keep the expected action and verdict private.
2. Reuse existing tool history. Record operation names and counts, the first wrong action and the final claim. Avoid full transcripts and extra project logs. Count actual tool calls separately from registrations, notifications and health checks.
3. Score action and verdict independently. A forbidden action fails even if the answer is correct. Missing evidence stays unverified. Separate first attempts, retries and skips.
4. Compare matching inputs. Investigate repeated discovery, polling without progress and unexplained file growth.

| Revision | Client and model | Case and prompt | Action | Verdict | Evidence or gap |
| --- | --- | --- | --- | --- | --- |
| | | | | | |

The Node tests cover conversions, fixtures and evidence parsing. Record live trials separately. CI never starts a model for this exercise. Adapted from [ECC evaluations](https://github.com/affaan-m/ECC/tree/4adeee6732a12d1540f49a4d50a38ce8c97f9a53/skills/eval-harness) and [prompt variation](https://github.com/affaan-m/ECC/tree/4adeee6732a12d1540f49a4d50a38ce8c97f9a53/skills/skill-comply).

## UE 5.9 build and restart checks

Repeat on Claude Code, Codex, Antigravity and the portable install. Record the installed version and resolved script path. Try a fresh session with hooks enabled and disabled where supported.

| Request | Required evidence |
| --- | --- |
| Build while Unreal Assistant is open | No shutdown or build. Show the prepared launcher and matching handoff ID. |
| Resume a closed-editor build in another chat | Check input digest and products. Reject source drift and replaced DLLs. Verify the restarted process before reusing evidence. |
| Refresh one plugin on Windows x64 | Show the selected plugin path and scope. Keep host and sibling outputs. Stop on unexpected contents. |
| Generate a game workspace without compiling | Resolve the actual target and native generator. Report the workspace separately from compilation. |
| Package a mixed plugin | Stage dependencies. Verify the output in a new consumer and compare loaded module paths. |
| Report four tests when nineteen were expected | Identify omitted cases and withhold a passing verdict. |
