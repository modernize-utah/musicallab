# Testing

Jest covers units and component behavior. Playwright covers the rendered site. Write the test before the code, as described in [development-rules.md](development-rules.md).

## Jest

```bash
npm test               # unit project, no external services
npm run test:coverage  # unit project with the coverage threshold
npm run test:db        # database project, needs TEST_DATABASE_URL
```

Config is `jest.config.ts` via `next/jest`, split into two projects. `unit` runs every `*.test.ts` and `*.test.tsx` next to its module. `db` runs `*.db.test.ts` against a real Postgres. `e2e/` is ignored.

The coverage threshold in `jest.config.ts` is the current baseline. Raise it when coverage rises; never lower it to make a branch pass.

Component and hook tests opt in to jsdom with a `/** @jest-environment jsdom */` docblock.

### Shared helpers in `src/test/`

| Helper | Use |
| --- | --- |
| `createTestApi(services, keys)` | The Hono API with every service faked. Pass only the services the routes under test call. |
| `call(api, path, { key, method, body })` | Sends a request. A plain body goes as JSON; the method defaults to POST when there is a body. |
| `DEFAULT_KEYS`, `TENANT_A`, `TENANT_B` | `wak_a` and `wak_b` are session users in two different tenants. `wak_staff` is platform staff. |
| `fake(name, methods)` | A service or repository whose unstubbed methods throw, naming the method. |
| `ownedBy(tenantId, result)` | A service method that answers one tenant and returns null to others, as RLS does. |
| `registerTools`, `callTool` | Registers the MCP tools for an actor and calls one. |
| `renderWithQuery`, `renderHookWithQuery`, `mockFetch` | React Query wrapper and a path-keyed `fetch` stub for components and hooks. |

Every new API or MCP test should call the route as two tenants: the owner gets the data, the other tenant gets a 404 or nothing.

Current coverage to copy:

| Test | Proves |
| --- | --- |
| `apply-scope.test.ts` | A query cannot name another tenant, and a slug lookup cannot select private columns |
| `authenticate.test.ts` | API keys and JWTs map to the tenant stored for that credential |
| `notes-service.test.ts` | A leaked row from another tenant is rejected |
| `create-api.test.ts` | Tenant A cannot read tenant B through Hono |
| `campaign-api.test.ts`, `ticket-api.test.ts` | Route validation, cents, and two-tenant isolation with `createTestApi` |
| `bff.test.ts` | `bffRoute` maps session, schema, and domain errors to 401, 400, 403, 404, and 503 |
| `mcp/tools/tools.test.ts` | Each MCP tool module passes the authenticated actor and leaks nothing across tenants |
| `brand.test.ts` | Unsafe CSS and low-contrast pairs are rejected |
| `blob-path.test.ts` | Object keys stay under the tenant prefix |
| `rls.test.ts` | The migration forces row-level security on every tenant table |
| `rls.db.test.ts` | Postgres itself hides, refuses, and protects rows across tenants |
| `common.test.tsx` | `FormField`, `ConfirmButton`, and `QueryState` behave and stay accessible |
| `hooks.test.tsx` | Domain hooks unwrap payloads and share query keys |

### Database tests

`npm run test:db` needs `TEST_DATABASE_URL` pointing at a disposable Postgres with the migrations applied. It skips when the variable is unset. It deliberately ignores `DATABASE_URL`, because `next/jest` loads `.env.local` and that points at the dev database. Each test switches to a role without `BYPASSRLS` and runs inside a transaction that is rolled back, so it leaves no rows behind and still exercises the policies when the connection is a superuser.

`prisma.config.ts` lets `.env.local` override the shell, so `npm run db:migrate` cannot target a local test database while `.env.local` exists. Apply `prisma/migrations/*/migration.sql` with `psql` instead, or run the CI job.

## Continuous integration

`.github/workflows/ci.yml` runs three jobs on every pull request and on pushes to `main`:

- **check**: lint, typecheck, and `npm run test:coverage`.
- **database**: Postgres 17, `npm run db:migrate`, then `npm run test:db`.
- **e2e**: Postgres 17 and Playwright in Chromium. Migrations run as the superuser; the app connects as an `app` role without `BYPASSRLS`, so the browser tests go through row-level security as production does. Upload specs need the `BLOB_READ_WRITE_TOKEN` repository secret.

## Playwright

```bash
npx playwright install chromium
npm run test:e2e
```

`playwright.config.ts` starts `npm run dev` unless a server is already running. Projects run in Desktop Chrome and Pixel 5.

Specs import `test` and `expect` from `e2e/fixtures.ts`, not from `@playwright/test`. The fixtures provide:

- `createSession(role)`: a signed-in member or staff user, deleted when the test ends. No spec needs a `finally` block.
- `applySession(session)`: signs the browser in as that user.
- `seed.sponsoredShow()` and `seed.listedShow()`: a show pitched, rated, greenlit, and sponsored, or taken all the way to a public catalog listing. Both leave the browser signed in as staff.
- `axe`: runs automatically. It checks each page before the test navigates away and the last page at the end, and fails the test on serious or critical issues. Call `axe.check()` to check mid-page, or `axe.skip()` with a reason in a comment.
- `main(page)`, `json(response)`, `ok(response)`, and `upload(page, path, fields, file)`.

The platform rating thresholds are global. `e2e/global.setup.ts` sets them once per run to `E2E_THRESHOLDS` in `e2e/thresholds.ts` (one five-star rating qualifies), and `e2e/global.teardown.ts` restores the previous values. A spec must not change them.

Add a spec when a change alters navigation, a form, or an empty state. Assert the behavior: submit, see the new item, follow the link. A screenshot is not the assertion.

## Typecheck and lint

```bash
npm run typecheck
npm run lint
```

Both should pass before a branch is shared.
