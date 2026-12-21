# Phase 25 — Seating and check-in

## Outcome

A producer admin draws a seating chart with unique seat labels. A buyer can purchase several seats on one order and later assign those seats to other people. The door can check in one person with their QR code, or a whole group that arrives together with one group QR code.

## Depends on

- [Phase 24](24-tickets-and-codes.md)

## Decisions

- A chart belongs to a license. Seats have `label` unique on the chart, plus optional `section` and `row` stored separately so the label can still be the thing printed on the ticket (`Orchestra-A-12`). Two seats on one chart cannot share a label.
- An offer may require a chart. When it does, `createOrder` takes `seatIds` whose length equals the quantity. A seat already on an `awaiting_payment` or `paid` ticket cannot be taken. Cancelling the order releases the seats.
- Split: the buyer, or an admin, sets `assignee_name` and optional `assignee_email` on a ticket. That does not create an account. The ticket's individual QR token is rotated when the assignee changes, so a previous image stops working.
- Each ticket has `check_in_token_hash`. Each order has `group_token_hash` for the group QR. Tokens are shown once as a URL or a PNG generated in the app. Store only the hash. The PNG can be regenerated for the buyer while they are signed in, which means the raw token must be recoverable for the buyer or the PNG is stored in Blob. Store the PNG in Blob at `tenants/<producerTenantId>/tickets/<ticketId>.png` and keep the hash for lookup. Regenerating writes a new PNG and a new hash.
- Individual check-in sets that ticket `checked_in`. Group check-in sets every ticket on that order that is not yet checked in. A second check-in of the same ticket returns the existing state and does not fail, so a double scan is safe. The response lists what was just marked and what was already in, and names who arrived.
- The door defaults to single-ticket mode. Whole-order mode is explicit: the screen previews the party and confirms before any ticket is marked. A group token in single-ticket mode does not admit the whole party.
- Check-in requires a user with position `staff`, or `producer_admin`, or the tenant owner. Buyers cannot check themselves in by calling the API without that role. Knowing the token is enough for the door API only when the caller has that role. The token is not a public "I arrived" button.

## Out of scope

- A drag-and-drop chart editor with curved rows. This phase is a list of seats the admin enters or pastes, shown as a grid grouped by section and row. A graphical editor can replace the form later without changing the seat rows.
- Assigned entrance times.
- Zeffy. Unpaid orders can hold seats and cannot be checked in.

## Data

Producer-tenant owned, forced row-level security.

`prod_charts`: `id`, `tenant_id`, `license_id`, `name`.

`prod_seats`: `id`, `tenant_id`, `chart_id`, `section`, `row`, `label`. Unique `(chart_id, label)`.

Add to `prod_offers`: `chart_id` nullable.

Add to `prod_tickets`: `seat_id` nullable, `assignee_name` text, `assignee_email` text, `check_in_token_hash` text, `checked_in_at` nullable.

Add to `prod_orders`: `group_token_hash` text.

Add the new tables to `TENANT_TABLES`.

## Legacy

Do not encode seats into a `project_pages` document.

## Build order

### 1. Schema

Test first: two seats with the same label on one chart fail, and producer B cannot read producer A's seats.

### 2. Service

`src/server/tickets/seating-service.ts`.

- `addSeat`, `createOrder` extended to require seats when the offer has a chart.
- `assignTicket(actor, ticketId, { name, email })` is the buyer of that order or an admin.
- `checkIn(actor, token)` and `checkInGroup(actor, token)`.
- Pure function `applyCheckIn(tickets, mode)` used by both methods so the group rule is unit-tested without the database.

Checking in an order that is not `paid` fails.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `POST` | `/api/v1/productions/:licenseId/charts` | |
| `POST` | `/api/v1/charts/:chartId/seats` | Body `{ seats: [{ section, row, label }] }` |
| `POST` | `/api/v1/tickets/:ticketId/assignee` | |
| `POST` | `/api/v1/check-in` | Body `{ token, mode: "ticket" or "group" }` |

Order creation from phase 24 gains optional `seatIds`. MCP: `chart_add_seats`, `ticket_assign`, `ticket_check_in`.

Route test: a held seat cannot be sold on a second order. Group check-in marks three tickets and leaves a ticket from another order alone. A cast member receives 403 on check-in. Producer B receives 404.

### 4. Backend for frontend

Mirror the routes under `/api/bff`. The buy form, when the offer has a chart, shows the seats that are free and posts their ids. Session required for buying, assigning, and scanning.

### 5. Interface

The ticket admin page can add a chart and paste seat labels, with a preview of the seats that would be created. Duplicate or empty charts fail on the form. The buy page shows a seat list grouped by section and row for the chosen offer. Taken seats are named, not only dimmed. The buyer's order page lists tickets, lets them set an assignee name on each, and shows a group token plus one token per ticket. `/app/productions/[licenseId]/door` defaults to a single ticket, announces who arrived, and in whole-order mode lists the party before confirm.

Playwright: sell two seats on one order through the UI, mark the reservation paid on the payments tab, check in one named ticket, then preview and confirm the whole order.

## Tests to write first

- Duplicate labels fail.
- A seat on a pending order is not free.
- Unpaid orders cannot be checked in.
- Group check-in does not cross orders.
- A second scan does not error.
- Assignee rotation changes the hash.
- Producer scope isolates seats.
