# Local saves and recovery

Use for C++ checkpoints, local preferences and offline progress. Start read-only. Identify the project’s existing save adapter, format, slot names, user identity, target platforms and any sync provider. For diagnosis preserve the original bytes and metadata. Work only on disposable copies. Do not reset a slot or trigger autosave on a failed load.

## Choose the owner

| Data | Route |
| --- | --- |
| Local checkpoint or preferences | Use the project's local adapter. Prefer the existing format and slot API. |
| Platform cloud sync | Use `/ecu:add-online-service` for account and provider behavior. Resolve sync conflicts explicitly. |
| Shared progression or grants | Use `/ecu:add-backend-service`. Never treat local data as proof of entitlement. |
| Transient match state | Use `/ecu:add-replicated-feature`. Persist only the agreed result. |

## Load and migrate

1. Define a stable profile and slot identity, schema version, revision and valid ranges. Store stable item and checkpoint IDs. Rebuild runtime objects after validation. Check whether the platform uses the supplied user index. Verify the intended user independently.
2. Separate missing, unavailable, corrupt, wrong-user and unsupported data. A read error does not establish a new player. For a future version preserve the original, report the incompatibility and block automatic writes or silent downgrade.
3. Validate lengths and bounds before decoding variable-size data. Verify integrity where supported. A checksum detects accidental damage and cannot establish authority. Decode into temporary state. Reject invalid IDs, impossible counts and unrecognized versions before applying anything.
4. Migrate supported versions in plain C++ one step at a time. For example, convert a single item ID to a one-entry inventory and supply an explicit default for a missing preference. Preserve checkpoint and user identity. Check [saved data versions](engine-practices.md) for custom serialization. A reflected rename may also need a redirect.

## Commit and recover

- Keep a known-good generation until the candidate has been written, read back and validated. Use the platform's documented replacement guarantees or separate generations with a recovery policy. Avoid assuming every platform provides atomic replacement.
- Capture a snapshot and serialize writes per user and slot. Assign a request ID and session generation. On a late completion check owner, session, request and revision before updating active state. After a user switch, disregard stale callbacks and account for any writes already in flight.
- On a failed or interrupted write retain the previous generation. For a damaged latest save, expose recovery from a validated older generation with its revision and possible progress loss. Keep the damaged copy. Confirm destructive recovery separately.

## Evidence

Test a current round trip, an old fixture, a future version, truncation, failed writes, overlapping requests and a user switch with a late callback. Verify original bytes and unaffected slots. Compare checkpoint, inventory IDs and settings after a fresh process loads the save. Report memory serialization, local disk, packaged startup and cloud sync separately. Use `/ecu:test` for automation and `/ecu:package-game` only for an explicit game packaging request.
