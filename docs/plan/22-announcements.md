# Phase 22 — Announcements

## Outcome

Producer staff send an announcement to people by position, by cast, by character, by scene, by song, or by a family link such as the guardians of a child. Every recipient gets the in-app copy. Email and SMS go only to people who opted in. Members can turn on reminders before an event. They cannot turn off in-app notices.

## Depends on

- [Phase 19](19-production-people-and-minors.md), [phase 20](20-auditions.md), and [phase 21](21-schedule.md)

## Decisions

- An audience is a structured filter, not a hand-typed user list. Fields, all optional and combined with AND: `positions` (staff, cast, volunteer, parent, crew), `castId`, `characterId`, `sceneId`, `songId`, `relationship` (`guardians_of` plus a user id, or `siblings_of` plus a user id). At least one field is required so a message cannot silently go to nobody by accident. The service resolves the filter to user ids at send time. The compose form starts with Position unset. Cast, scene, song, and guardian filters stay behind Narrow audience.
- Scene and song audiences mean people placed, in any cast, on a character attached to that scene or song in the copied script. Parent and guardian links are added when the filter asks for them, not by default.
- `assertMayMessage` from phase 19 runs for each recipient. A minor with no guardian is skipped and listed in the send result as skipped. The send does not fail the whole announcement because one youth has no guardian.
- Delivery preferences live on the user profile: `app` is always true and the service ignores a false value. `emailOptIn` and `smsOptIn` already exist. This phase uses them. Chat is phase 23 and is not a channel for announcements.
- Email uses Resend. SMS uses a single adapter `src/server/sms.ts` with a method `sendSms`. If the provider key is missing, the adapter records `skipped` and the in-app row still exists. Do not add a second email library.
- Reminders: a member sets `remind_minutes` on their assignment or on a `prod_reminder_prefs` row per license, an integer or null. A scheduled check sends an announcement-shaped notice for events starting within that lead time. The scheduler in this phase can be a route `POST /api/v1/internal/reminders` protected by a platform API key, so an external cron can call it. Document the route. Do not pretend a clock is running inside the Next process.
- In-app notices are `prod_notices`. They are separate from chat messages.

## Out of scope

- Group chat and direct messages. Phase 23.
- Marketing email to people who have never joined the production.
- Choosing an SMS vendor. The adapter is the seam. The phase records `skipped` without a vendor and still finishes the in-app path.

## Data

Producer-tenant owned, forced row-level security.

`prod_announcements`: `id`, `tenant_id`, `license_id`, `author_user_id`, `body`, `audience` jsonb, `created_at`.

`prod_notices`: `id`, `tenant_id`, `announcement_id`, `user_id`, `channel` (`app`, `email`, `sms`), `status` (`sent`, `skipped`), `read_at` nullable, `created_at`.

`prod_reminder_prefs`: `id`, `tenant_id`, `license_id`, `user_id`, `remind_minutes` integer nullable. Unique `(license_id, user_id)`.

Add them to `TENANT_TABLES`.

The audience jsonb is validated by the service against the field list. Unknown keys fail.

## Legacy

Do not write `project_messages` or `message_recipients`.

## Build order

### 1. Schema

Test first: a notice for producer A is invisible to producer B, and saving `app: false` still creates an app notice.

### 2. Service

`src/server/productions/announcement-service.ts`.

- `resolveAudience(licenseId, audience)` returns user ids.
- `send(actor, input)` requires staff, admin, or owner. It writes the announcement and one app notice per recipient, plus email and SMS notices according to opt-in.
- `listMine`, `markRead`.
- `setReminder`.
- `runReminders(now)` creates notices for events inside each member's window and does not duplicate a reminder for the same event and user. Store `prod_reminder_sends` (`event_id`, `user_id`) unique.

A pure test can resolve a small fixture of assignments, placements, and relationships without the database by passing those arrays into `resolveAudienceFrom(input, tables)`.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `POST` | `/api/v1/productions/:licenseId/announcements` | |
| `GET` | `/api/v1/me/notices` | The signed-in user's app notices |
| `POST` | `/api/v1/me/notices/:id/read` | |
| `PUT` | `/api/v1/productions/:licenseId/reminder` | Body `{ remindMinutes }` |
| `POST` | `/api/v1/internal/reminders` | Platform API key |

MCP: `production_announce`, `notices_list`. Audience is an object argument. No tenant id.

Route test: guardians_of a cast minor resolves the guardian and not the whole company. A cast member receives 403 on send. Opted-out email produces a skipped email row and a sent app row.

### 4. Backend for frontend

`POST /api/bff/productions/:licenseId/announcements`, `GET /api/bff/notices`, `POST /api/bff/notices/:id/read`, `PUT /api/bff/productions/:licenseId/reminder`. Session required. The internal reminder route stays on `/api/v1` only.

### 5. Interface

`/app/productions/[licenseId]/announce` builds the filter: positions, cast, character, scene, song, guardians of a selected member. It shows the resolved count before send. `/app/notices` lists app notices and marks one read. The profile or the production home sets the reminder lead time and shows email and SMS as opt-in switches. The app switch is shown on and disabled.

Playwright: send to crew, see the notice as that crew user, and confirm a cast user did not receive it.

## Tests to write first

- The audience AND-combines position and scene.
- `guardians_of` returns guardians and not siblings.
- A minor without a guardian is skipped.
- `app: false` is ignored.
- Email opt-out skips email and still writes the app notice.
- Reminder run is idempotent for the same event.
- Producer scope isolates notices.
