# Phase 08 — Songs

## Outcome

A song belongs to one scene. The script can point a song-lyric content row at that song. Characters and ensembles can be attached to the song. The project lists every song in scene order.

## Depends on

- [Phase 07](07-acts-scenes-and-content.md)

## Decisions

- One song has one `scene_id`. Moving a song updates `scene_id` and is allowed only inside the same project. The service checks the scene's project.
- The song has a title and a description. Lyrics in the script stay on the content row from phase 07. This phase does not copy lyrics onto the song. Phase 13 attaches the finished lyric-and-melody sheet to the song.
- At most one content row references a given `song_id`. A song may exist before a content row points at it, so a writer can create the song and then link the lyric block.
- `lab_song_characters` and `lab_song_ensembles` are who sing it. They are many-to-many. They do not replace speaker tokens inside the lyric.
- Write access matches phase 06. A service provider cannot edit songs until phase 11 assigns them, and even then they upload assets rather than retitling the song unless they are also a collaborator.

## Out of scope

- Sheet music, demos, backing tracks, and arrangements.
- Song version history. Phase 10 adds it.
- Numbering songs for a program. The list order is act position, scene position, then song title.

## Data

Platform-tenant owned, forced row-level security.

`lab_songs`

| Column | Notes |
| --- | --- |
| `id` | `song_` prefix |
| `tenant_id`, `project_id`, `scene_id` | |
| `title` | Required, at most 140 characters |
| `description` | Default empty |
| `created_at`, `updated_at` | |

`lab_song_characters`: `id`, `tenant_id`, `project_id`, `song_id`, `character_id`. Unique `(song_id, character_id)`.

`lab_song_ensembles`: the same shape with `ensemble_id`.

Phase 07 already added nullable `lab_contents.song_id`. This phase adds the foreign behavior in the service: the content's scene must equal the song's scene, and the content kind must be `song`.

## Legacy

Do not create a legacy `project_pages` row per song.

## Build order

### 1. Schema

Test first: a song's `scene_id` from another project is rejected, and producer scope returns no songs.

Add the three tables to `TENANT_TABLES`.

### 2. Service

Extend `src/server/script/script-service.ts` or add `src/server/script/song-service.ts`.

- `create`, `update`, `move`, `delete`, `list`.
- `setSingers(songId, { characterIds, ensembleIds })`.
- `linkContent(contentId, songId)` sets `song_id` and clears it from any other content row in the same transaction.
- Delete of a song fails when a content row still references it. The client unlinks first.

`list` returns songs with act title, scene title, and singer names.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `GET`, `POST` | `/api/v1/lab-projects/:id/songs` | |
| `PATCH`, `DELETE` | `/api/v1/lab-projects/:id/songs/:songId` | |
| `POST` | `/api/v1/lab-projects/:id/songs/:songId/move` | Body `{ sceneId }` |
| `PUT` | `/api/v1/lab-projects/:id/songs/:songId/singers` | |
| `POST` | `/api/v1/lab-projects/:id/contents/:contentId/song` | Body `{ songId }` or `{ songId: null }` |

MCP: `lab_song_create`, `lab_song_list`, `lab_song_link_content`.

Route test: linking a dialog content row returns 400. Linking a song whose scene differs from the content's scene returns 400. A second content link moves the pointer and leaves one row pointing at the song.

### 4. Backend for frontend

The same paths under `/api/bff`. Session required.

### 5. Interface

The script scene page can add a song, pick singers from the project's characters and ensembles, and bind the song to one lyric block in that scene. `/app/lab-projects/[id]/songs` lists every song with its scene and singers.

Playwright: create a song in a scene, attach two singers, link a lyric block, and see the song on the list. A voter does not see the create control.

## Tests to write first

- A song cannot move to a scene in another project.
- Two content rows cannot point at the same song after `linkContent`.
- Dialog content cannot link.
- Delete is refused while a content row points at the song.
- Producer scope returns no `lab_songs`.
