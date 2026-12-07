# Phase 04 — Staff greenlight

## Outcome

Platform staff open a queue of published pitches, record a staff score, mark terms-of-service compliance, and greenlight or reject the pitch. The pitch page shows whether it is eligible for sponsorship. This phase does not create the lab project.

## Depends on

- [Phase 03](03-public-ratings.md)
- Gates in [00-principles.md](00-principles.md)

## Decisions

- One current decision per pitch. Saving again updates that row and appends a `staff_decision_events` row with the previous values. The queue shows the current row.
- Decision is `greenlit` or `rejected`. A new published pitch has no decision row, which the queue shows as waiting.
- `tos_compliant` is an explicit staff boolean. The software does not infer it from the pitch text.
- Staff `score` is an integer 1–5 stored only on the decision. It is not written to `pitch_ratings` and does not change the public average.
- Eligibility is a pure function `sponsorshipEligible(summary, decision, thresholds)` that is true only when the public count gate, the public average gate, `decision = greenlit`, and `tos_compliant` are all true. A rejected pitch is ineligible even when the public gates pass. A greenlit pitch with `tos_compliant` false is ineligible.
- The author sees the current decision and the four gates. They do not see other staff-only notes. `comment` on the decision is visible to staff and to the author.
- A rejected author can keep editing the published pitch. A new staff save replaces the decision. Public ratings are left as they are.

## Out of scope

- Creating `lab_projects`, assigning a project manager, or inviting roles. That is phase 05.
- A terms-of-service document editor. The check records that staff applied the current terms. Hosting the terms text can be a static public page in this phase if it is a single markdown or TSX page, not a CMS.

## Data

Platform-tenant owned, forced row-level security.

`staff_decisions`

| Column | Notes |
| --- | --- |
| `id` | |
| `tenant_id` | |
| `pitch_id` | Unique |
| `staff_user_id` | Last editor |
| `score` | Integer 1–5 |
| `decision` | `greenlit` or `rejected` |
| `tos_compliant` | Boolean |
| `comment` | Text, default empty |
| `updated_at` | |

`staff_decision_events`

| Column | Notes |
| --- | --- |
| `id` | |
| `tenant_id` | |
| `pitch_id` | |
| `staff_user_id` | |
| `score`, `decision`, `tos_compliant`, `comment` | The values after that save |
| `created_at` | |

No public policy on these tables. The author reads the current decision through the service, which checks `owner_user_id`. The public pitch page does not show the staff score or the decision.

## Legacy

Do not record the decision as a `notes` row or a project status on the legacy `projects` table.

## Build order

### 1. Schema

Test first: a producer tenant reads neither table, and a public scope reads neither table.

Add both tables to `TENANT_TABLES`.

### 2. Service

`src/server/pitches/staff-decision-service.ts`.

- `save(actor, pitchId, input)` requires `requireStaff`. The pitch must be published.
- `getForStaff(actor, pitchId)` and `listQueue(actor)` require staff. The queue returns published pitches with their summary and current decision, including pitches that have no decision yet.
- `getForOwner(actor, pitchId)` returns the current decision to the owner and to staff, and null to anyone else.
- `sponsorshipEligible` is a pure function in `src/server/pitches/eligibility.ts` with unit tests and no database.

Saving writes the current row and an event in one transaction.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `GET` | `/api/v1/staff/pitches` | Queue. Staff only. |
| `PUT` | `/api/v1/staff/pitches/:id/decision` | Body `{ score, decision, tosCompliant, comment }`. |
| `GET` | `/api/v1/staff/pitches/:id` | Summary, decision, and `eligible` boolean. |

MCP: `staff_pitch_queue`, `staff_pitch_decide`. `staff_pitch_decide` takes the pitch id and the four fields. No tenant id.

Route test: a member key receives 403 on the queue. A staff key greenlights a pitch that already passes the public gates and the get route returns `eligible: true`. The same pitch with `tosCompliant: false` returns `eligible: false`. A producer key receives no rows.

### 4. Backend for frontend

| Route | Use |
| --- | --- |
| `GET /api/bff/staff/pitches` | Queue |
| `PUT /api/bff/staff/pitches/:id/decision` | Save |
| `GET /api/bff/pitches/:id/eligibility` | Owner or staff. Returns the four booleans and `eligible`. |

Each handler uses `auth()`. Non-staff receive 403 on the staff routes, not 404, so the shell can hide them. 401 with no session.

### 5. Interface

- `/app/staff/pitches` is the queue. Each row shows title, public count, public average, decision, terms mark, and eligible or blocked.
- `/app/staff/pitches/[id]` saves the score, decision, terms checkbox, and comment.
- The author view on `/app/pitches/[id]` lists the four gates and the decision word. It omits the staff score.
- The public pitch page stays free of staff fields.

Playwright, with a staff session and thresholds lowered only through the service in the test setup: greenlight with terms checked shows Eligible. Reject shows Blocked.

The Playwright setup may call the staff service to set `pitch_min_ratings` to 1 so the test does not insert 100 ratings. The production default stays 100.

## Tests to write first

- `sponsorshipEligible` is false when any one of the four gates is false, including an average that is exactly 4.
- A member cannot `save`.
- The second save appends an event and leaves a single current row.
- Staff score does not change `pitch_ratings` count or sum.
- Producer scope and public scope return no `staff_decisions`.
