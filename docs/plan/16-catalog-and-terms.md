# Phase 16 — Catalog and terms

## Outcome

The owner and the project manager publish terms for a frozen project version and can mark the project publicly available. A school can browse Beta and Final shows that are public, read the price and the restrictions, and cannot yet receive a script. Licensing is phase 17.

## Depends on

- [Phase 10](10-versions.md) and [phase 15](15-beta-materials.md)

## Decisions

- Terms belong to one project version, not to the working head. The version must be frozen. Creating terms does not by itself snapshot. The project manager snapshots first, then attaches terms to that version id.
- `kind` is `beta` or `final`. Beta terms have `license_price_cents` of 0. The service forces 0. Final terms require a price of 0 or more. Restrictions are a text field the project manager writes: what the producer must credit, whether they may record, how many performances, and similar limits.
- Beta terms also store `min_productions` and `max_productions` for how many beta companies this version will accept. Both are integers. `max_productions` is at least 1 and at least `min_productions`. The owner and the project manager edit these together: either may save, and the row records both `owner_confirmed` and `pm_confirmed`. A terms row is usable for licensing only when both are true. Phase 17 enforces that.
- `public_available` on the lab project is set by the owner or the project manager. The catalog lists a project only when that flag is true and `catalog_status` is `beta` or `final` and a confirmed terms row exists for the latest frozen version of that kind. Being Vetted and In Development never appear in the producer catalog, even if the flag is on.
- The catalog card shows title, status, a short summary taken from the pitch premise, the terms kind, the license price, and the restrictions. It does not show the script.
- One current terms row per version. Replacing it clears both confirmation flags.

## Out of scope

- Accepting terms or copying the script. Phase 17.
- Taking payment for a final license. The price is displayed. Phase 26 can collect it through Zeffy when a license fee is charged. This phase does not create a checkout. A beta license is free.
- Editing catalog status by hand. Status still changes only when a workflow phase changes.

## Data

Platform-tenant owned, forced row-level security.

`lab_terms`

| Column | Notes |
| --- | --- |
| `id` | |
| `tenant_id`, `project_id`, `version_id` | `version_id` unique |
| `kind` | `beta` or `final` |
| `license_price_cents` | 0 for beta |
| `restrictions` | Text |
| `min_productions`, `max_productions` | Required for beta. Null for final. |
| `owner_confirmed`, `pm_confirmed` | Booleans |
| `updated_at` | |

Public catalog scope may read confirmed terms for projects that are public and `beta` or `final`. The select is the card fields plus `version_id`. It does not include internal notes.

## Legacy

Do not mark a legacy `projects.status` as the catalog.

## Build order

### 1. Schema

Test first: an unconfirmed terms row is hidden from the public catalog scope, and a producer tenant does not receive the platform's unpublished projects.

Add `lab_terms` to `TENANT_TABLES`.

### 2. Service

`src/server/catalog/catalog-service.ts`.

- `saveTerms(actor, versionId, input)` requires owner or project manager, requires a frozen version, forces the beta price to 0, and clears confirmations.
- `confirmTerms(actor, termsId)` sets the caller's flag.
- `setPublic(actor, projectId, value)` requires owner or project manager.
- `listCatalog()` returns the public cards with no actor, using the public scope.
- `getCatalog(slug)` returns one card or null.

A project in `demo_vetting` can have `public_available` true and still be absent from `listCatalog`.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `PUT` | `/api/v1/lab-projects/:id/versions/:versionId/terms` | |
| `POST` | `/api/v1/lab-projects/:id/terms/:termsId/confirm` | |
| `PUT` | `/api/v1/lab-projects/:id/public` | Body `{ publicAvailable }` |
| `GET` | `/api/v1/catalog` | No credential |
| `GET` | `/api/v1/catalog/:slug` | No credential |

MCP: `lab_terms_save`, `lab_catalog_list`. `lab_catalog_list` takes no tenant id and returns only public cards.

Route test: beta terms with a non-zero price are stored as 0. A project with status `in_development` is absent from `GET /catalog`. Two credentials cannot see each other's draft terms.

### 4. Backend for frontend

Terms and the public flag go through `/api/bff` with a session. The catalog pages are Server Components and call `listCatalog` on the server. They do not use the BFF.

### 5. Interface

`/app/lab-projects/[id]/terms` edits terms for a chosen frozen version and shows the two confirmation marks. A control marks the project publicly available.

`/catalog` lists the cards. `/catalog/[slug]` shows restrictions, price, and status. The page says the next step is to request a license, and the control can be present and disabled until phase 17, or absent. Prefer absent, so this phase does not advertise a button that fails.

Playwright: confirm beta terms as both roles, mark the project public, and see it on `/catalog`. A second project left non-public is absent.

## Tests to write first

- Unconfirmed terms do not list.
- `in_development` does not list even when public.
- Beta price is forced to 0.
- `max_productions` below `min_productions` fails.
- Final terms without a price fail. A price of 0 is allowed.
- Producer scope returns no unconfirmed terms, and the public select does not include `restrictions` drafts.
