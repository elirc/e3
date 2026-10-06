# Testing and debugging the erase boundary

## Two test suites, two toolchains

| Suite | Command | Needs install? | Covers |
|---|---|---|---|
| [tests/platform.test.ts](../tests/platform.test.ts) | `npm test` (Vitest, see `vitest.config.ts`) | yes | ingest validation, funnel, retention, flag stability, `$identify` merge through the real JSON store |
| [tests/runtime-privacy-alias-delete.test.mjs](../tests/runtime-privacy-alias-delete.test.mjs) | `node --experimental-vm-modules --test tests/runtime-privacy-alias-delete.test.mjs` | no | `deletePersonData` only, with stubbed store, ids and clock |

The Vitest suite is not part of this course's evidence. It was not run for this course.

## How the VM loader works

[tests/helpers/load-typescript.mjs](../tests/helpers/load-typescript.mjs) does the following:

1. Reads the `.ts` file and calls `stripTypeScriptTypes(..., { mode: 'transform' })` (line 38). This erases types without type-checking. A type error will not fail the test.
2. Wraps the code in `vm.SourceTextModule` inside a fresh `vm.createContext` (lines 10, 39).
3. Links imports (lines 44-50). An exact match in `stubs` wins first, then `node:crypto`/`node:util`/`node:buffer`, then `@/…` and relative paths are loaded as real source. **Any other bare import throws** "Unstubbed external dependency". To load `auth.ts` you therefore have to stub `jose`, `next/headers` and `bcryptjs` yourself.

## Gotchas the loader creates

- **Cross-realm objects.** Objects created inside the VM context have that context's `Object.prototype`. `assert.deepStrictEqual(vmObject, {…})` fails with an empty-looking diff even when the contents match. Compare individual fields, or copy first. The existing test uses `Array.from(...)` at line 89 for exactly this reason.
- **Type-only imports.** `stripTypeScriptTypes` keeps `import { Foo } from "@/lib/types"` when it lacks the `type` keyword. `lib/types.ts` exports only interfaces, so linking fails with "does not provide an export named …". Stub `'@/lib/types'` with those names set to `undefined`. `privacy.ts` avoids the problem because it imports no types.
- **Globals.** The context exposes only `console, Buffer, URL, URLSearchParams, setTimeout, clearTimeout` plus whatever you pass in `globals` (line 10). `auth.ts:12` needs `process` and `TextEncoder`.
- **Stub fidelity.** The test's `mutateData: async cb => cb(data)` mutates the fixture in place and never serializes it. A real `mutateData` round-trips through JSON (store.ts:57, 62). That converts `undefined` properties to *absent* keys and keeps `null`. "email is `undefined`" and "email key is gone" therefore look the same in production but different in the stub.

## Debugging a failing privacy assertion

Work through it in this order:

1. **Fixture or predicate?** Print the erase set. Temporarily add `console.log([...identifiers])` after privacy.ts:27, since `console` is passed into the context. If the set looks right, the bug is in a row predicate. If it doesn't, check the fixture's `projectId` and `identifiers` fields.
2. **Project mismatch.** Every predicate checks `projectId` first. A fixture row with a typo in `projectId` silently survives.
3. **Raw field shape.** Raw rows are matched on `payload.distinct_id` / `payload.user_id`, not on a top-level `distinctId`.
4. **Non-empty preservation.** "Nothing changed" assertions only mean something when the collection had rows to change. The suite's fixture includes an unrelated `other-user` event for this reason (test file line 14).

## What none of this tests

The route layer is not exercised: no `requireUser`, no `requireProjectRole`, no Next request parsing. The filesystem store, two concurrent `mutateData` callers, and two server processes sharing `.data/platform.json` are not exercised either. Exercise 6 in [05-PRACTICE](05-PRACTICE.md) shows how to reach the concurrency question anyway, by stubbing at the right seam.
