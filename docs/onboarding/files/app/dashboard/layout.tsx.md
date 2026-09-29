# `app/dashboard/layout.tsx`

## What This File Is For

This file is the protected layout wrapper for the dashboard area. It is a server-rendered page composition file.

## Why This File Matters

It teaches one of the most important frontend/backend boundary lessons in the repo:

- page protection happens on the server
- UI navigation is composed after auth state is known

It is also a clean example of using a layout to enforce a shared invariant across many pages.

## Key Exports / Main Units

- default export `DashboardLayout(...)`: checks session state, finds the user’s first project, redirects when needed, and renders navigation plus page content.

## How It Works

The layout:

1. calls `getSessionUser()`
2. redirects to `/login` if the user is not signed in
3. loads the user context
4. picks the first project
5. redirects to `/register` if no project exists
6. renders `DashboardNav` and the child page content

This means every dashboard page inherits the same auth gate and structural shell.

## How It Connects To Other Files

- Depends on `lib/server/auth.ts` for session and context lookup.
- Renders `components/dashboard-nav.tsx`.
- Wraps all routes under `app/dashboard/**`.

## Important Design Choices

- Auth checks happen at the layout level, which reduces duplication across pages.
- The layout chooses the first project in the user’s context, which keeps the MVP simple.
- Redirecting server-side prevents protected pages from rendering before auth is known.

## Things A Junior Dev Should Notice

- This protects page rendering, but API routes still need their own protection.
- Choosing the first project is simple, but it quietly encodes a product assumption.
- The layout is intentionally not doing heavy domain computation. It is about gating and structure.

## Code Review Lens

- Does a change accidentally weaken page protection?
- Are redirects still correct for logged-out and not-yet-bootstrapped users?
- If project selection changes, what assumptions in child pages or nav break?

## Common Change Scenarios

- Adding project switching: inspect `getUserContext()`, nav UI, and every page that assumes `context.projects[0]`.
- Adding org-level pages: inspect whether they belong inside or outside this layout.
- Changing redirect behavior: inspect onboarding and login flows together.

## Suggested Exercises

- Explain why protecting the layout is helpful but not sufficient for security.
- Identify one product limitation caused by always choosing the first project.
- Trace what happens when a signed-out user requests `/dashboard`.

## Observed Facts vs Inference

### Observed from code

- The layout redirects to `/login` without a session and to `/register` without a project.
- It passes user name and project name into `DashboardNav`.

### Inference / likely intent

- The dashboard is designed around a “single active project” assumption for now, even though the domain model supports more.
