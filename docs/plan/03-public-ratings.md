# Phase 03 — Public ratings

## Outcome

A signed-in platform member rates a published pitch from 1 to 5. The public page shows the unique count and the average, and the author's pitch shows progress toward the sponsorship minimums. A visitor who is not signed in can read the pitch and cannot rate it.

## Depends on

- [Phase 02](02-pitch.md)
- Sponsorship math in [00-principles.md](00-principles.md)

## Decisions

- One row per pitch and user. Submitting again updates that user's score. The unique count does not increase.
- Scores are integers from 1 through 5. Anything else is a validation error.
- The average displayed to people is one decimal. Eligibility math does not use that decimal. It uses `score_sum > minimum_average * rating_count`, with `minimum_average` stored as an integer star threshold. Default threshold is 4, so the sum must be greater than `4 * count`.
- Defaults live on the platform tenant: `pitch_min_ratings` default 100, `pitch_min_average` default 4. Staff can update them. This phase shows the numbers. It does not greenlight or sponsor.
- A rater cannot rate their own pitch. Staff rating in phase 04 is a different table and is not inserted here.
- Unpublishing a pitch hides the summary with the pitch. Rows stay.

## Out of scope

- Written reviews. Vetting comments start in phase 14.
- Staff scores, terms checks, and eligibility as a sponsorship action.
- Anonymous ratings.

## Data

`pitch_ratings` is platform-tenant owned, with forced row-level security.

| Column | Notes |
| --- | --- |
| `id` | |
| `tenant_id` | |
| `pitch_id` | |
| `user_id` | |
| `score` | Integer 1–5 |
| `created_at`, `updated_at` | |

Unique on `(pitch_id, user_id)`.

Add to `tenants`: `pitch_min_ratings` integer not null default 100, `pitch_min_average` integer not null default 4.

The public pitch read joins an aggregate. The aggregate is computed in the service from the rating rows the public scope is allowed to read for published pitches. A public policy on `pitch_ratings` allows `select` of `pitch_id` and `score` only, and only where the parent pitch is published. It does not expose `user_id`.

## Legacy

Do not store ratings on `projects` or in `notes`.

## Build order

### 1. Schema

Test first: user A's rating is not returned to a producer tenant, and the public aggregate for a draft is empty even if rows exist.

Add `pitch_ratings` to `TENANT_TABLES`.

### 2. Service

`src/server/pitches/rating-service.ts`.

- `rate(actor, pitchId, score)` requires a platform member, a published pitch, and an actor who is not the owner.
- `summary(pitchId)` returns `{ count, scoreSum, averageDisplay, eligibleCount, eligibleAverage }`. `eligibleCount` is `count >= pitch_min_ratings`. `eligibleAverage` is the integer comparison above. Both false on an empty set.
- `updateThresholds(actor, { minRatings, minAverage })` requires platform staff. `minRatings` is at least 1. `minAverage` is 1 through 5.

A second `rate` from the same user updates `score` and `updated_at`.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `PUT` | `/api/v1/pitches/:id/rating` | Body `{ score }`. Upsert. |
| `GET` | `/api/v1/pitches/:id/rating-summary` | The summary. Published pitches are readable without a credential. |
| `PUT` | `/api/v1/platform/rating-thresholds` | Staff updates the two settings. |

MCP: `pitch_rate`, `pitch_rating_summary`. `pitch_rate` takes `pitchId` and `score`.

Route test: two members rate the same pitch and the count is 2. One member rates twice and the count stays 1 and the sum changes. The owner receives 400. A producer key receives 403.

### 4. Backend for frontend

`PUT /api/bff/pitches/:id/rating` with `{ score }`. Session required. 401 without a session.

The public page loads the summary on the server through the service, not through the browser calling `/api/v1`.

### 5. Interface

On `/pitches/[slug]`, a signed-in member who is not the author sees five rating buttons and the current count and average. A signed-out visitor sees the count and average and a sign-in link. The author sees the count, the average, and the two gates as met or not met, with the current thresholds in the sentence (for example, "100 unique ratings" and "average over 4").

`/app/pitches/[id]` shows the same progress for a published pitch.

Playwright: member B rates a published pitch, the public page shows count 1, and member B's second rating replaces the score.

## Tests to write first

- Scores outside 1–5 fail.
- The owner cannot rate.
- Twenty scores of 4 are not `eligibleAverage`. One extra point across the set is.
- Ninety-nine ratings above 4 are not `eligibleCount` when the minimum is 100.
- A producer-scoped list of `pitch_ratings` is empty.
