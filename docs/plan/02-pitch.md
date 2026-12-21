# Phase 02 — Pitch

## Outcome

A platform member writes a pitch, attaches optional material, publishes it, and anyone can open the public page. A draft stays private to the author and to platform staff.

## Depends on

- [Phase 01](01-platform-and-personas.md)

## Decisions

- A pitch is anything from a premise to a full storyline. Every field except the title is optional.
- Materials are ordered attachments. Kinds: `scene`, `song`, `character_sketch`, `artwork`, `theme`, `note`, `link`, `file`. This list is not a script. Acts and scenes arrive in phase 07. A `scene` or `song` material here is an example the author pasted or uploaded, stored as text or a file, not as a `lab_scenes` row.
- Publishing requires a non-empty title of at most 140 characters and a slug unique among pitches. The slug is generated from the title and can be edited before publish.
- Drafts are visible to the author and to platform staff. Published pitches are world-readable. Unpublishing returns a pitch to draft and hides it from the public page. Ratings collected later are kept but hidden with the draft.
- Files go to Blob under `tenants/<platformTenantId>/pitches/<pitchId>/`. The browser uploads through the backend-for-frontend. It never receives a Blob token.

## Out of scope

- Ratings, staff decisions, and turning a pitch into a lab project.
- Structured characters, songs, or versioning.
- Comments from the public. Commenter is a project role in phase 05.

## Data

All of these tables are platform-tenant owned. Each has `tenant_id`, an index on it, and forced row-level security.

`pitches`

| Column | Notes |
| --- | --- |
| `id` | `pitch_` prefix |
| `tenant_id` | Platform tenant |
| `owner_user_id` | Author |
| `title` | Required |
| `premise` | Text, default empty |
| `outline` | Text, default empty |
| `storyline` | Text, default empty |
| `slug` | Unique, nullable while draft |
| `status` | `draft` or `published` |
| `published_at` | Null until publish |
| `created_at`, `updated_at` | |

`pitch_materials`

| Column | Notes |
| --- | --- |
| `id` | |
| `tenant_id` | |
| `pitch_id` | |
| `kind` | One of the kinds above |
| `title` | |
| `body` | Text, default empty |
| `url` | For `link`, otherwise empty |
| `pathname` | Blob key for `file` and `artwork`, otherwise empty |
| `content_type` | |
| `position` | Integer order |
| `created_at` | |

Public scope may read a pitch only when `status = published`, and may read materials for that pitch only. The select for a public pitch is the columns the public page renders, plus `pathname` so the download route can stream the private blob. The public page and public JSON still omit `pathname`. It does not include `owner_user_id` until the page is specified to show an author name; this phase shows the author's display name, so the public service returns the display name and not the user id.

## Legacy

Do not store a pitch in `projects` or `project_pages`. Do not reuse `FileAsset.projectId`.

## Build order

### 1. Schema

Test first: tenant B's scope returns no pitches for tenant A, and the public scope returns a published pitch and hides a draft.

Add both tables to `TENANT_TABLES`. Policies: tenant scope for the platform credential, and a public-published policy that matches `status = published` only.

### 2. Service

`src/server/pitches/pitch-service.ts`.

- `create(actor, { title })` requires a platform member.
- `update` and `addMaterial` and `removeMaterial` require the owner or platform staff.
- `publish` sets the slug, `status`, and `published_at`.
- `unpublish` sets `status` back to `draft`.
- `getPublic(slug)` returns null for a draft.
- `listMine` returns the actor's pitches. `listPublished` is the public list.

`addMaterial` rejects a `file` without a pathname under the pitch prefix, and rejects a pathname that contains `..` or another tenant id. Same rule as `assertTenantBlobPath`.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `POST` | `/api/v1/pitches` | Creates a draft. 201. |
| `GET` | `/api/v1/pitches` | The caller's pitches, or all drafts and published pitches when the caller is staff. |
| `GET` | `/api/v1/pitches/:id` | One pitch the caller may see. |
| `PATCH` | `/api/v1/pitches/:id` | Title and text fields. |
| `POST` | `/api/v1/pitches/:id/materials` | Adds a material. |
| `DELETE` | `/api/v1/pitches/:id/materials/:materialId` | Removes one. |
| `POST` | `/api/v1/pitches/:id/publish` | Publishes. |
| `POST` | `/api/v1/pitches/:id/unpublish` | Returns to draft. |
| `GET` | `/api/v1/pitches/published` | Public list. No credential. |

MCP tools, actor closed over: `pitch_create`, `pitch_update`, `pitch_add_material`, `pitch_publish`, `pitch_list_mine`. No tenant id argument.

Route test: the owner of pitch A cannot `PATCH` a pitch owned by someone else in another tenant. A published pitch is readable with no key. A draft is not.

### 4. Backend for frontend

| Route | Use |
| --- | --- |
| `GET`, `POST /api/bff/pitches` | List mine, create |
| `GET`, `PATCH /api/bff/pitches/:id` | Read and update |
| `POST /api/bff/pitches/:id/materials` | Multipart file or JSON link and text |
| `GET /api/bff/pitches/:id/materials/:materialId` | Streams a private file or artwork for the author or staff |
| `DELETE /api/bff/pitches/:id/materials/:materialId` | Removes one |
| `POST /api/bff/pitches/:id/publish` | Publish |
| `POST /api/bff/pitches/:id/unpublish` | Unpublish |

Session required. 401 with no session. The public page does not use these routes.

`GET /api/pitches/:slug/materials/:materialId` streams a published file or artwork with no session. A draft slug or a missing file is 404.

### 5. Interface

- `/app/pitches` lists the member's pitches and creates one.
- `/app/pitches/[id]` edits the title, premise, outline, storyline, and materials, then publishes. Each material can be opened or downloaded, or it says it is unavailable. The file input clears after a successful or failed upload. Remove names the material, and duplicate titles are numbered.
- `/pitches/[slug]` is a Server Component. It renders the title and any non-empty text and materials, with the same open, download, or unavailable access. A missing or draft slug is a not-found page.

Playwright: create a pitch, add a theme note, publish, and open the public URL. A second signed-in user does not see the draft in their list.

## Tests to write first

- A member creates a draft and a different member cannot update it.
- Publish fails when the title is blank.
- A file pathname outside `tenants/<platformTenantId>/pitches/<pitchId>/` is rejected.
- The public reader returns a published pitch and null for a draft.
