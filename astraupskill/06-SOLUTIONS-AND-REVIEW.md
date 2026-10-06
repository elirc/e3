# Solutions and senior review

## Reference solutions

Append these to the setup block from [05-PRACTICE](05-PRACTICE.md). They were verified on 2026-10-06 with `node --experimental-vm-modules --test`, no install, 6/6 passing.

```js
test('ex1: deleting user-1 touches exactly the expected rows', async () => {
  const data = fixture();
  await (await privacyFor(data)).deletePersonData('project-1', 'user-1', 'actor-1');
  assert.equal(data.events.find((e) => e.id === 'event-main').distinctId, 'anon_event-main');
  assert.equal(data.events.find((e) => e.id === 'event-other').distinctId, 'other-user');
  assert.equal(data.eventsRaw[0].payload.distinct_id, 'anon_raw-main');
  assert.equal(data.persons[0].optedOut, true);
  assert.equal(data.personAliases.length, 0);
  assert.equal(data.audits.length, 1);
  assert.equal(data.audits[0].metadata.distinctId, 'user-1');
});

test('ex2: the same alias in another project is not touched', async () => {
  const data = fixture();
  const foreign = { id: 'foreign', projectId: 'project-2', distinctId: 'device-7', properties: { email: 'keep' }, userProperties: {} };
  data.events.push(foreign);
  await (await privacyFor(data)).deletePersonData('project-1', 'device-7', 'actor-1');
  assert.equal(data.events.find((e) => e.id === 'foreign'), foreign);
  assert.equal(data.events.find((e) => e.id === 'event-main').distinctId, 'anon_event-main');
});

test('ex3: export by alias finds the person but none of their processed events', async () => {
  const data = fixture();
  const { exportPersonData } = await privacyFor(data);
  const byAlias = await exportPersonData('project-1', 'device-7');
  assert.equal(byAlias.person.id, 'person-1');
  assert.equal(byAlias.events.length, 0);
  assert.equal((await exportPersonData('project-1', 'user-1')).events.length, 1);
});

test('ex4: delete leaves the $set copy in userProperties and the session index', async () => {
  const data = fixture();
  await (await privacyFor(data)).deletePersonData('project-1', 'user-1', 'actor-1');
  const event = data.events.find((e) => e.id === 'event-main');
  assert.equal(event.properties.email, undefined);
  assert.equal(event.userProperties.email, 'a@x.test');
  assert.equal(data.sessionsIndex[0].distinctId, 'user-1');
});

test('ex5: variants that sum to less than 100 never fall back to control', async () => {
  const { evaluateFlag } = await loadTypeScript('lib/server/feature-flags.ts', {
    root, aliasRoot: root,
    stubs: { '@/lib/types': { FeatureFlag: undefined, FeatureFlagCondition: undefined, FeatureFlagVariant: undefined, Person: undefined } },
  });
  const flag = { id: 'f', projectId: 'p', key: 'checkout', name: 'n', active: true, filters: [], createdAt: 't',
    variants: [{ id: 'v1', key: 'treatment', name: 'T', rolloutPercentage: 30 }] };
  const variants = new Set();
  for (let i = 0; i < 200; i += 1) variants.add(evaluateFlag({ flag, distinctId: `user-${i}` }).variant);
  assert.deepEqual([...variants], ['treatment']);
});

test('ex6: two concurrent registrations with one email both succeed', async () => {
  const data = { users: [] };
  const { createUser } = await loadTypeScript('lib/server/auth.ts', {
    root, aliasRoot: root,
    stubs: {
      jose: { SignJWT: class {}, jwtVerify: async () => ({}) },
      'next/headers': { cookies: async () => ({}) },
      bcryptjs: { hash: async () => 'hashed', compare: async () => true },
      '@/lib/server/errors': await loadTypeScript('lib/server/errors.ts', { root, aliasRoot: root }),
      '@/lib/server/clock': { nowIso: () => 't' },
      '@/lib/server/ids': { id: () => Math.random().toString(36).slice(2) },
      '@/lib/server/store': { readData: async () => data, mutateData: async (cb) => cb(data) },
      '@/lib/types': { Organization: undefined, OrganizationMember: undefined, Project: undefined, Session: undefined, User: undefined },
    },
    globals: { process: { env: {} }, TextEncoder },
  });
  await Promise.all([
    createUser({ email: 'Dup@x.test', password: 'pw', name: 'A' }),
    createUser({ email: 'dup@x.test', password: 'pw', name: 'B' }),
  ]);
  assert.equal(data.users.filter((u) => u.email === 'dup@x.test').length, 2);
});
```

`assert.deepEqual([...variants], …)` works in ex5 because spreading into an array literal in the *test's own* realm builds a fresh array. Comparing the VM object directly would not.

### How to fix what exercises 3-6 expose

- **Ex 3:** Have `exportPersonData` reuse the erase-set builder from `deletePersonData`. Extract it into one helper so the two can't drift apart, then filter events and raw rows with `identifiers.has`.
- **Ex 4:** Add `userProperties` to the event rewrite and `sessionsIndex` to the collections touched. Better still, drive the scrub from `RetentionPolicy.redactionBlocklist` instead of the hard-coded `email`/`phone`.
- **Ex 5:** Return `"control"` (or a disabled result) when the bucket falls past the last variant, and validate that variant totals equal 100 if fall-through is not intended.
- **Ex 6:** Move the uniqueness check inside the `mutateData` callback, after hashing, so the check and the push happen under one lock. With a real database, use a unique index on `email`.

## Senior review of the wider codebase

Each item below was confirmed by reading the cited lines on 2026-10-06. Items marked (ex N) also have a passing check above.

### Authorization and data exposure

1. **A Viewer can bulk-export raw PII, but a privacy export requires Admin.** `app/api/exports/[type]/route.ts:18` requires only `"Viewer"` and returns up to 500 full `EventRecord`s (line 29), including `properties` and `userProperties`. `app/api/privacy/export/route.ts:16` demands `"Admin"` for a single person's data. The stricter gate is easy to bypass.
2. **The settings page shows every API token to any member.** `app/dashboard/settings/page.tsx` calls only `getSessionUser` (line 6) with no role check, then passes `snapshot.tokens` (from `lib/server/dashboard.ts:29`) into a table that renders `entry.token` (`components/settings-panel.tsx:63`). That includes the `admin`-scoped token.
3. **Scoped API tokens are dead code.** `bootstrap.ts:39-64` creates `ingest-only`, `read-only analytics` and `admin` tokens, but `getScopedProjectFromToken` (rbac.ts:30-47) is never called. Ingest authenticates with the single `project.token` instead (`app/api/ingest/route.ts:23` → `bootstrap.ts:107-114`). The token scopes look like a security feature but enforce nothing.
4. **The JWT secret has a hard-coded fallback.** `auth.ts:12` uses `"dev-secret-change-me"` when `APP_SECRET` is unset, and the cookie is `secure: false` (line 105). If deployed without the env var, anyone can forge sessions.
5. **Register and login return the password hash.** `app/api/auth/register/route.ts:34-35` and `app/api/auth/login/route.ts:17` return `ok({ user, … })`, where `user` is the stored `User` record including `passwordHash` (set at `auth.ts:50`). Nothing strips that field before it reaches the browser.

### Privacy semantics

6. **`optedOut` is write-only.** It is set at privacy.ts:83 and read nowhere (grep for `optedOut`). Ingest neither drops nor flags new events for an opted-out person.
7. **The retention policy is decorative.** `retentionDays` and `redactionBlocklist` (bootstrap.ts:74-81) are never read. There is no retention job, and deletion hard-codes `email`/`phone`.
8. **Export misses alias history (ex 3), and delete misses `userProperties` and `sessionsIndex` (ex 4).**

### Validation and error mapping

9. **Every schema failure becomes a 500.** Fourteen routes call `schema.parse(...)` (for example, `app/api/auth/register/route.ts:18`), which throws a `ZodError`. `fail()` only maps `ApiError` (http.ts:10-22). Everything else becomes 500 `internal_error` and is logged with `console.error` (http.ts:24-34). Bad client input therefore looks like a server crash. Use `safeParse` and throw `ApiError(400, …)` instead, as `parseIngestPayload` already does (ingest.ts:36-46).
10. **A missing export parameter becomes a 500.** `privacy/export/route.ts:13` throws a plain `Error`, which `fail()` maps to a 500 `internal_error` (http.ts:24-34). It should be a 400 `ApiError`.
11. **Delete accepts an empty ID.** `privacy/delete/route.ts:11` turns a missing `distinctId` into `""`, which runs a full scan and writes an audit row instead of returning a 400.
12. **The ingest size guard trusts a header.** `api/ingest/route.ts:9-12` checks `content-length`, then calls `request.json()` on the whole body. A chunked request with no length header skips the guard.

### Concurrency and durability

13. **Check-then-act outside the lock (ex 6).** `createUser` checks outside `mutateData`. Routes likewise call `requireProjectRole` on an unlocked `readData` and then mutate later. A role revoked in between is not observed.
14. **The lock is per process.** `store.ts:9` is a module-level promise, and the temp file name `platform.json.tmp` (line 61) is fixed. Two Node processes, or two dev-server workers, can interleave writes and lose updates.
15. **Poison jobs retry forever.** On failure, `drainIngestionJobs` re-queues with `attempts * 1000` ms of backoff (ingest.ts:303-311). There is no maximum attempt count and no `failed` state.

### Performance

16. **Ingest is quadratic as events grow.** For every processed event, every cohort in the project is fully re-evaluated over all project persons and events (ingest.ts:248-262). Each `mutateData` also re-reads and re-writes the entire JSON file (store.ts:77-79), and the drain loop does three `mutateData` calls plus one `readData` per job (ingest.ts:276-302).
17. **Rate-limit windows are never evicted.** `rate-limit.ts:6` keys by project and minute, and the `Map` grows without bound. The fixed window also allows up to 2× the limit across a minute boundary.

### Test gaps

- No test exercises any route handler, so the role levels in items 1-2 are unprotected by tests.
- No test covers `exportPersonData` at all.
- The Vitest identify test (platform.test.ts:173+) never deletes the merged person, so the ingest↔privacy contract is only tested through hand-built fixtures.
