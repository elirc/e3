# `lib/server/privacy.ts`

## What this file is for

This file holds the two data-subject operations: export (lines 5-12) and delete/anonymize (lines 14-102). It performs no permission check of its own. Both callers, `app/api/privacy/export/route.ts` and `app/api/privacy/delete/route.ts`, first run `requireUser()` and `requireProjectRole(..., "Admin")`.

## Key exports

- `exportPersonData(projectId, distinctId)` finds the person whose `identifiers` include the ID, plus the processed events whose `distinctId` **equals** the ID.
- `deletePersonData(projectId, distinctId, actorUserId?)` resolves every identifier of the person, anonymizes events, raw payloads and the person, removes alias rows, and appends a `privacy.delete` audit row. All of this happens inside one `mutateData` call.

## How `deletePersonData` works

1. **Resolve** (16-19). Find the project person whose `identifiers` include the requested ID. The erase set is that person's `identifiers` plus `canonicalDistinctId`, or just `[distinctId]` when no person matches.
2. **Expand** (20-27). Add every same-project alias row whose `alias` is already in the set or whose `canonicalDistinctId` equals the person's canonical value. This is a single pass, and it never adds `alias.canonicalDistinctId` itself.
3. **Processed events** (29-43). Matching rows get `distinctId: anon_<event.id>`, and `properties.email`/`properties.phone` become `undefined`.
4. **Raw events** (45-67). `payload.distinct_id` and `payload.user_id` are tested **independently** against the set. A match gets `distinct_id: anon_<raw.id>`, `user_id: undefined`, and `$set.email`/`$set.phone` set to `null`.
5. **Person** (69-85). The person is anonymized to `anon_<person.id>` and marked `optedOut: true`.
6. **Aliases** (87-91). Matching same-project alias rows are removed, so `resolvePerson` in `ingest.ts` can no longer map them back.
7. **Audit** (93-100). One row is always appended, even when nothing matched. `metadata.distinctId` keeps the requested ID on purpose.

Steps 1, 2, 4 and 6 were added by the repair recorded in `astraupskill/` (see `astraupskill/03-WORKED-CHANGE.md` and the snapshot `astraupskill/snapshots/lib-server-privacy.ts.before`).

## Things a junior dev should notice

- **Export and delete disagree.** Export matches events by exact `distinctId` (line 10). Ingest stores processed events under the canonical ID (`ingest.ts:233`), so exporting by an alias returns the person with zero events. `astraupskill/05-PRACTICE.md` exercise 3 demonstrates this.
- **Scrubbing is a fixed key list.** Only `email` and `phone` are cleared. `events[].userProperties` (a copy of `$set`, `ingest.ts:237`) and `sessionsIndex[].distinctId` (`ingest.ts:219`) are left as they were. The project `redactionBlocklist` created in `bootstrap.ts` is never read.
- **`optedOut` is never read** anywhere in the codebase. New events for the same real user simply create a new person.
- **Where it's tested.** `tests/runtime-privacy-alias-delete.test.mjs` runs this file for real through a VM loader, with no install needed. `tests/platform.test.ts` does not cover privacy at all.

## Review lens

- Does a change touch every collection that holds an identifier? Use the inventory in `astraupskill/01-CODEBASE-MAP.md`.
- Does every predicate still check `projectId` first?
- Would a new caller of `deletePersonData` run `requireProjectRole` before it, given that the service trusts its caller?
- If export or delete changes, does the other one need the same change?
