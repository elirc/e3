# `lib/server/rbac.ts`

## What This File Is For

This file centralizes project-level authorization rules. It is an authorization service.

Its main job is to answer: “given this user or token, are they allowed to operate on this project?”

## Why This File Matters

Auth bugs are often authorization bugs, not login bugs. This file teaches an important distinction:

- authentication answers who you are
- authorization answers what you can do

It also shows a reusable way to avoid sprinkling permission logic across route handlers.

## Key Exports / Main Units

- `requireProjectRole(userId, projectId, minimumRole)`: checks organization membership for the project and enforces a minimum role.
- `getScopedProjectFromToken(tokenValue, requiredScope)`: validates an API token and returns the associated project.
- `roleRank`: the internal rank mapping used for comparisons.

## How It Works

`requireProjectRole()`:

1. finds the project
2. finds the membership through the project’s organization
3. compares the member role against the required minimum role
4. throws a typed authorization error if access is insufficient

`getScopedProjectFromToken()` does a similar pattern for API tokens, using token scope instead of user membership.

## How It Connects To Other Files

- Many API routes call `requireProjectRole()` after `requireUser()`.
- Public or integration-oriented routes can use `getScopedProjectFromToken()` when token auth is appropriate.
- `lib/server/bootstrap.ts` creates the roles and token scopes this file later interprets.

## Important Design Choices

- Role comparison is implemented with a simple numeric rank table, which keeps minimum-role checks concise.
- Authorization is project-scoped but derived through organization membership, which matches the domain model.
- The file throws typed `ApiError`s so route handlers can return meaningful HTTP statuses.

## Things A Junior Dev Should Notice

- This file is intentionally small. Authorization rules often look small but are extremely high impact.
- `minimumRole` means some operations inherit access from higher roles. That is simpler than per-action permission matrices, but it also encodes assumptions.
- Token scope auth and user role auth are separate paths. Do not assume one substitutes for the other automatically.

## Code Review Lens

- Is the right minimum role being required?
- Does the route perform the authorization check before accessing sensitive project data?
- If a new role or scope is added, were all comparisons updated?

## Common Change Scenarios

- Adding a new role: inspect `roleRank`, route authorization calls, and any UI assumptions.
- Adding token-auth support to a route: inspect whether project-scoped token access is really appropriate for that action.
- Moving from minimum-role logic to explicit permissions: inspect every route and member-management workflow.

## Suggested Exercises

- Find two routes with different minimum roles and explain why they differ.
- Explain why a protected dashboard page is not enough to secure an API route.
- Identify one action in the codebase that probably should stay Admin-only.

## Observed Facts vs Inference

### Observed from code

- Roles are ranked as Viewer < Engineer < Analyst < Admin.
- Project authorization is derived from organization membership.
- Invalid access throws `ApiError` with 403 or 404-like behavior.

### Inference / likely intent

- The codebase favors a simple hierarchical permission model because it is easy to audit in a small app.
- A future larger version might evolve toward more explicit permissions if role needs become more nuanced.
