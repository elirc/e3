# Trace lab: alias deletion

Use the first fixture in [tests/runtime-privacy-alias-delete.test.mjs](../tests/runtime-privacy-alias-delete.test.mjs) (lines 8-21) and step through [lib/server/privacy.ts](../lib/server/privacy.ts) by hand. Fill in a table with these columns: input ID, erase set, event matches, raw matches, person result, alias result, audit result.

## Trace 1: `deletePersonData('project-1', 'user-1', 'actor-1')`

| Step | Line | State |
|---|---|---|
| find person | 16-18 | `person-1` (its `identifiers` include `user-1`) |
| seed set | 19 | `{user-1, device-7}` (canonical `user-1` is already present) |
| alias loop | 20-27 | `alias-1` (`device-7` → `user-1`): already present. `other` (`other-user` → `other-user`): no match. Set unchanged |
| events | 29-43 | `event-main` → `anon_event-main`, `event-alias` → `anon_event-alias`, email/phone `undefined`. `event-other` untouched |
| raw | 45-67 | `raw-alias` (`distinct_id` `device-7`) → `anon_raw-alias`, `$set.email` `null`. `raw-other` untouched |
| person | 69-85 | canonical and identifiers → `anon_person-1`, `optedOut: true` |
| aliases | 87-91 | `alias-1` removed, `other` kept |
| audit | 93-100 | one row, `metadata.distinctId: 'user-1'`, actor `actor-1` |

## Trace 2: an unmatched ID, `'nobody'`

The person lookup returns `undefined`, so the set is `{nobody}`. The alias loop's second clause compares `alias.canonicalDistinctId === undefined`, which is false for every row. No event, raw, person or alias row matches. **One audit row is still appended.** Repeating the request keeps adding audit rows, so the call is never a literal no-op.

## Trace 3: the mixed raw row (test line 76)

The payload is `{distinct_id: 'other-device', user_id: 'user-1'}` and the set includes `user-1`. The second clause at line 49 matches. The rewrite sets `distinct_id` to `anon_mixed` and `user_id` to `undefined` (lines 58-59). Under the snapshot's `payload.distinct_id || payload.user_id` this row compared `other-device` to the target and was missed.

## Trace 4: missing person, orphan history (test line 92)

There are no persons, and the request is `device-7`. The set is `{device-7}`. The alias loop adds nothing new. `event-alias` and `raw-alias` are scrubbed, but `event-main` (`user-1`) **stays**: no person links the two IDs, and the loop never adds `alias.canonicalDistinctId`. The `device-7` alias row is removed, because its alias is in the set (line 90).

## Mutation lab

Apply each edit to `lib/server/privacy.ts` in place, one at a time, then run `node --experimental-vm-modules --test tests/runtime-privacy-alias-delete.test.mjs`. Predict which test number fails before you run it.

| Mutation | Expected failure |
|---|---|
| delete the alias loop (20-27) | test 3 only: the `mapped` event keeps `mapped-only`. Test 1 still passes because `device-7` was already in `identifiers` |
| delete the alias filter (87-91) | tests 1, 3 and 4: the alias row assertions |
| change line 47-49 back to `(payload.distinct_id \|\| payload.user_id)` membership | test 3: the `mixed` raw row |
| change line 19's fallback `[distinctId]` to `[]` | test 4: orphan history stays identifiable |

Restore the file with `git checkout lib/server/privacy.ts` after each mutation. All four predictions were confirmed on 2026-10-06 by running the suite against mutated copies.

## Closing question

After Trace 1, list every value in the whole `AppData` object that could still identify the person. Use [02-CONCEPTS](02-CONCEPTS.md) and exercise 4 as guides. The audit metadata is one such value, and keeping it was a deliberate choice. What are the others?
