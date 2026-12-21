# Phase 12 — Fundraising

## Outcome

The project manager publishes a campaign whose goal is the plan's cash total. They offer packages built only from Musical Lab's perk types. A visitor can open the campaign page. When the recorded funds meet the goal and the project manager confirms the service providers, the project enters Demo creation.

## Depends on

- [Phase 11](11-planning-and-cost.md)
- Payments are references only until [phase 26](26-zeffy.md)

## Decisions

- The owner does not create packages, edit perks, or publish the campaign. The project manager does. Staff who are not the project manager can read and cannot publish.
- Perk types are fixed: `sponsorship_productions`, `tickets`, `early_demos`, `cast_recording`, `backstage`, `qa_session`. A package has a name, a price in cents, an inventory count, and one or more perk grants. A grant is a perk type plus a quantity (for example, tickets for 4, or sponsorship of 1 production). The project manager cannot add a free-text perk.
- The public page explains that Musical Lab, not the project owner, runs the fundraiser, and that Musical Lab is a nonprofit subsidiary of Modernize Utah.
- A contribution row records the giver user id when they are signed in, the package id, the amount, and `zeffy_reference` defaulting to empty. Status is `pledged` until phase 26 sets `paid`. The funding gate counts `paid` rows only. Until phase 26 exists, a staff-only action `recordPaid` may set `paid` and a reference string so this phase can be tested and so a manual Zeffy reconciliation works. The project manager does not use `recordPaid` in the product UI after phase 26 ships. This phase's UI may include it, labeled as a staff reconciliation, because the adapter is not here yet.
- `providers_confirmed` is a boolean the project manager sets on the campaign after the need lines that are not owner-fulfilled have a `provider_user_id`. The service refuses the confirmation when any such line lacks a provider.
- `openDemoCreation` runs when `paid_sum >= cash_goal_cents` and `providers_confirmed` is true. It sets `lab_milestones.status` to `reached` on the funding milestone and sets `lab_projects.workflow_phase` to `demo_creation`. Catalog status stays `in_development`. Calling it early throws and changes nothing.
- The goal shown on the page is read from `lab_plans.cash_goal_cents` at publish time and copied onto the campaign so a later plan edit does not silently move a public goal. Republishing copies the current plan goal and is allowed only before the first paid contribution.
- The public page and the staff desk show one total, labeled Money received. It is the sum of `paid` contributions. Pledged rows are listed separately and are not part of that total.

## Out of scope

- The Zeffy checkout session. Phase 26.
- Ticket delivery for the ticket perk. The perk is a grant recorded on the contribution. Redeeming it is a later production concern, not this phase.
- The owner designing rewards.

## Data

Platform-tenant owned, forced row-level security.

`lab_campaigns`: `id`, `tenant_id`, `project_id` unique, `goal_cents`, `story` text, `status` (`draft` or `published`), `providers_confirmed` boolean, `published_at`.

`lab_packages`: `id`, `tenant_id`, `campaign_id`, `name`, `price_cents`, `inventory`, `position`.

`lab_package_perks`: `id`, `tenant_id`, `package_id`, `perk_type`, `quantity`. Unique `(package_id, perk_type)`.

`lab_contributions`: `id`, `tenant_id`, `campaign_id`, `package_id`, `user_id` nullable, `amount_cents`, `status` (`pledged` or `paid`), `zeffy_reference` text default empty, `created_at`.

Public scope may read a published campaign, its packages, and its perks. It may read the sum of paid amounts and not the giver ids.

## Legacy

Do not store the campaign in `project_pages`.

## Build order

### 1. Schema

Test first: a draft campaign is invisible to the public scope, and a producer tenant receives no contribution rows.

Add the tables to `TENANT_TABLES`.

### 2. Service

`src/server/fundraising/campaign-service.ts`.

- Package and perk edits.
- `publish` copies the plan cash goal and rejects an empty package list.
- `recordPaid(actor, contributionId, reference)` requires staff.
- `confirmProviders(actor, projectId)` requires the project manager and complete provider assignments.
- `openDemoCreation(actor, projectId)` checks both gates, then updates the milestone and the workflow phase together.
- Inventory: `recordPaid` fails when paid count for the package is already at inventory.

Perk types outside the fixed list fail.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `GET`, `PUT` | `/api/v1/lab-projects/:id/campaign` | |
| `POST` | `/api/v1/lab-projects/:id/campaign/packages` | |
| `POST` | `/api/v1/lab-projects/:id/campaign/publish` | |
| `POST` | `/api/v1/lab-projects/:id/campaign/confirm-providers` | |
| `POST` | `/api/v1/lab-projects/:id/campaign/open-demo` | |
| `POST` | `/api/v1/staff/contributions/:id/paid` | Body `{ reference }` |
| `GET` | `/api/v1/campaigns/:slug` | Public. No credential. |

MCP: `lab_campaign_publish`, `lab_package_create`, `lab_campaign_open_demo`.

Route test: the owner receives 403 on publish. `open-demo` before the cash gate returns 400 and leaves `workflow_phase` at `planning`. A perk type `dinner_with_the_cast` returns 400.

### 4. Backend for frontend

Project-manager routes under `/api/bff/lab-projects/:id/campaign`. The public page is a Server Component and does not use the BFF. Staff reconciliation is `POST /api/bff/staff/contributions/:id/paid`.

### 5. Interface

`/app/lab-projects/[id]/campaign` lets the project manager write the story, add packages from the perk list, publish, confirm providers, and open demo creation when the button is enabled. The button stays disabled until both gates pass.

`/campaigns/[slug]` shows the story, the packages, the goal, and the paid total. It states that checkout arrives through Zeffy and, until phase 26, does not pretend to charge a card. A signed-in member may create a `pledged` contribution from a package so the staff reconciliation has a row to mark. Label that action Pledge, not Pay.

Playwright: publish a package made of two ticket perks, mark a contribution paid as staff, confirm providers on a plan whose non-owner lines have providers, open demo creation, and see the project phase change.

## Tests to write first

- A perk type outside the list fails.
- The owner cannot publish.
- `openDemoCreation` with providers confirmed and paid sum short of the goal writes nothing.
- `openDemoCreation` with both gates updates the funding milestone and the workflow phase together.
- `confirmProviders` fails while a volunteer line has no provider.
- Public scope hides a draft and hides giver ids.
- Producer scope returns no contributions.
