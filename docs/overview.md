# Overview

Musical Lab is the product in this repository. Creators pitch musicals on the platform tenant. A producer accepts a license and works in a separate tenant. The public site is https://musicallab.org.

## What is already decided

| Concern | Choice |
| --- | --- |
| Host | Vercel |
| Web app | Next.js, React, TypeScript |
| Public pages | Server Components |
| Signed-in pages | Client components that read the backend-for-frontend with React Query |
| Client UI state | Zustand |
| External HTTP API | Hono, mounted at `/api/v1` |
| Agent tools | MCP Streamable HTTP at `/mcp` |
| Database | Prisma Postgres through Prisma |
| Files | Vercel Blob, private, prefixed by tenant |
| UI | Tailwind CSS, shadcn/ui, Lucide |
| Auth for people | Auth.js with Modernize Utah sign-in |
| Auth for API and MCP | `wak_` API key |
| Tests | Jest for units, Playwright plus axe for the browser |

## Request paths

People using the site:

1. Auth.js session cookie.
2. The layout checks the session and redirects when it is missing.
3. Browser code calls `/api/bff/*`, and those handlers check the session again.
4. The route reads the active tenant from the profile, after a membership check, and calls a service.

External clients:

1. `X-Api-Key: wak_...` or `Authorization: Bearer wak_...`.
2. `/api/v1` or `/mcp` resolves that credential to a tenant.
3. The same services used by the web app handle the call.

The browser does not call `/api/v1`. External clients do not use the session cookie.

## Where to read next

- [setup.md](setup.md) — install, link Vercel, connect Prisma Postgres, Resend, and Blob
- [development-rules.md](development-rules.md) — TDD and the order of work
- [layers.md](layers.md) — what each folder is allowed to do
- [tenancy-and-security.md](tenancy-and-security.md) — tenant isolation
- [authentication.md](authentication.md) — sign-in methods and machine credentials
- [api-and-mcp.md](api-and-mcp.md) — Hono and MCP
- [frontend.md](frontend.md) — rendering, data, and layout
- [theming.md](theming.md) — light, dark, and tenant brand
- [accessibility.md](accessibility.md) — the accessibility bar
- [testing.md](testing.md) — Jest and Playwright
- [deployment.md](deployment.md) — Vercel
