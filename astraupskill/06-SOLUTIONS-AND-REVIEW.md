# Solutions and review

Canonical and alias records in the same person are scrubbed and anonymized; unrelated records remain. With no person, exact matching event/raw history and aliases still change; unrelated rows remain. Every call appends a privacy.delete audit.

Reviewers should require the original snapshot, real privacy.ts execution, project checks, and evidence that alias mappings disappear. Reject tests that only inspect the person object or construct a copied deletion function.

Limits include derived session or analytics tables not covered by this bounded patch. A broader privacy inventory should be separate work.

Source links: [privacy](../lib/server/privacy.ts), [ingest](../lib/server/ingest.ts), [runtime test](../tests/runtime-privacy-alias-delete.test.mjs), [loader](../tests/helpers/load-typescript.mjs), and [snapshot](snapshots/lib-server-privacy.ts.before). 

Review prompt: decide whether sessionsIndex and derived analytics need a follow-up inventory rather than an unsupported claim here. 

A review rubric should award separate points for full identifier discovery, event scrubbing, raw payload scrubbing, person anonymization, alias removal, and project isolation. Passing only the canonical case is insufficient evidence.

For a missing person with device-7 history, only that exact history is scrubbed; user-1 remains because no person links the identifiers. For mixed raw fields, either target match is enough. Another project with device-7 remains intact. These answers require examining concrete predicates rather than assuming that a successful delete response means every associated field was erased.
