# Privacy verification

The runtime command is node --experimental-vm-modules --test tests/runtime-privacy-alias-delete.test.mjs. It passes four tests against actual lib/server/privacy.ts, including mixed raw identifiers and cross-project preservation.

The helper loads TypeScript source through VM stripping and explicit store, clock, and ID contracts. Fixtures contain non-empty canonical, alias, unrelated, raw, and alias-map records.

No live Next route, filesystem store, database, concurrent mutation, or all-derived-table audit ran. The handoff reports numeric executedTests 4 and links the TAP evidence and snapshot.

Source links: [privacy](../lib/server/privacy.ts), [ingest](../lib/server/ingest.ts), [runtime test](../tests/runtime-privacy-alias-delete.test.mjs), [loader](../tests/helpers/load-typescript.mjs), and [snapshot](snapshots/lib-server-privacy.ts.before). 

Verification prompt: distinguish the four executed tests from the unrun filesystem and database checks in the results JSON. 

The captured TAP file is the executable record; the spec points to its JSON results. Reviewers can rerun the command from the staged root and compare the source snapshot before accepting the bounded change.
The numeric result separates executed tests from proposed integration coverage and keeps privacy claims reviewable.

The accepted capture is crud-b04-astra-runtime. Four named cases pass with real privacy.ts and store/clock/id adapters. No legal compliance claim follows from these tests: event userProperties, other payload fields, sessions, derived tables and audit identity need separate review if the application later requires comprehensive erasure.

## Astra execution evidence

The captured focused production-source suite executed 4 tests: all passed, zero failed and zero skipped. Read the [captured output](evidence/crud-b04-astra-runtime.log) and [exact command and limits](evidence/results.json). Earlier check records remain preserved in the workspace.
