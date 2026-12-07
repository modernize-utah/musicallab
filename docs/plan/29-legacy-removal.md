# Phase 29 — Legacy removal

## Outcome

The community-project, casting-need, volunteer-proposal, guardian-link, and project-message paths are gone. New work uses lab projects and producer tenants. The public home and the docs describe Musical Lab. Tenant membership, sign-in, Blob, and row-level security stay.

## Depends on

- Phases 01 through 28, because each replacement outcome has to exist before its legacy path is deleted. Do not start this phase against a tree that only has the pitch flow.

## Decisions

- Remove legacy behavior in one phase, in this order: stop linking to it, delete the routes and services, then drop the tables in a migration. The migration is the last commit of the phase so a broken route is not still writing to a dropped table.
- After the drop, rename `lab_projects` to `projects` and the other `lab_` tables to names without the prefix only if the Prisma migration can do it without rewriting application code in the same pull request by accident. Prefer a follow-up rename. This phase may leave the `lab_` prefix in place and say so in [00-principles.md](00-principles.md), rather than renaming under time pressure. The principle file currently promises a rename. Update that sentence to match what this phase actually ships: either the rename happened, or it is explicitly deferred. Do not leave the principle and the schema in disagreement.
- Keep `tenants`, `memberships`, `api_keys`, auth tables, `user_profiles`, and the Blob helpers. Producer tenants still need them.
- Keep the notes walkthrough (`notes` table, `/app/notes`, `create-notes-server` registration style) only if [layers.md](../layers.md) still uses it as the layer example. Product navigation does not link to it. If removing it is cheaper than explaining it, move the layer example to pitches and delete the notes feature in this same phase. Pick one and update [layers.md](../layers.md), [api-and-mcp.md](../api-and-mcp.md), and [architecture.md](../architecture.md) so they describe the example that remains.
- Community creation in the UI is no longer how a musical starts. A producer tenant is created by accepting a license. Delete the "create a community, then publish a project" dashboard path. Keep an admin way to see tenants the user belongs to and to switch `activeTenantId`, because phase 17 depends on that switch.

## Out of scope

- Rewriting Musical Lab phases.
- Importing old community projects into lab projects. This template's legacy rows are not migrated. The migration drops them. If a deployed database has real legacy rows, stop and export them before the drop. The test database has none that this product needs.

## What to remove

Routes and screens:

- `src/app/projects/`
- `src/app/p/[token]/`
- `src/app/app/projects/`
- `src/app/app/apply/`
- `src/app/app/applications/`
- `src/app/app/inbox/`
- `src/app/app/guardian/`
- `src/app/app/invites/[token]/` when that invite is only the legacy community invite
- Views that exist only for those routes: project workspace, page editor, apply, applications, inbox, guardian, and the public project page

Services and API surface:

- `src/server/projects/project-service.ts` and `load-public.ts` (the legacy service, not the lab project service)
- `src/server/casting/`
- `src/server/content/`
- `src/server/messages/`
- Legacy routes on `src/server/api/create-api.ts` and matching MCP tools
- BFF routes under `src/app/api/bff/` that only serve those services
- Access helpers that only answer "can this community role create a legacy project," once nothing calls them

Tables, after the code is gone:

`projects`, `project_memberships`, `project_links`, `project_pages`, `project_events`, `project_needs`, `need_events`, `page_needs`, `volunteer_proposals`, `proposal_availability`, `project_messages`, `message_recipients`, `guardian_links`, `community_invites`.

Drop `project_id` and `proposal_id` on `file_assets` if nothing else references them. Remove the dropped names from `TENANT_TABLES` and `USER_TABLES`.

## Docs

Update the product description in:

- [README.md](../../README.md)
- [overview.md](../overview.md)
- [deployment.md](../deployment.md), including the production origin `https://musicallab.org`
- [authentication.md](../authentication.md), where it still says the product is only community invites and guardian notices
- The public Playwright spec that expects the old headline

[development-rules.md](../development-rules.md) and [tenancy-and-security.md](../tenancy-and-security.md) stay the engineering rules. Adjust examples that name only the deleted tables.

## Build order

This phase is mostly deletion. The same test-first rule applies to the behavior that must remain.

### 1. Schema

Write the migration last. Before that, a test lists the legacy tables and is expected to fail once they are dropped. The row-level security test reads the migrations, so the new migration must not leave policies on dropped tables.

### 2. Service

Delete legacy services. Run the existing suite and fix tests that imported them. Add one test that a lab project and a producer license still load.

### 3. API and MCP

Remove legacy routes and tools. A route test requests `/api/v1/notes` only if notes remain. A request to a removed project path returns 404.

### 4. Backend for frontend

Remove the legacy BFF routes. `/api/bff/platform/me` and `/api/bff/lab-projects` still require a session.

### 5. Interface

The home page is the Musical Lab page from phase 01, with no legacy headline and no community-first dashboard. `/app` links to pitches, lab projects, catalog, and productions. Visiting `/projects` is a 404.

Playwright: the home page names Musical Lab and does not offer "create a community" as the first step. A signed-in member still opens a pitch list.

## Tests to write first

- The home page contract: Musical Lab is the heading, and the old community headline is absent.
- A removed legacy API path returns 404.
- Creating a pitch and reading it still works after the deletion.
- Switching the active tenant between the platform and a producer still works.
- `TENANT_TABLES` matches the migration after the drop.
