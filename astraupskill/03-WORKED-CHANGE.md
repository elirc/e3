# Worked privacy change

Before, event and raw predicates compared values directly with the requested distinctId. A person with user-1 and device-7 therefore lost only user-1 history. The person itself was anonymized, creating a misleading deletion result.

After, the service finds the project person, constructs identifiers, expands with matching project aliases, and uses identifiers.has for both event streams. The person remains optedOut and aliases are filtered out.

The worked fixture has main, alias, and unrelated records. It proves alias records change while unrelated records do not, and unknown deletion still produces only the audit.

Source links: [privacy](../lib/server/privacy.ts), [ingest](../lib/server/ingest.ts), [runtime test](../tests/runtime-privacy-alias-delete.test.mjs), [loader](../tests/helpers/load-typescript.mjs), and [snapshot](snapshots/lib-server-privacy.ts.before). 

Diff prompt: write the old direct equality and the new Set membership predicate, then identify the alias row that must be removed. 

A missing person does not imply missing history. The service falls back to the requested identifier and still scrubs matching event/raw rows and removes matching aliases. Only a wholly unmatched request leaves every existing row unchanged and adds an audit.

A review fixture adds raw distinct_id=other-device with user_id=user-1. The previous fallback expression selected other-device and missed the target. Independent membership tests now match user-1 and scrub both raw identifier fields. Another fixture places mapped-only in an alias row but outside the person identifiers, so removing the expansion loop produces a meaningful failing assertion.
