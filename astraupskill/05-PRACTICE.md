# Practice: identifier cases

Each exercise has a **Goal**, **Hints**, and a **Check**: a `node:test` case you write that must pass against the code *as it is now*. Exercises 3-6 pin down current weaknesses, so a passing check is evidence of a gap, not an endorsement. Fixing the gaps is review material for [06](06-SOLUTIONS-AND-REVIEW.md).

## Setup (no install needed)

Create `tests/practice.test.mjs`. It is your own scratch file, so don't commit it. Start it with this shared fixture, which mirrors the course's runtime test:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTypeScript } from './helpers/load-typescript.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function fixture() {
  return {
    persons: [{ id: 'person-1', projectId: 'project-1', canonicalDistinctId: 'user-1', identifiers: ['user-1', 'device-7'], properties: { email: 'a@x.test', phone: '123' }, optedOut: false }],
    personAliases: [{ id: 'alias-1', projectId: 'project-1', alias: 'device-7', canonicalDistinctId: 'user-1', createdAt: '2026-01-01' }],
    events: [
      { id: 'event-main', projectId: 'project-1', distinctId: 'user-1', properties: { email: 'a@x.test', plan: 'pro' }, userProperties: { email: 'a@x.test' } },
      { id: 'event-other', projectId: 'project-1', distinctId: 'other-user', properties: { email: 'b@x.test' }, userProperties: {} },
    ],
    eventsRaw: [{ id: 'raw-main', projectId: 'project-1', payload: { distinct_id: 'device-7', user_id: 'user-1', $set: { email: 'a@x.test' } } }],
    sessionsIndex: [{ id: 'sess-1', projectId: 'project-1', distinctId: 'user-1', startedAt: 't', lastSeenAt: 't' }],
    audits: [],
  };
}
async function privacyFor(data) {
  return loadTypeScript('lib/server/privacy.ts', {
    root, aliasRoot: root,
    stubs: {
      '@/lib/server/ids': { id: () => 'audit-1' },
      '@/lib/server/clock': { nowIso: () => '2026-10-06T00:00:00.000Z' },
      '@/lib/server/store': { mutateData: async (cb) => cb(data), readData: async () => data },
    },
  });
}
```

Run it with: `node --experimental-vm-modules --test tests/practice.test.mjs`

---

## Exercise 1 (easy): predict one deletion

**Goal:** Before running anything, write down what `deletePersonData('project-1', 'user-1', 'actor-1')` does to each collection in the fixture. Then assert it.

**Hints:** Build the erase set by hand (privacy.ts:19-27). Remember that `raw-main` has `distinct_id: 'device-7'`. Processed events become `anon_<event id>`, and raw rows become `anon_<raw id>`.

**Check:** One test asserts all of the following: `event-main` becomes `anon_event-main`, `event-other` is unchanged, the raw `distinct_id` becomes `anon_raw-main`, the person is `optedOut`, `personAliases` is empty, there is exactly one audit, and `audits[0].metadata.distinctId === 'user-1'`. Compare the metadata *field*, not the object (see the cross-realm gotcha in [04](04-TESTING-AND-DEBUGGING.md)).

## Exercise 2 (easy): project isolation

**Goal:** Prove that the same alias string in another project survives a deletion.

**Hints:** Push `{ id: 'foreign', projectId: 'project-2', distinctId: 'device-7', … }` into `events`, then delete `device-7` in `project-1`.

**Check:** `data.events.find(e => e.id === 'foreign')` is the *same object* you pushed (`assert.equal`, which checks identity), and `event-main` is still anonymized.

## Exercise 3 (medium): export asymmetry

**Goal:** Show that `exportPersonData` (privacy.ts:5-12) and `deletePersonData` disagree about what belongs to a person.

**Hints:** Export finds the person through `identifiers.includes`, but filters events by `entry.distinctId === distinctId` (line 10). Ingest stores processed events under the *canonical* ID (ingest.ts:233).

**Check:** `exportPersonData('project-1', 'device-7')` returns `person.id === 'person-1'` and **zero** events, while `exportPersonData('project-1', 'user-1')` returns one event. Asking with an alias produces a data-subject export that silently omits the person's history.

## Exercise 4 (medium): what "delete" leaves behind

**Goal:** List every copy of the person's email and ID that survives a successful delete.

**Hints:** Read the `EventRecord` construction at ingest.ts:229-243 and the session write at ingest.ts:213-227. Compare each field with what privacy.ts:34-41 rewrites.

**Check:** After deleting `user-1`, `event-main.properties.email` is `undefined`, **but** `event-main.userProperties.email` is still `'a@x.test'` and `sessionsIndex[0].distinctId` is still `'user-1'`.

## Exercise 5 (medium-hard): a flag bucketing edge

**Goal:** Determine what `evaluateFlag` returns for users whose bucket falls outside every variant's rollout range.

**Hints:** Load [lib/server/feature-flags.ts](../lib/server/feature-flags.ts) with `loadTypeScript`. Stub `'@/lib/types'` with `{ FeatureFlag: undefined, FeatureFlagCondition: undefined, FeatureFlagVariant: undefined, Person: undefined }`, since those imports are not marked `type`. Read `assignVariant` (lines 43-58) carefully, especially its last line.

**Check:** For a flag with no filters and one variant `{ key: 'treatment', rolloutPercentage: 30 }`, evaluate 200 distinct IDs. The set of returned variants is exactly `['treatment']`. The 70% outside the rollout fall through to `variants[0]` (line 57) and never get `control`.

## Exercise 6 (hard): a registration race

**Goal:** Show that `createUser` (auth.ts:35-59) can create two accounts with the same email.

**Hints:** The duplicate check reads at line 40, then the function awaits `hash` (line 50) and only writes inside `mutateData` (lines 54-56). Load `lib/server/auth.ts` with these stubs: `jose`, `next/headers`, `bcryptjs` (`hash: async () => 'hashed'`), `@/lib/server/errors` (load the real `errors.ts` with `loadTypeScript`), `clock`, `ids`, a `store` sharing one `{ users: [] }` object, and `@/lib/types`. Also pass `globals: { process: { env: {} }, TextEncoder }`.

**Check:** `await Promise.all([createUser({ email: 'Dup@x.test', … }), createUser({ email: 'dup@x.test', … })])` resolves, and `data.users.filter(u => u.email === 'dup@x.test').length === 2`.

---

Reference solutions are in [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md). All six were run with Node 22 and no `node_modules` on 2026-10-06: 6 pass, 0 fail.
