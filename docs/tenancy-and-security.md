# Tenancy and security

A tenant is one community, stored as a `tenants` row. Organizations are groups inside that community. A request is allowed to name exactly one tenant, and only after a credential has been checked.

## How a tenant id is chosen

| Caller | Source of the tenant |
| --- | --- |
| Browser | `UserProfile.activeTenantId` after a membership check |
| API key | SHA-256 hash of the token, then `api_keys.tenant_id` |

The body, query string, and `X-Tenant` style headers are not accepted. If a caller sends a tenant id and it does not match the credential, `applyScope` throws.

## Two filters

Application code runs inside `withScope`:

- The transaction sets one of `app.tenant_id`, `app.user_id`, `app.tenant_slug`, `app.api_key_hash`, `app.public_project_id`, or `app.public_token` with `set_config(..., true)` so the value dies at the end of the transaction.
- `applyScope` adds the matching `where` or overwrites `data.tenantId`.

Postgres then applies the policies in the initial migration. `FORCE ROW LEVEL SECURITY` includes the table owner, which is the role Prisma Postgres gives the app. A forgotten filter therefore returns nothing instead of every tenant.

Policies are permissive and OR together. That is why the API key policy is a separate `SELECT` policy that matches only the presented hash, and why the public brand path matches only the requested slug. Neither policy is a way to list all tenants.

## What each scope may touch

| Scope | Allowed work |
| --- | --- |
| `tenant` | Community staff work. Sets `app.tenant_id` only. |
| `user` | The signed-in person, including someone in no community. Sets `app.user_id` only. |
| `public-listed` | No longer serves a route. Public pitches and the catalog use their own scopes. |
| `public-token` | No longer serves a community project. Public programs and calendars use their own scopes. |
| `slug` | `findFirst` the tenant, and the query select is forced to brand fields. |
| `api-key` | `findFirst` an unrevoked key with that hash. |
| `provision` | `create` a tenant whose id matches the scope. |

`findUnique`, `update`, `delete`, and `upsert` are rejected. Use `findFirst`, `updateMany`, and `deleteMany`.

## API keys

`generateApiKey` returns a `wak_` token. Store `hash` and `prefix`. Show the raw token once, from `scripts/create-api-key.ts`. Lookup compares hashes. A revoked key has `revoked_at` set and no longer matches the lookup policy.

## Files

Object keys must start with `tenants/<tenantId>/`. `assertTenantBlobPath` rejects `..` and any other tenant prefix. Blob access is private. The browser never receives a store token. It posts the file to `/api/bff/files`, and the server writes the object and a `file_assets` row.

## Public brand

`acme.example.com` may read the brand columns for slug `acme`. The slug scope replaces `select`, so the query returns only those brand fields. Do not widen that select.

## Threats this does not solve

If application code sets `app.tenant_id` to the wrong but well-formed tenant, the database will obey it. Keep that assignment inside `withScope`, and keep `withScope` behind credential checks. Review any new raw SQL by hand. Raw SQL does not pass through `applyScope`.
