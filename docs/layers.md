# Layers

Every resource follows the same path. Credits on a lab project are a small, complete example.

## 1. Schema

`prisma/schema.prisma` defines the model. After a schema change:

```bash
npm run db:migrate:dev
```

Then update the forced row-level security section in that new migration and add the model to `src/server/tenancy/scope/models.ts`. See [tenancy-and-security.md](tenancy-and-security.md).

## 2. Service

`src/server/script/credit-service.ts` takes a repository and the script access gate. Tests pass a fake repository, including one that leaks another tenant's row.

`src/server/script/schemas.ts` holds `creditCreate` and `creditUpdate`. Every entry point validates with these, so a field means the same thing everywhere.

## 3. API and MCP

`src/server/api/credit-routes.ts` registers the Hono routes. Routes do not catch errors; `app.onError` maps them.

`src/server/mcp/tools/script.ts` registers the MCP tools with the same schema fields and returns results through `toolResult`. The tools close over the actor that was authenticated for that request.

## 4. Backend for frontend

`src/app/api/bff/lab-projects/[id]/credits/route.ts`:

```ts
export const POST = bffRoute({
  body: creditCreate,
  notFound: "Project was not found",
  run: async ({ actor, params, body }) => {
    const credit = await getCreditService().create(actor, params.id, body);
    return credit && Response.json({ credit }, { status: 201 });
  },
});
```

`bffRoute` checks the session first (401), then parses the body (400), then runs the handler. A `null` result becomes a 404 with the `notFound` message. Pass `tenant: true` when the route needs an active organization (409 without one). Multipart routes read the body with `readUploadForm` and store files with `src/server/files/blob-store.ts`.

## 5. Interface

| Path | Role |
| --- | --- |
| `src/lib/api.ts` | `apiFetch`, the one client for `/api/bff` |
| `src/lib/query-keys.ts` | Query key factory |
| `src/hooks/use-<domain>.ts` | React Query hooks |
| `src/components/common` | Page, form, state, and confirmation building blocks |
| `src/components/views` | Screens |
| `src/app/app` | Signed-in workspace |

A view does not import `src/server`. A hook does not import Prisma. A Server Component does not call React Query.
