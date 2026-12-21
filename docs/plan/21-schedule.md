# Phase 21 — Schedule

## Outcome

A producer admin builds the production calendar: auditions, parent meetings, rehearsals, technical rehearsals, set building, costume fittings, opening night, performances, closing night, strike, and the cast party. Members can subscribe with an iCal feed, add it to Google Calendar, and download a printable PDF. Apple Calendar can use the same feed later without a new phase.

## Depends on

- [Phase 19](19-production-people-and-minors.md)

## Decisions

- Event `kind` is one of `audition`, `parent_meeting`, `rehearsal`, `technical_rehearsal`, `set_building`, `costume_fitting`, `opening`, `performance`, `closing`, `strike`, `cast_party`, `other`. `other` still requires a title.
- Each event has a title, start, end, location text, and optional links to a copied scene id and a copied song id so phase 22 can target "people in this scene." Those links are nullable.
- The feed is a secret token on the production, stored as a hash, plus a prefix that can be shown. Regenerating the token invalidates the old URL. The feed URL does not require a session, because calendar apps cannot send the session cookie. The token is the credential. It reveals event titles, times, and locations for that production only.
- `Add to Google Calendar` is a link to Google's calendar template URL for one event, and the subscription instructions point at the iCal URL for the whole production. There is no Google OAuth in this phase.
- The PDF lists every event in date order and is a server-generated file, reusing the PDF approach from phase 18 if one was added.
- Who may edit: `producer_admin`, tenant owner, and assignments with position `staff`. Who may read inside the app: any production member. The feed is whoever holds the token. Admins can revoke it by rotating.
- The schedule list does not return a member feed URL. A member who cannot edit sees that no member feed is listed, and that an editor can rotate a link and share it.

## Out of scope

- Apple-specific API integration. The iCal feed is the Apple path.
- Rehearsal attendance taking.
- Resource booking for rooms beyond the location string.

## Data

Producer-tenant owned, forced row-level security.

`prod_events`: `id`, `tenant_id`, `license_id`, `kind`, `title`, `starts_at`, `ends_at`, `location`, `scene_id` nullable, `song_id` nullable, `created_at`.

`prod_calendar_tokens`: `id`, `tenant_id`, `license_id` unique, `token_hash`, `prefix`, `created_at`.

Add both to `TENANT_TABLES`. The feed lookup uses a scope that matches the hash, the same pattern as an API key lookup: the token is hashed, the row is found, and the query then reads events for that license only. Do not add a policy that lists every production's events.

## Legacy

Do not insert `project_events`.

## Build order

### 1. Schema

Test first: a feed token for license A cannot read license B's events, and a producer scope for B returns no events for A.

### 2. Service

`src/server/productions/schedule-service.ts`.

- CRUD for events. End must be after start.
- `rotateFeed` returns the raw token once.
- `feed(token)` returns iCal text.
- `eventPdf(licenseId)` returns bytes for members.

Scene and song ids must belong to the license copy.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `GET`, `POST` | `/api/v1/productions/:licenseId/events` | |
| `PATCH`, `DELETE` | `/api/v1/productions/:licenseId/events/:eventId` | |
| `POST` | `/api/v1/productions/:licenseId/calendar-token` | Rotates. Returns the token once. |
| `GET` | `/api/v1/calendars/:token` | `text/calendar`, no session |
| `GET` | `/api/v1/productions/:licenseId/schedule.pdf` | |

MCP: `production_event_create`, `production_event_list`. The feed token is not returned from a list tool. `production_calendar_rotate` exists and is staff-or-admin only, and the tool result includes the token because the admin asked to rotate it. Do not log it.

Route test: a cast member receives 403 on create and 200 on list. A bad token returns 404. Event kind `gala` returns 400 unless it is sent as `other`.

### 4. Backend for frontend

Member routes under `/api/bff`. The iCal URL is also a Next route `src/app/calendars/[token]/route.ts` if that is simpler than mounting it on Hono. Either way it calls `feed(token)` and sets `content-type: text/calendar`. The PDF route calls the service after `auth()`.

### 5. Interface

`/app/productions/[licenseId]/schedule` lists events and, for editors, a form with the kind list. It shows the subscription URL after rotation and an Add to Google Calendar link on each event. A Download PDF link hits the PDF route.

Playwright: create a rehearsal and an opening night, download the PDF response as a successful PDF content type, and open the iCal URL and see both summaries.

## Tests to write first

- End before start fails.
- A scene from another license fails.
- Rotating the token makes the previous token 404.
- The iCal body contains the event title and does not contain another production's title.
- A cast member cannot create.
- Producer scope isolates events.
