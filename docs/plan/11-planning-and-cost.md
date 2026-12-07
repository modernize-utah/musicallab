# Phase 11 — Planning and cost

## Outcome

The project manager writes a roadmap of milestones, records what the owner will do and what Musical Lab will cover, and builds a cost estimate from staff, volunteers, and paid professionals. The project home shows the estimate and the cash the campaign will have to raise. The project stays in Planning until phase 12 records that funds and providers are in place.

## Depends on

- [Phase 05](05-sponsored-project-and-roles.md)
- Script phases are not required to enter numbers. The roadmap may name scenes and songs when they exist.

## Decisions

- Only the project manager edits the roadmap, the needs, and the cost lines. The owner can read them. Staff can read every project and can edit if they are the project manager or if they are acting as staff. A collaborator cannot change a cost.
- A need has a category: `performance`, `writing`, `music`, `design`, or `other`. Performance covers singers, actors, dancers, musicians, and directing. Writing covers lyrics and book. Music covers composing, arranging, and producing tracks. Design covers logo, book design, branding, and marketing. The category list is fixed. The title inside the need is free text, so "dance captain" is a performance need.
- Each need has a fulfillment: `owner`, `lab_staff`, `volunteer`, or `paid`. Owner-fulfilled work has a cash cost of 0. Paid work has a quantity, a unit, and a fair-market rate in cents. Lab staff and volunteer lines record hours and a rate so the plan shows imputed value, and they add to the cash goal only when `counts_as_cash` is true. Paid lines always count as cash.
- The cash goal is the sum of lines where `counts_as_cash` is true, computed in the service, not stored as the only source. A stored `cash_goal_cents` on the plan is updated in the same transaction as the line change so the campaign in phase 12 can read one number. The service test compares the column to the sum.
- Providers are platform users with a skill profile: a list of skill tags, a short availability note, and an optional hourly rate in cents. The project manager may point a line at a user. Pointing a paid, staff, or volunteer line at a user creates or keeps a `service_provider` role on the project. Removing the last line for that user removes that role and no other role.
- Milestones have a title, a position, a target date, and a status of `pending` or `reached`. The milestone that opens demo creation is the single row with `kind = funding`. The project manager cannot mark it reached in this phase. Phase 12 does.

## Out of scope

- Collecting money. Phase 12.
- Checking providers against a calendar. Availability is a text note in this phase.
- Contracts or invoices.

## Data

Platform-tenant owned, forced row-level security.

`lab_skill_profiles`: `user_id` primary key, `tenant_id`, `skills` text array, `availability` text, `hourly_rate_cents` integer nullable. One profile per platform user. The row is still tenant-scoped to the platform tenant.

`lab_needs`: `id`, `tenant_id`, `project_id`, `category`, `title`, `description`, `fulfillment`, `quantity` numeric, `unit` text, `rate_cents` integer, `counts_as_cash` boolean, `provider_user_id` nullable, `created_at`.

`lab_milestones`: `id`, `tenant_id`, `project_id`, `kind` (`general` or `funding`), `title`, `position`, `target_on` date nullable, `status` (`pending` or `reached`), `created_at`.

`lab_plans`: `id`, `tenant_id`, `project_id` unique, `summary` text, `cash_goal_cents` integer, `updated_at`. Created on the first write.

At most one `funding` milestone per project.

## Legacy

Do not reuse `project_needs` or `project_events`. The word "need" in this phase is a cost line for making the musical, not a casting slot.

## Build order

### 1. Schema

Test first: a producer scope returns no `lab_needs`, and a second funding milestone is rejected.

Add the tables to `TENANT_TABLES`.

### 2. Service

`src/server/planning/plan-service.ts`.

- `savePlan`, `addNeed`, `updateNeed`, `deleteNeed`, `addMilestone`, `reorderMilestones`.
- `setSkillProfile(actor, input)` lets a platform member edit their own profile. Staff may edit any.
- `cashGoal(lines)` is a pure function.
- Assigning a provider inserts `lab_project_roles` with `service_provider` if missing. Unassigning removes it only when no remaining line cites that user.
- `markFundingReached` is not exported yet. The repository method can exist and the service throws if a non-campaign caller uses it. Phase 12 is the caller.

A collaborator calling `addNeed` throws. The owner calling `addNeed` throws.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `GET`, `PUT` | `/api/v1/lab-projects/:id/plan` | |
| `POST` | `/api/v1/lab-projects/:id/needs` | |
| `PATCH`, `DELETE` | `/api/v1/lab-projects/:id/needs/:needId` | |
| `POST` | `/api/v1/lab-projects/:id/milestones` | |
| `PUT` | `/api/v1/me/skills` | The caller's skill profile |

MCP: `lab_plan_get`, `lab_need_create`, `lab_skill_profile_set`.

Route test: the owner receives 403 on create need and 200 on get plan. A project manager in another tenant receives 404. Cash goal on a mix of owner, volunteer, and paid lines matches the pure function.

### 4. Backend for frontend

The same routes under `/api/bff`, plus `PUT /api/bff/me/skills`. Session required.

### 5. Interface

`/app/lab-projects/[id]/plan` shows the summary, milestones, and needs, with the cash goal called out. The project manager sees forms. The owner sees the same numbers without the forms. `/app/profile` gains skills, availability, and an optional hourly rate.

Playwright: the project manager adds an owner-fulfilled writing need and a paid arranging need, and the page shows a cash goal equal to the arranging line only.

## Tests to write first

- Owner fulfillment never adds cash, even if `counts_as_cash` is sent true. The service forces it false.
- Paid lines always count as cash.
- Volunteer lines count only when `counts_as_cash` is true.
- A second funding milestone fails.
- Assigning a provider creates the role. Deleting that user's only line removes the role and leaves a collaborator role in place if they had one.
- Producer scope returns no plan rows.
