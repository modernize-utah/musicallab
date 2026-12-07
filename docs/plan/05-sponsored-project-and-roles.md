# Phase 05 — Sponsored project and roles

## Outcome

Staff turn an eligible pitch into a lab project, assign a project manager, and the pitch author becomes the owner. The owner and the project manager invite collaborators, voters, and commenters. The project home shows the people and the workflow phase Planning.

## Depends on

- [Phase 04](04-staff-greenlight.md)
- Role table in [00-principles.md](00-principles.md)

## Decisions

- `sponsor(actor, pitchId, projectManagerUserId)` requires staff and `sponsorshipEligible`. It creates one `lab_projects` row and the owner and project-manager role rows in the same transaction. A second call for the same pitch returns the existing project and does not change the project manager.
- The project manager user must already be platform staff. Assigning a member fails.
- The workflow phase starts at `planning`. Catalog status starts at `in_development`. `public_available` starts false. Title and slug copy from the pitch. The pitch stays published so its public page can link to the project once the project is public. Until then the public pitch page gains a single line, "Sponsored by Musical Lab," and no project workspace link for visitors.
- Only staff may replace the project manager. The owner role cannot be removed or duplicated.
- Invites use email, a role of `collaborator`, `voter`, or `commenter`, and a single-use hashed token that expires in 14 days. Accepting requires a signed-in user whose email matches. The invite does not grant a producer tenant.
- `service_provider` is a legal role value and cannot be invited in this phase. Phase 11 assigns it.
- Changing workflow phase is not an action in this phase. Later phases move it.

## Out of scope

- Script rows, costs, campaigns, and assets.
- Producer tenants.
- Editing the pitch after sponsorship beyond what phase 02 already allows. Sponsorship does not freeze the pitch text. The script, once it exists, is the canonical work. The pitch remains the public proposal page.

## Data

Platform-tenant owned, forced row-level security. No public policy yet. Phase 16 adds the public catalog read.

`lab_projects`

| Column | Notes |
| --- | --- |
| `id` | `lab_` prefix on the id |
| `tenant_id` | Platform |
| `pitch_id` | Unique |
| `title`, `slug` | From the pitch. Slug unique among lab projects. |
| `workflow_phase` | `planning` |
| `catalog_status` | `in_development` |
| `public_available` | Boolean, default false |
| `created_at` | |

`lab_project_roles`

| Column | Notes |
| --- | --- |
| `id` | |
| `tenant_id` | |
| `project_id` | |
| `user_id` | |
| `role` | `owner`, `project_manager`, `collaborator`, `voter`, `commenter`, `service_provider` |
| `created_at` | |

Unique on `(project_id, user_id, role)`. A person may hold more than one role. The owner row is the pitch's `owner_user_id`.

`lab_project_invites`

| Column | Notes |
| --- | --- |
| `id` | |
| `tenant_id` | |
| `project_id` | |
| `email` | |
| `role` | collaborator, voter, or commenter |
| `token_hash` | Unique |
| `expires_at` | |
| `accepted_at` | Null until accepted |
| `created_at` | |

Store the hash only. Show the raw token once in the invite URL.

## Legacy

Do not insert a legacy `projects` row or a `project_memberships` row when sponsoring. The names are close. Tests should query `lab_projects` and assert the legacy `projects` count is unchanged.

## Build order

### 1. Schema

Test first: producer scope returns no `lab_projects`, and a platform member who has no role on the project cannot list another member's project.

Add the three tables to `TENANT_TABLES`.

### 2. Service

`src/server/projects/lab-project-service.ts`. The legacy project service stays. New code does not call it.

- `sponsor(actor, pitchId, projectManagerUserId)` as decided above.
- `list(actor)` returns projects where the actor has a role, and all projects when the actor is staff.
- `get(actor, projectId)` returns null when the actor has no role and is not staff.
- `invite(actor, projectId, email, role)` requires owner or project manager.
- `acceptInvite(actor, token)` checks the hash, expiry, and email, then inserts the role.
- `replaceProjectManager(actor, projectId, userId)` requires staff, requires the new user to be staff, and replaces the previous `project_manager` row in one transaction. The previous manager loses that role and keeps any other role they have.

`sponsor` on an ineligible pitch throws a validation error and writes nothing.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `POST` | `/api/v1/staff/pitches/:id/sponsor` | Body `{ projectManagerUserId }`. 201 and `{ project }`. |
| `GET` | `/api/v1/lab-projects` | The caller's projects. |
| `GET` | `/api/v1/lab-projects/:id` | Project and roles. |
| `POST` | `/api/v1/lab-projects/:id/invites` | Body `{ email, role }`. |
| `POST` | `/api/v1/lab-projects/invites/accept` | Body `{ token }`. |
| `PUT` | `/api/v1/staff/lab-projects/:id/project-manager` | Body `{ userId }`. |

MCP: `lab_project_sponsor`, `lab_project_list`, `lab_project_invite`, `lab_project_get`. No tenant id.

Route test: sponsoring an ineligible pitch returns 400 and creates no row. A collaborator on project A receives 404 for project B. Two credentials, two tenants, no leakage. Accepting an expired token returns 400.

### 4. Backend for frontend

| Route | Use |
| --- | --- |
| `POST /api/bff/staff/pitches/:id/sponsor` | Staff action |
| `GET /api/bff/lab-projects` | List |
| `GET /api/bff/lab-projects/:id` | Home payload |
| `POST /api/bff/lab-projects/:id/invites` | Create invite |
| `POST /api/bff/lab-projects/invites/accept` | Accept |

Mail the invite link with Resend, the same way community invites are mailed today. The link is `/app/lab-projects/invites/[token]`. If Resend is not configured, the handler still creates the invite and the response includes the path so local development can open it. Do not put the token in a log line.

### 5. Interface

- The staff pitch screen gains Sponsor when `eligible` is true, with a control that chooses a staff user as project manager.
- `/app/lab-projects` lists projects the person belongs to.
- `/app/lab-projects/[id]` shows the title, workflow phase Planning, catalog status In Development, and the people with their roles. Owner and project manager see the invite form for collaborator, voter, and commenter.
- `/app/lab-projects/invites/[token]` accepts the invite and opens the project.

Playwright: with thresholds lowered in the test setup, a staff user sponsors an eligible pitch and the author sees themselves as owner and the chosen person as project manager. The legacy projects list is unchanged.

## Tests to write first

- Ineligible pitches do not create a project.
- The project manager must be staff.
- A second sponsor call returns the same id.
- Owner cannot be deleted by `invite` or by replacing the manager.
- A member with no role cannot `get` the project.
- Producer scope returns no lab project rows.
- Accepting an invite with the wrong email fails.
