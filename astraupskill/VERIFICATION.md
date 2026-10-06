# Privacy verification

## What was executed

```bash
node --experimental-vm-modules --test tests/runtime-privacy-alias-delete.test.mjs
```

This command ran the four cases in [tests/runtime-privacy-alias-delete.test.mjs](../tests/runtime-privacy-alias-delete.test.mjs) against the real `lib/server/privacy.ts`, loaded through [tests/helpers/load-typescript.mjs](../tests/helpers/load-typescript.mjs) with stubbed store, clock and ID modules. The recorded run (2026-09-22) passed all four, with zero failed and zero skipped. The machine-readable record is [evidence/results.json](evidence/results.json). It contains the exact command, exit code 0, `executedTests: 4`, and the stated limits.

> **Status note (2026-10-06):** The captured TAP log that `results.json` names (`crud-b04-astra-runtime.log`) was never committed, so it is not in this repository. The JSON's `cwd` and `project` fields refer to the original staging workspace, not this repo. The command was re-run from a fresh clone with no `node_modules` on Node 22.16: **4 pass, 0 fail**. The six practice checks in [05-PRACTICE](05-PRACTICE.md) were also run the same way: **6 pass, 0 fail**. `npm test` (Vitest) was not run, because it needs an install.

## What was not executed

- No Next route handler, so `requireUser`/`requireProjectRole` and the HTTP error mapping are untested here.
- No real filesystem store. The stubbed `mutateData` mutates the fixture in place and skips the JSON round-trip.
- No concurrent `mutateData` callers and no multi-process access to `.data/platform.json`.
- No inventory of derived collections. `userProperties`, `sessionsIndex`, cohort caches, flag evaluations and experiment assignments are not scrubbed, and exercise 4 demonstrates two of these gaps.

No legal or compliance claim follows from these tests. The change makes the existing scrubber match every identifier of one person within one project. Comprehensive erasure would need its own inventory and tests.

To reproduce, run the command above from the repository root. Then compare `astraupskill/snapshots/lib-server-privacy.ts.before` with `lib/server/privacy.ts` to review the change that the tests protect.
