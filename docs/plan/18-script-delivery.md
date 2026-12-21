# Phase 18 — Script delivery

## Outcome

A member of a licensed production can read one scene on a phone, download that scene, and place an order for physical scripts at the price in the terms. The print vendor is not chosen in this phase. The order is stored and marked ready for a vendor.

## Depends on

- [Phase 17](17-producer-license.md)

## Decisions

- The reader uses the copied `prod_*` rows. It shows one scene at a time, with interpolated names, in content order. Locations and the characters present are listed above the scene. Notes from the canonical snapshot (`prod_notes`) show in a section labeled Production notes. The layout is a single column and does not depend on a wide viewport.
- Download is one scene as a PDF generated on the server from that scene's rendered text, or as plain text if PDF generation is not already a dependency. Prefer PDF. Add a PDF library only in this phase, when the download exists. The file is produced in the request and is not a new canonical asset.
- A full-script download is the same generator over every scene. It is in scope because a company that prints its own copies needs it. It is still not print-on-demand.
- A physical order has a quantity, a delivery name and address, `unit_price_cents` copied from `lab_terms.license_price_cents` at order time, and status `requested`. Beta terms are 0, so a beta order is free and still recorded. The vendor id column is nullable and stays null. No phase in this plan names Lulu, Amazon, or another printer. A later change can fill `vendor` without rewriting the order.
- Any producer member may read and download. Placing a physical order requires the producer tenant owner or a member with role `producer_admin`. Phase 19 defines the richer company roles. Until then, the tenant owner role created in phase 17 may order, and a normal member may not.
- Void and `awaiting_payment` licenses cannot be read or ordered.

## Out of scope

- Choosing or calling a print API.
- Watermarks and DRM beyond the license check.
- Editing the script from the reader.

## Data

Producer-tenant owned.

`prod_script_orders`: `id`, `tenant_id`, `license_id`, `quantity`, `unit_price_cents`, `recipient_name`, `address` text, `status` (`requested`, `sent`, `cancelled`), `vendor` text nullable, `created_by`, `created_at`.

Forced row-level security. Add the table to `TENANT_TABLES`.

No new canonical tables.

## Legacy

Do not render `project_pages` for this reader.

## Build order

### 1. Schema

Test first: producer A cannot list producer B's orders, and a requested order does not require `vendor`.

### 2. Service

`src/server/productions/script-delivery-service.ts`.

- `readScene(actor, licenseId, sceneId)` returns the rendered scene or null when the license is not readable.
- `renderScenePdf` and `renderScriptPdf` return bytes.
- `orderScripts(actor, input)` checks the admin role, copies the unit price from the terms, and inserts `requested`.
- `cancelOrder` is the creator or an admin, and only while `requested`.

Price is read from the license's terms, not from the client body. A client-supplied price is ignored.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `GET` | `/api/v1/productions/:licenseId/scenes/:sceneId` | Rendered scene |
| `GET` | `/api/v1/productions/:licenseId/scenes/:sceneId/download` | PDF bytes |
| `GET` | `/api/v1/productions/:licenseId/script/download` | PDF bytes |
| `POST` | `/api/v1/productions/:licenseId/script-orders` | 201 |
| `POST` | `/api/v1/productions/:licenseId/script-orders/:orderId/cancel` | |

MCP: `production_read_scene`, `production_order_scripts`. Download bytes are not an MCP tool. Agents use `production_read_scene`.

Route test: a member without admin receives 403 on the order and 200 on the scene. A forged `unitPriceCents` in the body does not change the stored price. Producer B receives 404.

### 4. Backend for frontend

The same paths under `/api/bff`. The download route returns the PDF with a filename of the scene title. Session required. The mobile page can also be a Server Component that calls the service, which is a better fit for reading. Use a Server Component for `/app/productions/[licenseId]/scenes/[sceneId]` and the BFF for the order form, which is a client view.

### 5. Interface

The production home lists scenes under each act and offers Start reading, or Continue reading after a scene has been opened. The scene page keeps the script lines as the focus. Previous and next name the destination scene. Downloads name the PDF and whether the file is one scene or the full script. Production notes appear only when the scene has notes. At a viewport of 390 pixels wide the scene text is in one column and the controls are reachable. `/app/productions/[licenseId]/order-scripts` is the order form for admins. The form shows quantity, recipient, and a total from the unit price before submit. Success names the order id, quantity, total, and status. A failed submit keeps the draft. A requested order can be cancelled here. Earlier orders cannot be listed on this screen. A member who cannot order sees that explanation and a way back to the script.

Playwright: read a scene, follow Next, and place an order whose stored price matches the terms. Run the scene assertion at a narrow viewport.

## Tests to write first

- The stored unit price comes from the terms.
- A non-admin cannot order.
- A void license cannot be read.
- PDF or text output contains the interpolated character name and does not contain the raw token.
- Producer scope isolates orders.
