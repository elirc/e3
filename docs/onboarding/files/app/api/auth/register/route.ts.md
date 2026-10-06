# `app/api/auth/register/route.ts`

## What This File Is For

This file is the HTTP entry point for user registration and initial workspace creation. It is an API route.

## Why This File Matters

It is a compact example of the project’s preferred route style:

- validate input at the edge
- call domain services
- compose a response
- keep business logic out of the route body

It also shows that “register” in this product means more than creating a login.

## Key Exports / Main Units

- `POST(request)`: validates registration input, creates the user, bootstraps the org/project, creates a session, sets the cookie, and returns the initial working state.
- `schema`: the `zod` contract for the request body.

## How It Works

The route:

1. parses JSON request body
2. validates it with `schema`
3. calls `createUser()`
4. calls `createOrganizationAndProject()`
5. creates and signs a session
6. sets the session cookie
7. returns user, organization, project, and tokens

This route is intentionally orchestration-focused. Most real logic lives in `lib/server/auth.ts` and `lib/server/bootstrap.ts`.

## How It Connects To Other Files

- Calls `lib/server/auth.ts` for user and session behavior.
- Calls `lib/server/bootstrap.ts` for project setup behavior.
- Returns data the dashboard later uses.

## Important Design Choices

- Validation is local and explicit, so downstream code can assume a cleaner input shape.
- Bootstrapping happens as part of registration, which makes the user immediately productive.
- Session creation is part of the same route, reducing friction after signup.

## Things A Junior Dev Should Notice

- The route does not manually write to storage. That is handled by domain services.
- The returned token data is sensitive and product-significant. Changes here affect onboarding UX and integration setup.
- There is no explicit transaction across user creation and bootstrap. In a larger system, partial-failure behavior would matter more.
- `schema.parse` (line 18) throws a `ZodError` on bad input. `fail()` in `lib/server/http.ts` maps only `ApiError`, so an invalid email or short password returns **500 `internal_error`**, not 400.
- The response's `user` (line 35) is the stored record, **including `passwordHash`**.

## Code Review Lens

- Is the request schema still aligned with the UI?
- Are auth and bootstrap responsibilities staying separate?
- What happens if one domain call succeeds and a later one fails?
- Is the response returning only what the client actually needs?

## Common Change Scenarios

- Adding onboarding fields such as company size or plan: inspect both the route schema and the bootstrap workflow.
- Adding invitation acceptance during registration: inspect auth, organization membership, and invite lifecycle code.
- Changing the response shape: inspect register UI and any post-register redirect assumptions.

## Suggested Exercises

- Trace which records are created because of one successful registration request.
- Explain why this route is thin even though it triggers many side effects.
- Propose one failure case that is not explicitly handled as a typed `ApiError`.

## Observed Facts vs Inference

### Observed from code

- The route validates email, password, name, organization name, and project name.
- It creates a session and sets a cookie before returning.

### Inference / likely intent

- The route is designed to make the first successful interaction feel complete: sign up once, then land in a usable workspace.
