# Phase 20 — Auditions

## Outcome

Producer staff publish an audition for the production. Applicants answer the staff's questions and may submit a video when the audition allows it. During the audition, staff see the applicant's profile and write notes. Staff can place people in more than one cast, as understudies, and in more than one role.

## Depends on

- [Phase 19](19-production-people-and-minors.md)
- Characters from the frozen copy in [phase 17](17-producer-license.md)

## Decisions

- An audition belongs to one license. It has a title, opens and closes timestamps, `video_allowed` boolean, and a list of questions. A question has a prompt, a required flag, and a position. This phase supports short text answers. It does not support a question builder with branching.
- An application is one user per audition. They submit answers and, when video is allowed, one video asset. When video is not allowed, a video upload is rejected. The applicant must be a tenant member. Submitting creates a `cast` assignment only when staff later place them. Applying does not cast them.
- Staff notes are private to positions `staff` and to `producer_admin` and the tenant owner. Applicants do not read notes. Notes are written while viewing the profile, the answers, and the video link.
- Opening an application as staff marks it `seen`. The review screen and the roster say that opening marks it seen. The mark is the service's read, not a silent effect of rendering the roster.
- A production has one or more casts (`prod_casts`), each with a name, such as "Opening cast" or "Alternate cast". A placement is a person in a cast as a character from the copied script, with `understudy` boolean. The same person may have many placements, including two characters in one cast and the same character in two casts.
- Placing a minor still calls `assertMayCast` from phase 19.
- The applicant's profile shown to staff is the phase 19 performer profile and media. Staff do not get a second biography store.

## Out of scope

- Scheduling audition appointments on the calendar. Phase 21 can create events of kind `audition`. This phase does not require those events before an application is accepted.
- Automated ranking or AI casting.
- Public applications from people with no account. They sign in first, then apply.

## Data

Producer-tenant owned, forced row-level security.

`prod_auditions`: `id`, `tenant_id`, `license_id`, `title`, `opens_at`, `closes_at`, `video_allowed`, `created_at`.

`prod_audition_questions`: `id`, `tenant_id`, `audition_id`, `prompt`, `required`, `position`.

`prod_applications`: `id`, `tenant_id`, `audition_id`, `user_id`, `status` (`submitted`, `seen`), `video_pathname` text, `created_at`. Unique `(audition_id, user_id)`.

`prod_application_answers`: `id`, `tenant_id`, `application_id`, `question_id`, `body`.

`prod_audition_notes`: `id`, `tenant_id`, `application_id`, `author_user_id`, `body`, `created_at`.

`prod_casts`: `id`, `tenant_id`, `license_id`, `name`, `position`.

`prod_placements`: `id`, `tenant_id`, `cast_id`, `user_id`, `character_id`, `understudy` boolean, `created_at`. Unique `(cast_id, user_id, character_id, understudy)` so the same pair can exist once as principal and once as understudy.

`character_id` refers to `prod_characters` in the same license. The service checks that.

Video bytes use `tenants/<producerTenantId>/productions/<licenseId>/auditions/<applicationId>`.

Add the tables to `TENANT_TABLES`.

## Legacy

Do not create `volunteer_proposals` or `project_needs` for roles. A character in the copied script is the role.

## Build order

### 1. Schema

Test first: an applicant cannot read `prod_audition_notes`, and producer B cannot read producer A's applications.

### 2. Service

`src/server/productions/audition-service.ts`.

- `publishAudition`, `apply`, `addNote`, `createCast`, `place`.
- `apply` rejects a missing required answer and rejects video when `video_allowed` is false. It rejects applications outside the open window.
- `place` checks the character's license and `assertMayCast`.
- `listForStaff` includes profile fields. `listForApplicant` omits notes.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `POST` | `/api/v1/productions/:licenseId/auditions` | |
| `POST` | `/api/v1/auditions/:auditionId/applications` | |
| `GET` | `/api/v1/auditions/:auditionId/applications/:applicationId` | Staff see notes. Applicants do not. |
| `POST` | `/api/v1/applications/:applicationId/notes` | Staff only |
| `POST` | `/api/v1/productions/:licenseId/casts` | |
| `POST` | `/api/v1/casts/:castId/placements` | Body `{ userId, characterId, understudy }` |

MCP: `audition_publish`, `audition_add_note`, `cast_place`.

Route test: a second placement of the same user as a different character returns 201. Video on a closed-video audition returns 400. The applicant's get route omits notes. Producer B receives 404.

### 4. Backend for frontend

Mirror the routes. Video upload is multipart `POST /api/bff/auditions/:auditionId/applications` together with the answers, or a follow-up upload that calls the same service. Session required.

### 5. Interface

`/app/productions/[licenseId]/auditions/new` builds questions and the video flag. `/app/productions/[licenseId]/auditions/[auditionId]` is the staff list. Opening an applicant shows profile, media, answers, video, a note field, and existing notes. `/app/productions/[licenseId]/casts` creates a cast and places people, including an understudy flag and a second role for someone already placed.

The member's apply page is `/app/auditions/[auditionId]/apply`.

Playwright: publish an audition with one required question and video allowed, apply with a short video file, write a staff note, and place the applicant as principal of one character and understudy of another in two casts.

## Tests to write first

- Required answers are enforced.
- Video is rejected when the audition disallows it.
- Applicants do not receive note rows.
- Two casts and two characters for one user both persist.
- A minor without a guardian cannot be placed.
- The character must belong to the same license.
- Producer scope isolates applications.
