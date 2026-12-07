# Phase 09 — Notes and assets

## Outcome

The owner, project manager, or a collaborator attaches a note for directors and production staff to an act, scene, content row, character, or ensemble. They also upload project assets with a purpose label and tags, such as a main logo. People on the project can read both. The public cannot.

## Depends on

- [Phase 07](07-acts-scenes-and-content.md) for acts, scenes, and content
- [Phase 06](06-characters-and-places.md) for characters and ensembles

Songs may be a note target as well, once phase 08 exists. This phase can ship against phase 07 and gain the song target with no schema change if `target_type` already includes `song`.

## Decisions

- A note belongs to the project and points at one target. `target_type` is `act`, `scene`, `content`, `character`, `ensemble`, or `song`. `target_id` is that row's id. The service checks that the target belongs to the same project.
- Notes are production notes, not vetting comments. Vetting comments are phase 14 and are not stored here.
- An asset belongs to the project. It has a `label` (the purpose, for example `main logo`) and `tags` as a list of short strings. The file lives in Blob at `tenants/<platformTenantId>/lab-projects/<projectId>/assets/<assetId>`.
- `authorship` is required on every asset. In this phase the only accepted value is `human`. `ai_demo` and `ai_flag` are rejected until the phases that define those slots. This keeps logos and early artwork inside the authorship rule from [00-principles.md](00-principles.md).
- Writers of notes and assets are owner, project manager, and collaborator. Readers are any project role and staff. Service providers can upload when phase 11 assigns them; until that role is assigned, this phase does not special-case them.
- Deleting an asset deletes the Blob object and the row. Deleting a note deletes the row only.

## Out of scope

- Demo slots, sheet music requirements, and beta materials. Those phases add a `slot` column or a sibling table. This phase's assets have no slot. Leave a nullable `slot` column off until phase 13 so this phase does not invent the slot vocabulary.
- Public access to notes or assets.
- Version pins. Phase 10 copies note and asset ids into a snapshot manifest after this table exists.

## Data

Platform-tenant owned, forced row-level security. No public policy.

`lab_notes`

| Column | Notes |
| --- | --- |
| `id` | |
| `tenant_id`, `project_id` | |
| `target_type` | act, scene, content, character, ensemble, song |
| `target_id` | |
| `body` | Required, non-empty |
| `author_user_id` | |
| `created_at`, `updated_at` | |

`lab_assets`

| Column | Notes |
| --- | --- |
| `id` | |
| `tenant_id`, `project_id` | |
| `label` | Required |
| `tags` | `text[]`, default empty |
| `pathname`, `content_type`, `size` | |
| `authorship` | `human` in this phase |
| `uploaded_by` | User id |
| `created_at` | |

Index `(project_id, target_type, target_id)` on notes. Index `(project_id)` on assets.

## Legacy

Do not insert `notes` (the template note resource) or `file_assets` rows for these uploads.

## Build order

### 1. Schema

Test first: a note whose target is in another project is rejected, and a producer scope returns no assets.

Add both tables to `TENANT_TABLES`.

### 2. Service

`src/server/script/note-service.ts` and `src/server/script/asset-service.ts`.

- `createNote` validates the target.
- `listNotes(projectId, target)` optional filter.
- `createAsset` checks the Blob prefix and `authorship === human`.
- `listAssets`, `deleteAsset`, `deleteNote`.
- Update of label and tags does not change `pathname` or `authorship`.

Deleting a scene in phase 07 is extended to refuse when notes still point at it, or to delete those notes in the same transaction. Choose delete-together for notes, and refuse when an asset's only purpose is not tied to the scene (assets are project-level, so scene delete does not delete assets). Document that in the scene-delete test.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `GET`, `POST` | `/api/v1/lab-projects/:id/notes` | Filter `targetType` and `targetId` on GET |
| `PATCH`, `DELETE` | `/api/v1/lab-projects/:id/notes/:noteId` | |
| `GET`, `POST` | `/api/v1/lab-projects/:id/assets` | POST is JSON metadata after the BFF has stored the blob, or the API accepts a pathname the server already wrote |
| `PATCH`, `DELETE` | `/api/v1/lab-projects/:id/assets/:assetId` | |

The external API does not accept raw file bytes larger than the platform limit. Bytes go through the backend-for-frontend, which writes Blob and then calls `createAsset`. MCP `lab_asset_create` takes a pathname that already passed `assertTenantBlobPath`, plus label, tags, content type, size, and authorship. MCP does not receive file bytes.

MCP: `lab_note_create`, `lab_note_list`, `lab_asset_list`, `lab_asset_create`.

Route test: `authorship: ai_demo` returns 400. A note on a character from another project returns 400. A commenter can list and cannot create.

### 4. Backend for frontend

`POST /api/bff/lab-projects/:id/assets` accepts multipart, writes Blob, and calls `createAsset` with `human`. Note routes mirror the API. `GET /api/bff/lab-projects/:id/assets/:assetId` redirects or streams the private blob the same way `/api/assets/[assetId]` does today, after a role check. A missing role is 404.

### 5. Interface

On the script, each act, scene, and line can open its notes. Characters and ensembles can open theirs from the phase 06 screens. `/app/lab-projects/[id]/assets` uploads a file, sets a label, and adds tags. The list shows label, tags, and who uploaded it.

Playwright: upload a file labeled `main logo` with tag `branding`, and add a director note on a scene. A signed-out request for the asset URL is 401.

## Tests to write first

- Target in another project fails.
- Empty note body fails.
- `ai_demo` fails.
- A pathname outside the project prefix fails.
- Producer scope returns no notes and no assets.
- A user with no project role cannot stream the asset.
