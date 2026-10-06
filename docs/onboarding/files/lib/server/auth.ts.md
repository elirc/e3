# `lib/server/auth.ts`

## What This File Is For

This file implements authentication and session handling. It is a domain service with some framework integration.

It covers:

- user creation
- password verification
- session creation
- JWT signing and validation
- cookie management
- current-user lookup

## Why This File Matters

Authentication code is where correctness and security meet. This file teaches several important habits:

- validate identity carefully
- distinguish “session exists” from “user has permission”
- keep auth concerns reusable so routes and pages stay small

## Key Exports / Main Units

- `createUser(...)`: creates a new user after checking email uniqueness and hashing the password.
- `verifyPassword(email, password)`: verifies credentials.
- `createSession(userId)`: creates a persisted session record.
- `signSession(session)`: signs a JWT containing session and user identifiers.
- `setSessionCookie(...)`, `clearSessionCookie()`: framework-specific cookie helpers.
- `getSessionUser()`: resolves the currently signed-in user from the cookie and persisted sessions.
- `requireUser()`: throws an auth error if no user is signed in.
- `logoutCurrentSession()`: removes the current persisted session and clears the cookie.
- `getUserContext(userId)`: loads organizations, memberships, and projects for a user.

## How It Works

The flow is split cleanly:

1. identity records are stored in the JSON store
2. sessions are also stored in the JSON store
3. the browser holds a signed JWT that points to the persisted session

That means the JWT is not the full source of truth by itself. The app still checks the session record in stored data. That is a nice teaching pattern because it allows server-side invalidation.

`parseAuthPayload()` is a small but good defensive detail. It treats decoded JWT payloads as untrusted until checked.

## How It Connects To Other Files

- `app/api/auth/register/route.ts` and `app/api/auth/login/route.ts` use this file directly.
- `app/dashboard/layout.tsx` and other protected pages use `getSessionUser()`.
- Most protected routes call `requireUser()` before authorization.
- `lib/server/bootstrap.ts` is part of the onboarding flow but intentionally separate from auth mechanics.

## Important Design Choices

- Session record plus signed cookie: slightly more work than stateless JWT-only auth, but easier to invalidate.
- Lower-casing emails during user creation and lookup: simple normalization that prevents duplicate identities.
- Replacing existing sessions for the same user in `createSession()`: a simplicity-first decision that likely limits concurrent sessions.

## Things A Junior Dev Should Notice

- Authentication happens in this file, but authorization does not. That is `lib/server/rbac.ts`.
- `requireUser()` is intentionally tiny. The complexity lives in `getSessionUser()`.
- Cookie handling is framework-aware because it uses `next/headers`.
- The signing secret falls back to the literal `"dev-secret-change-me"` when `APP_SECRET` is unset (line 12), and cookies are set with `secure: false` (lines 105, 116). Both settings are unsafe outside local development.
- The uniqueness check in `createUser` (lines 40-44) reads outside `mutateData` and writes later (lines 54-56), with an awaited bcrypt `hash` in between. Two concurrent registrations for the same email can both succeed. `astraupskill/05-PRACTICE.md` exercise 6 reproduces this with no install.
- `createUser` and `verifyPassword` return the full `User`, including `passwordHash`. The register and login routes pass it straight into the JSON response.

## Code Review Lens

- Are new auth-sensitive paths reusing these helpers instead of inventing their own?
- Does the change accidentally trust JWT contents without checking the stored session?
- Are error messages leaking too much information or too little?
- Does the change affect email normalization, password handling, or session invalidation?

## Common Change Scenarios

- Adding OAuth or another login method: inspect route handlers, session creation, and `getUserContext()`.
- Allowing multiple simultaneous sessions: inspect `createSession()` and any assumptions in logout behavior.
- Changing cookie security settings: inspect deployment/runtime assumptions as well as local development ergonomics.

## Suggested Exercises

- Trace how a cookie becomes a `User` object.
- Explain why the app stores sessions separately from the JWT.
- Identify one place where malformed input is treated defensively even after TypeScript typing.

## Observed Facts vs Inference

### Observed from code

- Passwords are hashed with `bcryptjs`.
- Sessions are persisted in app data and referenced from a signed JWT cookie.
- Protected routes and pages call helpers from this file.

### Inference / likely intent

- The author wanted revocable sessions without introducing a separate auth framework.
- The code is optimized for clarity and directness rather than a highly extensible auth system.
