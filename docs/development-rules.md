# Development rules

## Test first

Write the failing test before the production code.

1. Add a Jest test that describes the new behavior, including the tenant that must not see the data.
2. Run `npm test` and confirm the new test fails for the reason you expect.
3. Implement the smallest change that makes it pass.
4. If the change is visible in the browser, add or extend a Playwright spec and run `npm run test:e2e`.

Do not merge a feature whose only coverage is a manual click.

## Build in layers

Finish each layer before the next one. A later layer may call the previous one. It does not reach around it.

1. **Schema.** Change `prisma/schema.prisma`, add a migration, and extend the row-level security policy. Every tenant-owned table has `tenant_id`, an index on it, `ENABLE ROW LEVEL SECURITY`, and `FORCE ROW LEVEL SECURITY`.
2. **Service.** Add a pure rule and a repository method. Unit-test the rule with a fake repository. Reject results whose `tenantId` does not match the actor. Business rules (who may upload, which slot accepts which file, enrollment) live here, not in a route. Add the request schema to the domain's `schemas.ts`.
3. **API and MCP.** Expose the service from a Hono `register*Routes` module and, when an agent should call it, from a `src/server/mcp/tools/<domain>.ts` module registered in `createMcpServer`. Both entry points receive an `Actor` from `authenticateRequest` and import the shared schema. Add a route test that uses two tenants.
4. **Backend for frontend.** Add `/api/bff/...` for the browser with `bffRoute` and the same schema and service. It does not accept an API key.
5. **Interface.** Add a hook in `src/hooks/use-<domain>.ts` with a key from `queryKeys`, then a view built from `src/components/common`. The view talks to the backend-for-frontend. Public pages stay Server Components. Signed-in views stay client components.

## Conventions

- A service exports a named `XService` type and takes its collaborators as arguments. Wire it in `src/server/composition`.
- Throw the error classes in `src/lib/errors.ts`. Do not build an error `Response` by hand in a route.
- Create ids with `createId` and hash tokens with `hashToken` from `src/server/ids.ts`. Read loose database values with `text` and `number` from `src/server/db/row.ts`.
- A server module that a client file must never import starts with `import "server-only"`. `src/lib` does not import `src/server`.

## Tenancy

- Never trust a tenant id from the client.
- Never call `findUnique`, `update`, `delete`, or `upsert` on a tenant model. Those operations cannot always carry an extra tenant filter. Use `findFirst`, `updateMany`, and `deleteMany` through `withScope`.
- A new table is not done until `src/server/tenancy/tables.ts`, `src/server/tenancy/scope/models.ts`, and the migration all include it. The row-level security test reads the migration.

## Dependencies

Add a package only when a layer needs it. Identity stays in Auth.js. Mail stays in Resend. Relational data stays in Postgres. Files stay in Blob. Do not add a second auth library or a second database client.

## Secrets

Commit `.env.example` with empty or obvious placeholder values. Do not commit `.env.local`, API keys, or database URLs. `NEXT_PUBLIC_` variables are visible in the browser. The app URL and the root domain belong there. `AUTH_SECRET` and `AUTH_RESEND_KEY` stay server-only.
