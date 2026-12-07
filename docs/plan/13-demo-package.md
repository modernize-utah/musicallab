# Phase 13 — Demo package

## Outcome

While the project is in Demo creation, the people doing the work fill four requirements: the book with lyrics in context, a melody sheet for every song, a demo recording for every song, and a backing track for every song. The owner and the project manager each check the package off. When both have checked it off, the project enters Demo vetting.

## Depends on

- [Phase 08](08-songs.md) and [phase 12](12-fundraising.md)
- Authorship rules in [00-principles.md](00-principles.md)

## Decisions

- The book file is one project-level asset with `slot = book`. It must be `human`. It is the script export or the composed book file for this phase, not a replacement for the structured scenes. The structured script remains editable. The file is the deliverable people vet in the next phase along with the scenes.
- Each song needs `slot = melody_sheet` with `authorship = human`, at least a PDF (`content_type` application/pdf). Optional extra files use `slot = notation` and `authorship = human`. Notation content types allowed in this phase: MusicXML (`application/vnd.recordare.musicxml+xml`), MuseScore (`.mscz` as `application/zip` or `application/x-musescore`), and MIDI (`audio/midi`). Other notation types are accepted when `slot = notation`, `authorship = human`, and the label names the format. The PDF is the one that satisfies the song. Optional files do not.
- Each song needs `slot = demo_audio`. Authorship may be `human` or `ai_demo`. This is the only slot that accepts `ai_demo`.
- Each song needs `slot = backing_track`. Authorship must be `human`. `ai_demo` is rejected.
- `ai_flag` is rejected on every slot in this phase.
- Uploaders are owner, collaborator, project manager, and a service provider assigned to a need in the matching category: `writing` for the book, `music` for melody, demo, and backing. The project manager may upload anything in the package.
- Checkoff is two booleans, `owner_accepted` and `pm_accepted`, stored on `lab_demo_packages`. Either person may revoke their own acceptance if a required file changes after they accepted. A new upload to a required slot clears both acceptances.
- `acceptDemo` when both are true sets `workflow_phase` to `demo_vetting` and `catalog_status` to `being_vetted`. It throws if any required slot is empty. It throws if the phase is not `demo_creation`.

## Out of scope

- Fully arranged scores, vocal-and-piano rehearsals, and produced tracks. Phase 15.
- Review comments. Phase 14.
- Generating audio or notation. The app stores uploads. It does not call a model.

## Data

Platform-tenant owned, forced row-level security.

Extend `lab_assets` with `slot` text nullable and `song_id` text nullable. Phase 09 rows keep `slot` null. A unique index on `(project_id, slot)` where `slot = book`, and on `(song_id, slot)` where slot is `melody_sheet`, `demo_audio`, or `backing_track`, so one current file fills each required slot. Replacing a slot writes the new row and deletes the previous row's claim on that slot. Notation files are not unique.

`lab_demo_packages`: `id`, `tenant_id`, `project_id` unique, `owner_accepted` boolean, `pm_accepted` boolean, `updated_at`.

Blob prefix: `tenants/<platformTenantId>/lab-projects/<projectId>/demo/`.

## Legacy

Do not attach these files with `FileAsset.projectId`.

## Build order

### 1. Schema

Test first: a second melody sheet for the same song is rejected or replaces the first, and an `ai_demo` backing track is rejected. Producer scope cannot read the new slot rows.

### 2. Service

`src/server/demo/demo-package-service.ts`.

- `putSlot(actor, input)` checks phase, role, category, authorship, and PDF for `melody_sheet`.
- `missingSlots(projectId)` returns the book and each song's missing required slots.
- `accept(actor, projectId)` sets the caller's flag. When both flags are true and nothing is missing, it moves the phase and catalog status.
- `revoke(actor)` clears only the caller's flag.

A pure function `assertDemoAuthorship(slot, authorship)` encodes the matrix and has tests with no database.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `GET` | `/api/v1/lab-projects/:id/demo-package` | Missing slots and the two flags |
| `PUT` | `/api/v1/lab-projects/:id/demo-slots` | Metadata after the file is stored. Body includes `slot`, `songId`, `authorship`, `pathname`. |
| `POST` | `/api/v1/lab-projects/:id/demo-package/accept` | |
| `POST` | `/api/v1/lab-projects/:id/demo-package/revoke` | |

MCP: `lab_demo_status`, `lab_demo_put_slot`, `lab_demo_accept`. `lab_demo_put_slot` cannot upload bytes. It records a pathname already stored under the demo prefix.

Route test: `ai_demo` on `backing_track` returns 400. `ai_demo` on `demo_audio` returns 201. Accept from a collaborator returns 403. Accept from the owner alone leaves the phase at `demo_creation`.

### 4. Backend for frontend

`POST /api/bff/lab-projects/:id/demo-slots` multipart. The handler writes Blob, then calls `putSlot`. Accept and revoke and the GET mirror the API. Session required.

### 5. Interface

`/app/lab-projects/[id]/demo` lists the book and every song with the required slots, the authorship that will be saved, and a control that is available only for the allowed authorship values. Demo audio offers Human and AI demo. Every other slot offers Human only. The owner sees Accept as owner. The project manager sees Accept as project manager. After both, the page shows Demo vetting.

Playwright: upload a human PDF, an AI demo, and a human backing track for one song, plus a human book, accept as both roles, and see the catalog status Being Vetted.

## Tests to write first

- The authorship matrix: `ai_demo` allowed only for `demo_audio`; `human` required for book, melody sheet, notation, and backing track.
- A melody slot that is not a PDF fails.
- A service provider on a design need cannot upload a melody sheet.
- One acceptance does not change the phase. Two do, and only when the missing list is empty.
- A later upload clears both acceptances.
- Producer scope returns no demo package.
