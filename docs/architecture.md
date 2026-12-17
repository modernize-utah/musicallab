# Architecture

```text
src/app/                      public pages, /app, /api/bff, /api/v1, /mcp
src/components/ui             shadcn primitives
src/components/common         page, form, state, and action building blocks
src/components/layout         shells
src/components/views          screens
src/hooks                     React Query hooks, one module per domain
src/lib                       shared pure helpers: errors, api client, query keys, brand checks
src/server/<domain>           services, one folder per domain (pitches, script, productions, tickets, ...)
src/server/<domain>/schemas   zod request schemas shared by BFF, Hono, and MCP
src/server/composition        wires services to repositories (platform, lab, productions)
src/server/bff.ts             bffRoute: session, body parsing, and error mapping for /api/bff
src/server/http.ts            maps error classes to HTTP statuses
src/server/api                Hono app, one register*Routes module per domain
src/server/mcp                MCP server, one tools/<domain>.ts module per domain
src/server/tenancy            tenant id checks and query scoping (scope/ holds one handler per mode)
src/server/auth               credentials, Auth.js session mapping
src/server/db                 Prisma, transactions, repositories, row helpers
prisma/schema.prisma
prisma/migrations
```

## Rendering

Cache Components are on. The home page is a Server Component. The tenant brand, which depends on the request host, sits inside `Suspense` so the rest of the page can stay static.

`/app` is a client workspace:

- `src/app/app/layout.tsx` checks the Auth.js session on the server and redirects when it is missing.
- The pages render client views.
- Those views call `/api/bff` with React Query through `apiFetch`. They do not query Prisma.

## Services

A service is the only way its data is read or changed. Hono, MCP, and the backend-for-frontend all call the same service with an `Actor`. The actor's tenant id comes from a verified credential, never from a query string or body field.

Each service:

- exports a named `XService` type and a `createXService(repository, deps)` factory;
- receives its collaborators (other services, email, file storage, `isStaff`) as arguments, so tests pass fakes;
- returns `null` when the caller cannot see the row, and throws `ValidationError`, `TenantScopeError`, `NotFoundError`, or `UnavailableError` from `src/lib/errors.ts` otherwise.

`src/server/composition` is the only place that connects services to repositories. `getServiceDeps()` builds the full set for the Hono API and the MCP server.

## Errors

Every entry point maps errors the same way through `errorStatus` in `src/server/http.ts`:

| Error | Status |
| --- | --- |
| `ValidationError` | 400 |
| `TenantScopeError` | 403 |
| `NotFoundError` | 404 |
| `UnavailableError` | 503 |

Hono registers it once with `app.onError(apiErrorHandler)`. BFF routes get it from `bffRoute`. Anything else is a 500 and is logged.

## Data

Prisma talks to Postgres through the `pg` driver. Every repository call runs inside `withScope`, which:

1. Opens a transaction.
2. Sets a transaction-local Postgres setting such as `app.tenant_id`.
3. Rewrites the query through `applyScope` so the tenant filter cannot be omitted.

Row-level security is enabled and forced, including for the table owner. A query that forgets the setting returns no rows.

Modules that must never reach the browser start with `import "server-only"`.

## Proxy

`src/proxy.ts` looks for the Auth.js session cookie and redirects unsigned visitors away from `/app`. It does not query the database. The app layout and each `/api/bff` handler check the session. `/api/v1` and `/mcp` authenticate the `wak_` API key themselves.
