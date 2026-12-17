# Check a Gameplay Tag comparison (ECU)

Use this only for a Gameplay Tag predicate. It also applies outside the Gameplay Ability System. An actor's ordinary Tags array, a label or a string prefix cannot establish a Gameplay Tag match.

1. **Identify the container.** Match object, player, role, time and the actual predicate. Record explicit tags and which side supplies the query. Keep the owner's tags separate from event source and target tags. An absent container differs from an empty one.
2. **Check direction.** A child matches its parent in a hierarchical query. The reverse fails. With only `State.Travel.Swimming` stored, `HasTag(State.Travel)` succeeds. `HasTagExact(State.Travel)` fails because the parent is not explicit. For a compound query evaluate its actual operators and nesting.
3. **Check the rule.** In UE 5.9 the default ability checks use hierarchical `HasAll` for required tags and `HasAny` for blockers. An empty requirement list passes and an empty blocker list blocks nothing. Evaluate a project's exact-match override only when the record or code establishes it.
4. **Report each predicate.** If a required tag is missing from the tested container but present in another, name the tag and both containers in the same finding. Explain why the other container cannot supply the match. For example, a tag on the target cannot satisfy an owner requirement. Say which predicate would pass and which actually ran. After an earlier rejection, label an unobserved matching predicate “would pass, execution unverified” even in a compact table. Require a matched failure record to attribute a rejection.

For GAS, compare the ability's asset tags with the ASC's blocked-ability tags and the ASC's owned tags with activation requirements and blockers. The base checks for source or target tags run only when the corresponding container is supplied. A tag declared on an effect does not prove an effective grant at the time of the attempt.

Keep the check read-only. Use supplied evidence first. For offline questions or sufficient records, make no editor calls. Never edit tags, reload configuration, remove effects or trigger an action to test a match.

Only for an authorized live check of a missing fact, follow `${ECU_ROOT}/skills/unreal-mcp/SKILL.md` once. If unavailable, stop with supplied evidence. `GetTagInfo` and `ListTags` describe the dictionary. Neither establishes runtime ownership or inspector access. A tag's first source can leave other sources unknown. Avoid `ListTags` with an empty parent because it requests the whole dictionary.
