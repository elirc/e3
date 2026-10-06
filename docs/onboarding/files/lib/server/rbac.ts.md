# `lib/server/rbac.ts`

## What this file is for

This file holds project-level authorization: given an authenticated user, may they act on this project at this role level? Authentication, meaning who the user is, lives in `lib/server/auth.ts` (`requireUser`). This file answers the separate question of what that user may do.

## Key exports

- `roleRank` (lines 5-10) ranks `Viewer 0 < Engineer 1 < Analyst 2 < Admin 3`.
- `requireProjectRole(userId, projectId, minimumRole)` (lines 12-28) loads the project (404 `project_not_found` if missing), finds the user's membership in the project's **organization**, and throws 403 `forbidden` when there is no membership or the rank is too low. It returns `{ project, membership }`.
- `getScopedProjectFromToken(tokenValue, requiredScope)` (lines 30-47) checks an `apiTokens` row and its scope (`admin` satisfies any scope). **No route calls it.** Ingest authenticates with the single `project.token` through `getProjectByToken` in `bootstrap.ts`, so the `ingest-only` / `read-only analytics` / `admin` token scopes created at bootstrap are not enforced anywhere.

## Who calls `requireProjectRole`

Every `app/api/**` route except auth and ingest calls it after `requireUser()`. The minimum roles in use:

| Minimum role | Examples |
|---|---|
| Viewer | GET lists (`cohorts`, `feature_flags`, `experiments`, `alerts`, `events`), `feature_flags/evaluate`, **`exports/[type]`** |
| Engineer | create/update/delete feature flags and experiments |
| Analyst | insights queries (trends, funnel, retention, paths), cohort and alert writes |
| Admin | `invites`, `privacy/export`, `privacy/delete` |

Note the mismatch in that table. `exports/[type]` (Viewer) returns up to 500 raw events with their properties, while `privacy/export` (Admin) returns one person's events.

## Things a junior dev should notice

- Roles are per **organization**, not per project. Any member of the org has the same role on all of its projects.
- `requireProjectRole` reads through `readData()` with no lock. The check and the later mutation are not atomic.
- Dashboard pages under `app/dashboard/**` do not call this function. They use `getSessionUser`/`getUserContext` and show `context.projects[0]`. For example, `app/dashboard/settings/page.tsx` renders all API token values to any member. A protected page therefore does not imply role checks.

## Review lens

- Is the minimum role right for the *data returned*, not only for the action's name?
- Does the route authorize before it reads sensitive data? (`exports/[type]` does, but at Viewer.)
- If a new role is added, does `roleRank` still order it correctly?
