# Phase 26 — Zeffy

## Outcome

Campaign contributions, ticket orders, and final license fees that cost money are confirmed through Zeffy. The app never stores a card number. When Zeffy is not configured, staff can still paste a Zeffy reference, and the buyer sees that online checkout is unavailable.

## Depends on

- [Phase 12](12-fundraising.md), [phase 17](17-producer-license.md), and [phase 24](24-tickets-and-codes.md)
- Seats from [phase 25](25-seating-and-check-in.md) are held by the order Zeffy confirms. This phase does not change the seat rules.

## Decisions

- One adapter, `src/server/payments/zeffy.ts`, is the only module that knows Zeffy's HTTP shape. The rest of the app calls `createCheckout` and `parseWebhook`.
- `createCheckout` input is `{ purpose, amountCents, localId, returnUrl }`. `purpose` is `contribution`, `ticket_order`, or `license_fee`. The result is `{ url, reference }`. The local row stores `reference` and stays unpaid until confirmation.
- Confirmation sets the local status to paid and, for `license_fee`, runs the phase 17 copy that was waiting on `awaiting_payment`. For `contribution`, the row becomes `paid` and can count toward `openDemoCreation`. For `ticket_order`, the order becomes `paid` and check-in becomes allowed.
- The webhook route checks a shared secret header named in `.env.example` as `ZEFFY_WEBHOOK_SECRET`. A bad secret is 401 and writes nothing. The adapter returns a normalized `{ reference, purpose, localId, amountCents }` or throws. Tests use a fake adapter. The real HTTP call is a thin function behind the same interface, filled in when Zeffy's current API is confirmed. The phase is not blocked on inventing that JSON. The manual confirm path is part of the product until the webhook is verified against Zeffy's docs.
- Amounts must match. A webhook whose amount differs from the local row does not mark it paid.
- Staff reconciliation from phases 12 and 24 remains, and it records the same reference field. It is labeled as a manual Zeffy confirmation, not as a second processor.
- No Stripe, PayPal, or card form.

## Out of scope

- Refunds and partial payments.
- Storing Zeffy customer vault ids beyond the reference string.
- A marketplace of processors.

## Data

No new payment table. Use the reference and status columns already on `lab_contributions`, `prod_orders`, and `lab_licenses`.

Add `zeffy_reference` to `lab_licenses` if phase 17 did not. Phase 17 stored `amount_cents` and `status`. This phase adds the reference column in the migration if it is missing.

Webhook receipts, so a replay does not double-apply: `payment_events` with `id`, `tenant_id`, `provider` (`zeffy`), `reference` unique, `purpose`, `local_id`, `amount_cents`, `created_at`. Platform-tenant owned when the purpose is a contribution or a license. Producer-tenant owned when the purpose is a ticket. Use one table with `tenant_id` set to the tenant that owns the local row, and forced row-level security. Add it to `TENANT_TABLES`.

## Legacy

Do not add a payment column to legacy `projects`.

## Build order

### 1. Schema

Test first: a second event with the same reference is ignored, and a producer scope cannot read another producer's ticket payment events.

### 2. Service

`src/server/payments/payment-service.ts`.

- `startCheckout(actor, purpose, localId)` loads the row, checks it is unpaid, calls the adapter, and saves the reference.
- `confirm(reference, amountCents)` marks paid inside one transaction and performs the license copy when that is the purpose. It returns the existing result when `payment_events` already has the reference.
- `confirm` throws when the amount does not match.

The license copy must be idempotent if confirm retries after the copy succeeded and before the event row committed. Do the event insert and the status change and the copy in one transaction.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `POST` | `/api/v1/payments/checkout` | Body `{ purpose, localId }`. Returns `{ url, reference }`. |
| `POST` | `/api/v1/payments/zeffy/webhook` | Secret header. No session. |
| `POST` | `/api/v1/payments/confirm` | Staff. Body `{ reference, amountCents }`. |

MCP: `payment_start_checkout` for the actor's own contribution, order, or license. It does not take a raw card. `payment_confirm` is staff-only.

Route test: a webhook with the wrong secret returns 401. A matching webhook marks a ticket order paid. A mismatched amount leaves it awaiting payment. A second delivery does not create a second set of side effects. A final license in `awaiting_payment` gains `prod_scenes` only after confirm.

### 4. Backend for frontend

`POST /api/bff/payments/checkout` with the session. The browser then goes to `url`. The return page reads the local status and does not trust a query string that says paid. Status comes from the database. A failed payments-config load offers retry. Ticket buy, public or internal, creates an unpaid reservation; Zeffy or staff confirmation is what records payment. The webhook route stays on `/api/v1`.

### 5. Interface

The campaign package button, the ticket buy button, and the final-license accept button call checkout when `ZEFFY_API_KEY` or the adapter's configured flag is set, and show the manual-unavailable message when it is not. After return, the page polls or reloads the local status. Staff screens keep a reference field that calls confirm.

Playwright, with the fake adapter: start a ticket checkout, confirm through the staff field with the right amount, and see the order paid. Confirming the wrong amount leaves it unpaid.

## Tests to write first

- Amount mismatch does not mark paid.
- Replay of the same reference is a no-op.
- License confirm copies the script once.
- Contribution confirm increases the paid sum used by the campaign gate.
- Ticket confirm allows check-in.
- A buyer cannot call staff confirm.
- Producer scope isolates ticket payment events.
