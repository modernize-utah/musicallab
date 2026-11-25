# Architecture

```text
src/app/(public pages, /app, /api, /mcp)
src/components/ui          shadcn primitives
src/components/layout      shells
src/components/views       screens
src/hooks                  React Query hooks
src/stores                 Zustand
src/lib                    shared pure helpers, including brand checks
src/server/tenancy         tenant id checks and query scoping
src/server/auth            credentials, Auth.js session mapping
src/server/notes           note service
src/server/api             Hono app
src/server/mcp             MCP tools
src/server/db              Prisma, transactions, repositories
prisma/schema.prisma
prisma/migrations
```

## Rendering

Cache Components are on. The home page is a Server Component. The tenant brand, which depends on the request host, sits inside `Suspense` so the rest of the page can stay static.

`/app` is a client workspace:

- `src/app/app/layout.tsx` checks the Auth.js session on the server and redirects when it is missing.
- The pages render client views.
- Those views call `/api/bff` with React Query. They do not query Prisma.

## Services

`createNotesService` is the only way notes are listed or created. Hono, MCP, and the backend-for-frontend all call it with an `Actor`. The actor's tenant id comes from a verified credential, never from a query string or body field.

## Data

Prisma talks to Neon through the WebSocket adapter. Every repository call runs inside `withScope`, which:

1. Opens a transaction.
2. Sets a transaction-local Postgres setting such as `app.tenant_id`.
3. Rewrites the query so the tenant filter cannot be omitted.

Row-level security is enabled and forced, including for the table owner. A query that forgets the setting returns no rows.

## Proxy

`src/proxy.ts` looks for the Auth.js session cookie and redirects unsigned visitors away from `/app`. It does not query the database. The app layout and each `/api/bff` handler call `auth()`. `/api/v1` and `/mcp` authenticate the `wak_` API key themselves.
