# Phase 01 — Platform and personas

## Outcome

A signed-in person lands in Musical Lab without creating a community. Their home names them as a member. A platform staff member sees a staff home. Nobody reaches the new product by picking a legacy community first.

## Depends on

- [00-principles.md](00-principles.md)

## Decisions

- Add `kind` to `tenants`: `platform` or `producer`. Exactly one row has `kind = platform`. The migration creates it with slug `musical-lab` and name `Musical Lab` if no platform row exists.
- The first successful sign-in ensures a `memberships` row on the platform tenant with role `member`, and sets `UserProfile.activeTenantId` to that tenant when the profile has no active tenant.
- Staff is a membership role `staff` on the platform tenant. Granting it is a service used by an existing platform staff member or by a `wak_` key for the platform tenant. The product does not offer a public "become staff" button.
- Producer tenants are not created in this phase. The `kind` column exists so later phases can insert `producer` rows.
- The signed-in shell title and the public home name are Musical Lab. The public home states that Musical Lab is a nonprofit subsidiary of Modernize Utah and points at `https://modernizeutah.org`.
- `NEXT_PUBLIC_ROOT_DOMAIN` for this product is `musicallab.org`. Document that in `.env.example` without putting a secret there.

## Out of scope

- Pitches, projects, and catalog entries.
- Creating a producer tenant.
- Removing the legacy community screens. They stay reachable by their current URLs and disappear from the new home.

## Data

`tenants.kind` is `text`, not null, default `producer` for any row the migration cannot prove is the platform. The seeded Musical Lab row is `platform`.

No new table. Platform membership reuses `memberships`. Role values used by this phase are `member` and `staff`.

The platform tenant is tenant-owned data. Policies stay as they are for `tenants` and `memberships`, plus a public read that can select the platform name, slug, and description and nothing else. Do not widen that select.

## Legacy

Do not add Musical Lab behavior to `organizations`, `projects`, or community invites. Do not require `canCreateProject` for the new home.

## Build order

### 1. Schema

Test first: a repository scoped to a producer tenant does not return the platform tenant's memberships, and a public brand read cannot return membership rows.

Add `kind`. Seed the platform tenant in the migration. Register nothing new in `TENANT_TABLES` unless a new table appears. Extend the row-level security section of the new migration so `kind` does not bypass `FORCE ROW LEVEL SECURITY`.

### 2. Service

`src/server/platform/platform-service.ts`.

- `ensureMember(actor)` creates the platform membership and returns `{ role }`.
- `grantStaff(actor, userId)` requires the actor to be platform staff or a platform API key.
- `requireStaff(actor)` throws when the role is not `staff`.

Reject a membership whose `tenantId` is not the platform tenant. A second call to `ensureMember` does not duplicate the row and does not downgrade `staff` to `member`.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `GET` | `/api/v1/platform/me` | `{ role, tenantKind }` for the credential |
| `POST` | `/api/v1/platform/staff` | `{ userId }` grants staff. Status 201. |

MCP tools: `platform_me`, `platform_grant_staff`. Both close over the actor. `platform_grant_staff` takes `userId` and no tenant id.

Route test: a producer API key receives 403 on `platform_grant_staff` and does not see platform memberships. A missing credential receives 401.

### 4. Backend for frontend

`GET /api/bff/platform/me` calls `auth()`, then `ensureMember`, then returns the role. It returns 401 when nobody is signed in. It does not accept an API key.

### 5. Interface

- Public home (`src/app/page.tsx`) is a Server Component named Musical Lab, with the subsidiary sentence and two descriptions: Creator and Producer. No community-creation form on that page.
- `/app` shows the member home or the staff home from `GET /api/bff/platform/me`.
- Staff home has a named region "Staff" so a test can tell the roles apart. It does not yet list pitches.

Playwright: a signed-in member sees Musical Lab and does not see the Staff region. A staff session sees it.

## Tests to write first

- `ensureMember` is idempotent and never removes staff.
- `grantStaff` from a non-staff actor fails.
- A producer-scoped query returns no platform membership.
