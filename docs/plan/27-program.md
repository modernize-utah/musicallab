# Phase 27 — Program

## Outcome

A producer admin can download the production's cast, sponsor, and show data for a printed program. They can also publish an online program, either by uploading a PDF or an image, or by turning on a live program that lays itself out from the app's data. The live program has one layout. Color and fonts are the only theme choices. A cover image or PDF is optional. The public gets a link and the admin can download a QR code for that link.

## Depends on

- [Phase 17](17-producer-license.md) for credits and the copied script
- [Phase 20](20-auditions.md) for casts and placements
- Sponsors are entered in this phase. They are the school's sponsors, not the Musical Lab campaign packages.

## Decisions

- The download is JSON and CSV of three collections: performances (events of kind opening, performance, closing), sponsors, and cast (placement, character name, person display name, understudy flag, cast name). Credits from the copied script are included as a fourth collection, `creators`. The files contain no emails, no phone numbers, and no birth dates.
- A production has at most one program. `mode` is `upload` or `live`.
- Upload mode stores one Blob object, PDF or image, under `tenants/<producerTenantId>/programs/<licenseId>/`. The public page shows that file.
- Live mode uses a single responsive layout: cover, title, creators, a scene-and-song list taken from the copy, then cast by cast, then sponsors. `accent` is a color. `font` is one of `serif`, `sans`, or `mono`. No other layout switches. The cover is an optional image or PDF on the first screen.
- The public URL is `/programs/[token]` where the token is a public id, not a secret hash, because the program is meant to be shared. Rotating it is allowed and breaks the old link. The QR code encodes the absolute URL and is a PNG download. Generate it on the server.
- Who edits: producer admin, tenant owner, or position `staff`. The public page needs no session.

## Out of scope

- A template gallery.
- Selling ads inside the program. Sponsors are a name, a level, and an optional logo.
- Printing the live program as a booklet imposition. The data download is what a designer uses. The live view is for phones.

## Data

Producer-tenant owned, forced row-level security.

`prod_sponsors`: `id`, `tenant_id`, `license_id`, `name`, `level`, `logo_pathname` text, `position`.

`prod_programs`: `id`, `tenant_id`, `license_id` unique, `mode`, `public_token` unique, `accent`, `font`, `cover_pathname` text, `upload_pathname` text, `updated_at`.

Add both to `TENANT_TABLES`.

Public read of a program by token uses a scope that matches that token and returns the program fields, the sponsors, and the already-public script names. It does not return `prod_assignments` emails or user ids. The service maps placements to display names before the public response.

## Legacy

Do not build the program from `project_pages`.

## Build order

### 1. Schema

Test first: the public token scope does not return a user email, and producer B cannot read producer A's sponsors.

### 2. Service

`src/server/productions/program-service.ts`.

- `exportData(actor, licenseId)` returns the four collections.
- `saveProgram`, `rotateToken`.
- `getPublic(token)` returns the view model or null.
- Upload path checks use the producer prefix.

`toCsv(collections)` is pure.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `GET` | `/api/v1/productions/:licenseId/program-data` | JSON. Query `format=csv` returns CSV. |
| `PUT` | `/api/v1/productions/:licenseId/program` | Mode, accent, font |
| `POST` | `/api/v1/productions/:licenseId/program/token` | Rotates |
| `GET` | `/api/v1/productions/:licenseId/program/qr` | PNG |
| `GET` | `/api/v1/programs/:token` | Public |

MCP: `program_export`, `program_publish_live`. No tenant id.

Route test: CSV contains a character name and does not contain an email planted on the user. A cast member receives 403 on save and the public route still returns 200. Producer B receives 404 on the export.

### 4. Backend for frontend

`PUT` and upload `POST /api/bff/productions/:licenseId/program` with the session. Cover and logo uploads write Blob, then save the pathname. The public page is a Server Component at `src/app/programs/[token]/page.tsx`.

### 5. Interface

`/app/productions/[licenseId]/program` switches mode, edits sponsors, picks accent and font, uploads a cover or a full PDF, and offers Download data, Download QR, and the public link. Save is available before QR download or upload; those actions explain why they are unavailable until save. Accent and font preview against the program’s white page (`PROGRAM_PAPER`). Sponsors are add-only. Token rotate ships; revoke does not. The public page at a 390-pixel width shows the cover, then the title, then only sections that have content, in one column. Changing font from serif to sans changes the type and not the order of sections.

Playwright: publish a live program with one sponsor and one placed actor, open the public link, and see both names. Export CSV and see the character name.

## Tests to write first

- The export omits email and phone.
- Public get by token returns display names and not user ids.
- `font` outside the three values fails.
- Upload mode does not require accent.
- Rotating the token makes the old token 404.
- Producer scope isolates sponsors.
