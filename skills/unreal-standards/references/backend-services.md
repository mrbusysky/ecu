# Backend services and databases (ECU)

## Route the request by ownership

| Example | Owner and ECU workflow |
| --- | --- |
| Current match score | The authoritative match server updates state through `/ecu:add-replicated-feature`. |
| Platform session, identity or friends | The configured platform service uses `/ecu:add-online-service`. |
| Persistent inventory, entitlement or progression | The durable service validates the operation through `/ecu:add-backend-service`. |
| Local graphics preferences | A local settings file is sufficient. |

For a match reward, the match server determines the result, the service records the award once, and the UI displays the confirmed revision. A local cache and replicated display value can both exist. Neither becomes a second writer. For offline-first play, agree how conflicting revisions merge before queueing writes.

## Provider selection

Check the actual provider release, plugin descriptor, module names, target platforms and supported UE versions. Record a dated source and mark missing evidence **unknown**. The guides below establish integration options. They do not certify any particular UE 5.9 build. Confirm license, hosting, regional availability, expected cost and data retention before choosing.

| Candidate | When to consider it | Verify before integrating | Offline test |
| --- | --- | --- | --- |
| [SpacetimeDB](https://spacetimedb.com/docs/intro/language-support/) | Shared state with [subscriptions](https://spacetimedb.com/docs/clients/subscriptions/) | Hosting choice, Unreal client release and binding generator match. Keep generated bindings in a dedicated folder behind the adapter. | Replay initial subscription, update, reconnect and unsubscribe. |
| [Nakama](https://heroiclabs.com/docs/nakama/client-libraries/unreal/) | A game server offering accounts, storage and multiplayer features | Server deployment and Unreal client versions, supported targets and the server operations used for authoritative writes. | Simulate a revision conflict and a dropped connection. |
| [PlayFab](https://github.com/PlayFab/UnrealMarketplacePlugin) | Managed player services, inventory or progression | Match the selected service API and plugin to the engine. Distinguish platform session features from persistent data operations. | Replay a pending grant followed by its receipt. |
| [AWS](https://docs.aws.amazon.com/wellarchitected/latest/games-industry-lens/serverless-based-game-backend-architecture.html) | A team operating its own service endpoint, for example API Gateway, Lambda and DynamoDB | Region, team ownership, published API schema and target HTTP support. Avoid adding a cloud SDK to gameplay for a simple HTTP contract. | Return a transient busy response followed by success. |
| Custom API over existing SQL or NoSQL storage | The team already owns a database and business rules | Service owner, schema version, backward compatibility and recovery procedure. Only the service connects to the database. | Model a stale revision and schema mismatch. |

## A worked contract for a persistent reward

- **Core** — An illustrative `IInventoryService` takes a request with operation ID, item, quantity and expected revision. It returns a cancellable operation. Its typed completion contains the operation ID, confirmed revision or a specific failure. Keep provider types out of public gameplay headers.
- **Adapter** — Translate to one verified provider transport. The service determines the account from the authenticated context and verifies eligibility. Keep privileged operations and database credentials on the service. A platform account ID alone is insufficient to establish entitlement.
- **Write** — Scope the operation ID to the player and operation. Record the receipt and state change atomically. The same ID and payload return the recorded outcome. Reject a reused ID with a changed payload. Check for an existing receipt before applying the revision check on a retry.
- **Uncertain outcome** — A lost response may hide a committed write. Query its receipt or read back the latest state. Only retry a safe operation with the same ID and a bounded deadline. Respect provider retry guidance, back off with jitter, and avoid nested retries. See [AWS retry guidance](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/retry-backoff.html).
- **Conflict** — Refresh before proposing a new change. Report validation failures immediately. A request cancelled locally may still complete remotely. Discard results for a previous account or world and reconcile before showing a confirmed balance.
- **Lifecycle** — Unsubscribe on shutdown. Guard delayed callbacks with a weak owner and request generation. Keep work asynchronous and return to the game thread before touching UObjects. Log outcome, elapsed time and a correlation ID without player payloads.
- **Rollback** — Keep the previous adapter or feature switch until migration checks pass. Plan schema changes separately, including backup, compatible reads, verification and recovery. A client rollback alone cannot undo a database migration.

Prefer a private adapter within an existing module unless dependencies or build targets require a separate one. Check `Build.cs` and public headers manually. A module graph cannot infer which dependency belongs to a vendor. Review generated bindings separately from handwritten code. Never exempt a whole source tree.

## Offline fixture

Each independent case starts empty. Events use a stable operation ID. `lost-reply` commits the write but drops its response. The pair gives the last observed outcome and number of distinct grants on the fake service. Cancellation here happens before dispatch.

```json
{
  "success":     { "events": ["write:A"],                 "expect": ["confirmed", 1] },
  "offline":     { "events": ["offline"],                 "expect": ["offline", 0] },
  "missing-sdk": { "events": ["missing-sdk"],             "expect": ["missing-sdk", 0] },
  "timeout":     { "events": ["lost-reply:A"],            "expect": ["unknown", 1] },
  "retry":       { "events": ["lost-reply:A", "write:A"], "expect": ["confirmed", 1] },
  "duplicate":   { "events": ["write:A", "write:A"],      "expect": ["confirmed", 1] },
  "cancelled":   { "events": ["cancelled"],               "expect": ["cancelled", 0] },
  "olderClient": { "events": ["supported-v1", "write:A"], "expect": ["confirmed", 1] },
  "incompatible": { "events": ["schema-mismatch", "write:A"], "expect": ["rejected", 0] },
  "distinct":    { "events": ["write:A", "write:B"],      "expect": ["confirmed", 2] }
}
```

Use an isolated fixture with synthetic data. A passing model checks the examples. Repeat the cases against the actual adapter before reporting provider support.
