# Phase 24 — Tickets and codes

## Outcome

A producer admin creates ticket offers for performances, attaches a referral code to a company member, and creates discount codes. A buyer can start an order with those codes. Paid orders show on a leaderboard of sellers. Taking the card payment is phase 26. This phase records the order and can mark it paid only as a staff reconciliation, the same way campaign pledges work before Zeffy is connected.

## Depends on

- [Phase 21](21-schedule.md) so an offer can point at a performance event
- Money rules in [00-principles.md](00-principles.md)

## Decisions

- An offer belongs to one license and optionally to one `prod_events` row of kind `opening`, `performance`, or `closing`. It has a name, a price in cents, and a quantity. Quantity is the number of tickets, not seats, and it is a static limit. The desk shows Limit, Remaining, Held, and Sold. Held is issued tickets on `awaiting_payment` orders. Sold is issued tickets on `paid` orders. Remaining is the limit minus held and sold. Do not label the static cap as live inventory. Seats arrive in phase 25. Selling past quantity fails.
- A referral code belongs to exactly one user who is assigned to the license. The code string is unique per license, chosen by an admin, stored in uppercase. It credits that member when the order is paid.
- A discount code belongs to the license, not to a person. It is either `amount_cents` off or `percent` off, never both. Percent is an integer 1 through 100. It cannot drive the total below 0.
- An order has a buyer user id when they are signed in, an optional referral code id, an optional discount code id, `subtotal_cents`, `discount_cents`, `total_cents`, and status `awaiting_payment` or `paid` or `cancelled`. Totals are computed in the service. Client-supplied totals are ignored.
- One order may contain many tickets. In this phase each ticket is one unit of an offer, with no seat and no assignee. Phase 25 adds both. A group buying several tickets is one order with `quantity` greater than 1.
- `recordPaid` is staff-or-admin and exists so the leaderboard can be tested before phase 26. The buyer-facing button says the charge will go through Zeffy. It creates `awaiting_payment` and does not pretend the order is paid.
- Public `/productions/[licenseId]/tickets` and internal `/app/productions/[licenseId]/buy` are two labelled flows. Public buy is general admission. Internal buy is reserved seats when the offer has a chart. Both create an unpaid reservation (`awaiting_payment`) that holds inventory or seats. Payment is a later Zeffy or staff step.
- The leaderboard sums `paid` ticket counts by referral-code owner. Orders with no referral code are omitted. Discount codes do not get a leaderboard.

## Out of scope

- Seat maps, splitting a group, and QR check-in. Phase 25.
- The Zeffy redirect. Phase 26.
- Refunds.

## Data

Producer-tenant owned, forced row-level security.

`prod_offers`: `id`, `tenant_id`, `license_id`, `event_id` nullable, `name`, `price_cents`, `quantity`, `created_at`.

`prod_referral_codes`: `id`, `tenant_id`, `license_id`, `user_id`, `code`, `created_at`. Unique `(license_id, code)`.

`prod_discount_codes`: `id`, `tenant_id`, `license_id`, `code`, `amount_cents` nullable, `percent` nullable, `created_at`. Unique `(license_id, code)`.

`prod_orders`: `id`, `tenant_id`, `license_id`, `buyer_user_id` nullable, `referral_code_id` nullable, `discount_code_id` nullable, `subtotal_cents`, `discount_cents`, `total_cents`, `status`, `zeffy_reference` text default empty, `created_at`.

`prod_tickets`: `id`, `tenant_id`, `order_id`, `offer_id`, `status` (`issued` or `void`), `created_at`. One row per seat-equivalent. Phase 25 adds assignee and seat columns rather than a new ticket table.

Add the tables to `TENANT_TABLES`.

## Legacy

Do not store ticket sales in `project_events`.

## Build order

### 1. Schema

Test first: producer A cannot read producer B's orders, and a discount row with both amount and percent is rejected.

### 2. Service

`src/server/tickets/ticket-service.ts`.

- `createOffer`, `createReferralCode`, `createDiscountCode`.
- `quote(offerId, quantity, discountCode)` is pure given the offer and the code.
- `createOrder(actor, input)` writes the order and the ticket rows in one transaction, status `awaiting_payment`, and fails when the remaining quantity is too small. Remaining quantity counts `issued` tickets on orders that are `awaiting_payment` or `paid`, so a pending order holds inventory.
- `cancel` voids the tickets and sets the order `cancelled` while it is `awaiting_payment`.
- `recordPaid(actor, orderId, reference)` requires admin or platform staff.
- `leaderboard(licenseId)` returns members ordered by paid ticket count.

Referral codes must point at a user assigned on that license.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `POST` | `/api/v1/productions/:licenseId/offers` | |
| `POST` | `/api/v1/productions/:licenseId/referral-codes` | |
| `POST` | `/api/v1/productions/:licenseId/discount-codes` | |
| `POST` | `/api/v1/productions/:licenseId/orders` | |
| `POST` | `/api/v1/orders/:orderId/cancel` | |
| `POST` | `/api/v1/orders/:orderId/paid` | Admin reconciliation |
| `GET` | `/api/v1/productions/:licenseId/ticket-leaderboard` | |

MCP: `ticket_offer_create`, `ticket_order_create`, `ticket_leaderboard`.

Route test: a 10% code on a 1000-cent offer with quantity 2 stores total 1800. A cast member receives 403 on creating an offer and 201 on creating an order. A code from another license returns 400. Producer B receives 404.

### 4. Backend for frontend

Admin routes and `POST /api/bff/productions/:licenseId/orders` under the session. The public buy page is a Server Component for the offer list and a client form for the order. Public buyers must sign in before ordering in this phase, so the buyer id is known when they are a member. A signed-in platform member who is not in the company may still buy. They do not need a production assignment.

### 5. Interface

`/app/productions/[licenseId]/tickets` lets an admin add offers, assign a referral code to a member, add a discount code, and see the leaderboard. `/productions/[licenseId]/tickets` is the public buy page: pick an offer, enter a referral code and a discount code, see the computed total, and place an order that stays unpaid. The copy says payment goes through Zeffy in the next step.

Playwright: create an offer and a referral code, place an order as another user, mark it paid through the admin reconciliation, and see that member at the top of the leaderboard.

## Tests to write first

- Client-supplied totals do not stick.
- Percent and amount together fail.
- Inventory counts pending and paid tickets.
- A referral code for a user outside the production fails.
- The leaderboard ignores unpaid orders.
- Producer scope isolates orders.
