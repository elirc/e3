# `lib/server/bootstrap.ts`

## What This File Is For

This file creates the initial organization and project setup for a new user. It is a domain workflow file.

It packages the “make this account usable” logic into one place.

## Why This File Matters

Junior developers often see onboarding as just “create the user.” This file teaches that product onboarding usually creates a working slice of the system:

- organization membership
- project
- API tokens
- default dashboard
- retention policy
- audit entry

That is a strong lesson in thinking beyond one table or one record.

## Key Exports / Main Units

- `createOrganizationAndProject(...)`: creates the initial org/project package and default related records.
- `getProjectByToken(projectToken)`: finds a project from a public ingest token.
- `getProject(projectId)`: loads a project by internal id.

## How It Works

`createOrganizationAndProject()` creates several records first in memory, then commits them together in one `mutateData()` call.

Notable steps:

- create the organization
- create the owner’s membership as `Admin`
- create the project with a tracking token
- create three scoped API tokens
- create a default dashboard
- create a retention policy with allowlist/blocklist defaults
- write an audit entry

This function is a good example of a business workflow rather than a low-level helper.

## How It Connects To Other Files

- `app/api/auth/register/route.ts` calls this after `createUser` (route lines 19-29). These are two separate `mutateData` calls, so a failure in bootstrap leaves a user with no organization.
- `app/api/ingest/route.ts` uses `getProjectByToken()` to resolve the public project token.
- The dashboard later reads data that originated here, especially project info and API tokens.

## Important Design Choices

- Creating defaults up front reduces the number of “incomplete setup” states in the UI.
- Three scoped API tokens are generated here (lines 39-64), but no route consumes them: `getScopedProjectFromToken` in `rbac.ts` has no callers, and ingest uses `project.token`. The scopes are currently labels only.
- Recording an audit entry immediately shows that operational traceability matters, even in the MVP.

## Things A Junior Dev Should Notice

- This file is not about auth, even though it is used during registration. Keep those concerns separate mentally.
- The default retention policy (lines 74-81) is created but never read. No code uses `retentionDays`, `redactionAllowlist` or `redactionBlocklist`, and `privacy.ts` hard-codes `email`/`phone`. Do not describe it as an enforced control.
- `getProjectByToken()` is an architectural boundary: public ingest traffic resolves a project by token, not by user session.

## Code Review Lens

- If new setup records are added, are they created atomically with the rest?
- Are token scopes and role assumptions still correct?
- Does a change create partially initialized projects?
- Is there enough auditability for sensitive setup changes?

## Observed Facts vs Inference

### Observed from code

- New onboarding creates organization, membership, project, API tokens, dashboard, retention policy, and audit entry.
- Token generation uses helpers from `lib/server/ids.ts`.

### Inference / likely intent

- The author wanted a new account to be immediately usable for both dashboard use and SDK ingestion.
- This file is modeling a richer production onboarding flow than a simple toy app would.
