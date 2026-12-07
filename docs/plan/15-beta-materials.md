# Phase 15 — Beta materials

## Outcome

In Beta prep, the project collects the materials a school will actually use. The owner and the project manager accept the set. The project then enters Beta production. Files tagged as AI demos cannot fill these slots.

## Depends on

- [Phase 14](14-demo-vetting.md)
- Authorship rules in [00-principles.md](00-principles.md)

## Decisions

Required slots:

| Slot | Scope | Authorship | Notes |
| --- | --- | --- | --- |
| `beta_book` | Project | `human` | Edited, formatted book with inline songs. PDF. |
| `arrangement` | Each song | `human` | Fully arranged score. PDF required. |
| `arrangement_notation` | Each song | `human` | Optional MusicXML, MuseScore, or other notation. Does not satisfy `arrangement`. |
| `rehearsal_score` | Each song | `human` | Vocal and piano. PDF. |
| `example_track` | Each song | `human` | Fully produced example. Audio. `ai_demo` rejected. |
| `beta_backing_track` | Each song | `human` | Fully produced backing track. Audio. `ai_demo` rejected. |
| `protected` | Project | `human` | Logos, director notes exported as files, character art, and anything else the production needs. Many files. Label and tags required. Does not block acceptance when empty. |

- Demo-phase files are not copied forward. A pathname already stored with `authorship = ai_demo` cannot be passed to `putBetaSlot`. The service checks the new upload's authorship and, when the pathname already exists on `lab_assets`, also checks that row.
- Digital instruments are allowed because the file is `human`. The upload form states that a person arranged the track and that AI was not used to create any part of it. The statement is the `human` value plus a checkbox the BFF requires before it calls the service. The service still requires `authorship = human` if the checkbox never arrives.
- `ai_flag` reports are notes, created through the phase 09 note service with a convention: the note body is the report and the target is the scene or song. This phase does not add a model call. There is no button that sends the book to an AI API. A person may paste an error report they obtained elsewhere into a note. The note is not written into `lab_contents`.
- Who may upload matches phase 13, with design needs allowed to upload `protected` and `beta_book` design files. Music needs upload the song slots. Writing needs upload `beta_book`.
- Acceptance uses `lab_beta_packages` with `owner_accepted` and `pm_accepted`. A new required upload clears both. When both are true and no required slot is missing, `workflow_phase` becomes `beta_production` and `catalog_status` becomes `beta`. `public_available` stays false until phase 16.

## Out of scope

- Listing the show for schools. Phase 16.
- Copying materials into a producer tenant. Phase 17.
- Calling an AI provider.

## Data

Extend `lab_assets.slot` to allow the slot names above. Song slots use `song_id`. Unique where one file fills the slot: `beta_book` per project, and per song `arrangement`, `rehearsal_score`, `example_track`, `beta_backing_track`.

`lab_beta_packages`: `id`, `tenant_id`, `project_id` unique, `owner_accepted`, `pm_accepted`, `updated_at`.

Blob prefix: `tenants/<platformTenantId>/lab-projects/<projectId>/beta/`.

Forced row-level security stays on `lab_assets`. The new package table is added to `TENANT_TABLES`.

## Legacy

Do not store beta files on `file_assets`.

## Build order

### 1. Schema

Test first: `ai_demo` on `example_track` fails, and a producer scope cannot read `lab_beta_packages`.

### 2. Service

`src/server/beta/beta-package-service.ts`.

- `assertBetaAuthorship(slot, authorship)` is pure. Every slot in the table above requires `human`. `ai_demo` and `ai_flag` fail.
- `putBetaSlot`, `missingBetaSlots`, `accept`, `revoke`, and the phase transition.
- Reject a pathname whose existing asset row is `ai_demo`.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `GET` | `/api/v1/lab-projects/:id/beta-package` | |
| `PUT` | `/api/v1/lab-projects/:id/beta-slots` | |
| `POST` | `/api/v1/lab-projects/:id/beta-package/accept` | |
| `POST` | `/api/v1/lab-projects/:id/beta-package/revoke` | |

MCP: `lab_beta_status`, `lab_beta_put_slot`, `lab_beta_accept`.

Route test: a demo pathname tagged `ai_demo` returns 400. Accept by one role leaves the phase at `beta_prep`. Both roles with a complete set move it to `beta_production` and set catalog status `beta`. `public_available` is still false.

### 4. Backend for frontend

Multipart `POST /api/bff/lab-projects/:id/beta-slots` writes Blob only after the human-authorship checkbox is present, then calls `putBetaSlot`. Session required.

### 5. Interface

`/app/lab-projects/[id]/beta` lists the book, each song's four required files, optional notation, and protected assets. The copy on the page states the AI limits in plain language: the app will not generate these files, demo audio cannot be reused here, and arrangements and tracks must be made by people. Owner and project manager each accept.

Playwright: with one song, upload the required human files, accept as both roles, and see catalog status Beta. Attempting to mark an example track as an AI demo shows an error and leaves the slot empty.

## Tests to write first

- Every beta slot rejects `ai_demo` and `ai_flag`.
- Reusing an `ai_demo` pathname fails.
- A design service provider cannot upload an arrangement.
- One acceptance does not change the phase. Two do when the required list is empty.
- `public_available` remains false.
- Producer scope returns no beta package.
