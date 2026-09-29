# Debug the erase boundary

The command uses Node VM modules and tests lib/server/privacy.ts itself. Stubs provide mutateData, readData, id, and nowIso; the mutator receives a real fixture and executes production branches.

Debug by logging the resolved person, erase set, event predicate, raw incoming ID, and alias filter. A common mistake is to scrub events but leave personAliases, allowing future ingest to resolve a deleted alias.

The tests do not run Next routes, filesystem locking, or a live database. They do assert non-empty fixtures and preserve unrelated records, so zero-write claims are meaningful.

Source links: [privacy](../lib/server/privacy.ts), [ingest](../lib/server/ingest.ts), [runtime test](../tests/runtime-privacy-alias-delete.test.mjs), [loader](../tests/helpers/load-typescript.mjs), and [snapshot](snapshots/lib-server-privacy.ts.before). 

Debug prompt: mutate the alias fixture and predict the surviving identifiable event before rerunning the test. 

When a test fails, distinguish a wrong fixture from a wrong predicate. A valid fixture includes a person, two identifiers, an alias row, two event forms, and an unrelated record. Empty collections would make the zero-write assertion meaningless.

The expanded suite has a real counterexample for each discovery branch: canonical-only identity, an alias absent from identifiers, and mixed raw fields. It asserts removal of contact fields as well as anonymized distinct ids. A foreign-project event and alias retain object identity, providing a stronger preservation check than an empty-array fixture.
