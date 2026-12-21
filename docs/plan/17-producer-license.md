# Phase 17 — Producer license

## Outcome

A school or company accepts the terms of a public Beta or Final version. Musical Lab creates a producer tenant if they do not already have one, and copies that frozen version into the tenant. The company can open the production and read the copied script. They cannot edit it, and they cannot read the canonical project.

## Depends on

- [Phase 16](16-catalog-and-terms.md)

## Decisions

- The accepter must be a signed-in platform member. They name the company. If they already administer a producer tenant, they may license into that tenant. Otherwise the service creates a tenant with `kind = producer`, a membership, and an owner role for them.
- Accepting records `lab_licenses` on the platform tenant: producer tenant id, version id, terms id, accepter, and `accepted_at`. The copy itself is rows in the producer tenant.
- The copy is the snap tree from phase 10, written into producer-owned tables `prod_acts`, `prod_scenes`, `prod_contents`, `prod_songs`, `prod_characters`, `prod_ensembles`, `prod_locations`, the presence and singer joins, `prod_credits`, `prod_notes`, and `prod_assets`. Asset rows point at the same Blob pathnames. Reading those objects requires a license check in the asset route, because the bytes still live under the platform tenant prefix. The route allows the read when a license row ties this producer tenant to that version. It does not allow listing the platform project.
- Copied rows store `license_id` and `source_id`. Updates and deletes of `prod_*` script rows throw. The producer adds their own notes in phase 19 and later, in different tables.
- Beta: the service counts licenses for that version and refuses a new one when the count would exceed `max_productions`. It allows licenses before `min_productions` is reached. Phase 28 is what waits for the minimum. This phase only enforces the maximum.
- Final: each acceptance is allowed. The price is stored on the license as `amount_cents`. Status is `accepted` for a beta license. For a final license with a price above 0, status is `awaiting_payment` and the copy is not written until phase 26 marks it paid. A final price of 0 copies immediately. This phase's tests cover the free path and the awaiting-payment path. The awaiting-payment license has no `prod_*` rows.
- Terms must be confirmed by both the owner and the project manager, and the project must be publicly available, and the catalog status must match the terms kind (`beta` terms require catalog status `beta`, `final` terms require `final`).
- The copied script renders with `interpolateScript` and the copied names.
- Accepting the terms is the commitment. The catalog list and the show page show the restrictions and the price. A beta price of 0 cents is shown as free. The show page also shows the company field. A signed-out visitor is sent to sign in and returned to the same show. There is no separate request-a-license step.

## Out of scope

- Ordering paper scripts, auditions, and tickets.
- Changing the canonical musical from inside the producer tenant.
- Charging the final fee. The license waits. Phase 26 completes it.

## Data

`lab_licenses` is platform-tenant owned: `id`, `tenant_id` (platform), `producer_tenant_id`, `project_id`, `version_id`, `terms_id`, `accepted_by`, `amount_cents`, `status` (`accepted`, `awaiting_payment`, `void`), `created_at`. Index on `producer_tenant_id`.

`prod_*` tables are producer-tenant owned. Every row has `tenant_id` equal to the producer, plus `license_id`. Forced row-level security uses the producer tenant id. A platform credential does not get those rows unless the actor is staff and the service explicitly opens a staff read. Staff support read is in scope: `requireStaff` may list licenses and open a production read-only. Implement that as a service method that sets the producer scope only after the staff check, and test that a normal platform member cannot.

Add every new table to `TENANT_TABLES`.

## Legacy

Do not create a legacy `projects` row for the production. The production is the license plus the `prod_*` copy.

## Build order

### 1. Schema

Test first: producer A cannot read producer B's `prod_scenes`, and a platform member who is not staff cannot read them either. A canonical `lab_scenes` query under the producer scope returns nothing.

### 2. Service

`src/server/license/license-service.ts`.

- `accept(actor, { slug, companyName, producerTenantId? })` checks catalog visibility, confirmations, and the beta maximum, then inserts the license and, when payment is not required, copies the snap tree in one transaction.
- `getProduction(actor, licenseId)` returns the copied tree for a member of that producer tenant.
- Writes to `prod_scenes` and the other copy tables throw `ValidationError`.
- `void` is staff-only and does not delete the copy in this phase. It sets status `void` and `getProduction` then returns null. Keep the rows for an audit. A later phase may define deletion.

Copy uses the snap tables as the source. It does not read the working head.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `POST` | `/api/v1/catalog/:slug/licenses` | Body `{ companyName, producerTenantId? }`. 201. |
| `GET` | `/api/v1/productions` | Licenses for the active producer tenant |
| `GET` | `/api/v1/productions/:licenseId/script` | The copied tree |

MCP: `catalog_license_accept`, `production_get_script`. The tool uses the actor's tenant. It does not take a tenant id argument. When the actor has both a platform membership and a producer membership, the API uses the active tenant from the profile, the same way the app already chooses an active community. Document that `activeTenantId` may now be a producer tenant. Phase 01's `ensureMember` must not overwrite a chosen producer tenant. Add that regression test here if phase 01's service would reset it: `ensureMember` only fills `activeTenantId` when it is null.

Route test: the max-productions plus one acceptance returns 400 and creates no `prod_scenes`. A final price above 0 returns `awaiting_payment` and creates no `prod_scenes`. Producer B's key cannot `GET` producer A's script.

### 4. Backend for frontend

`POST /api/bff/catalog/:slug/licenses`, `GET /api/bff/productions`, `GET /api/bff/productions/:licenseId/script`. Session required. Switching the active tenant reuses `POST /api/bff/communities/active` only if that route already switches any membership. If it is hard-coded to legacy community language, add `POST /api/bff/tenants/active` that performs the same membership check and prefer it from the new UI. Do not trust a tenant id that the user does not belong to.

### 5. Interface

`/catalog/[slug]` gains Accept terms, with the company name and the restrictions shown before the submit button. `/app/productions` lists the company's licenses. `/app/productions/[licenseId]` reads the copied script, names interpolated, with no edit controls.

Playwright: accept a free beta license, open the production, and see a character name from the snapshot. A second user who is not in that tenant receives 404 for the script.

## Tests to write first

- Accepting copies snap names, not later renames on the head.
- The copy rejects an update.
- Beta maximum blocks the next license.
- Final with a positive price does not copy.
- Producer A cannot read producer B.
- A platform member who is not staff cannot read `prod_scenes`.
- `ensureMember` does not replace an active producer tenant.
