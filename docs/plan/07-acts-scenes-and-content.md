# Phase 07 — Acts, scenes, and content

## Outcome

The owner or a collaborator builds the working script: acts, scenes inside an act, and ordered content inside a scene. Each content row is dialog or a song lyric. Speaker names are tokens that point at a character or an ensemble. The reader replaces tokens with the current name. A scene can list the locations where it takes place.

## Depends on

- [Phase 06](06-characters-and-places.md)

## Decisions

- An act belongs to one project. A scene belongs to one act. Content belongs to one scene. Positions are integers starting at 0. Reordering writes the new positions in one transaction.
- Content `kind` is `dialog` or `song`. Song rows in this phase hold lyric text only. The song entity, sheet music, and audio arrive in phases 08 and 13. A `song` content row may already include a `song_id` column, nullable, so phase 08 can fill it without a second migration of the body.
- The body is plain text. A speaker token is `[[character:<id>]]` or `[[ensemble:<id>]]`. The id must belong to the same project. Tokens the service does not recognize are rejected on save, so a renamed or deleted character cannot leave a dangling id in new saves. Existing bodies are checked again when a character or ensemble is deleted: delete fails with a validation error that names the scene.
- Interpolation is a pure function `interpolateScript(body, names)` in `src/lib/script-text.ts`. It replaces each token with the entity's current name. The stored body is never rewritten on rename. Unknown tokens are not produced by a successful save; the function still replaces a missing id with the visible marker `[missing name]` so an old snapshot cannot render blank.
- A scene has many locations and a location has many scenes, through `lab_scene_locations`. A scene has many characters and ensembles through `lab_scene_characters` and `lab_scene_ensembles`. Those links are who is present, separate from who speaks a line.
- The same write and read roles as phase 06.

## Out of scope

- The song record, melody assets, and demos.
- Diffs against an older version. The working copy is the only copy until phase 10.
- Stage directions as their own kind. A line that is not spoken can be dialog with no speaker token. This phase does not add a third kind.

## Data

Platform-tenant owned, forced row-level security.

`lab_acts`: `id`, `tenant_id`, `project_id`, `title`, `position`, timestamps.

`lab_scenes`: `id`, `tenant_id`, `project_id`, `act_id`, `title`, `position`, timestamps. `project_id` is denormalized so a scene query does not trust a client-supplied act from another project. The service checks that the act's project matches.

`lab_contents`: `id`, `tenant_id`, `project_id`, `scene_id`, `kind` (`dialog` or `song`), `body`, `position`, `song_id` nullable, timestamps.

`lab_scene_locations`: `id`, `tenant_id`, `project_id`, `scene_id`, `location_id`. Unique `(scene_id, location_id)`.

`lab_scene_characters`: `id`, `tenant_id`, `project_id`, `scene_id`, `character_id`. Unique `(scene_id, character_id)`.

`lab_scene_ensembles`: the same shape with `ensemble_id`.

Delete of a character or ensemble from phase 06 now checks `lab_contents.body` and these join tables inside the same service. Implement that check in this phase by extending the company service, with a new test.

## Legacy

Do not write script JSON into `project_pages.doc`.

## Build order

### 1. Schema

Test first: content for project A is invisible under a producer scope, and a scene whose `act_id` belongs to another project cannot be inserted by the service.

Add the tables to `TENANT_TABLES`.

### 2. Service

`src/server/script/script-service.ts`.

- CRUD for acts, scenes, and content, including `reorder`.
- `setSceneLocations`, `setSceneCharacters`, `setSceneEnsembles` replace the join rows for that scene in one transaction.
- `renderScene(actor, sceneId)` returns content in order with `body` stored and `rendered` interpolated.
- Saving content parses tokens, loads the ids, and rejects an id from another project or a missing id.

`interpolateScript` tests cover a character token, an ensemble token, two tokens in one line, and a missing id.

### 3. API and MCP

Under `/api/v1/lab-projects/:id/`:

| Method | Path | Result |
| --- | --- | --- |
| `GET`, `POST` | `acts` | |
| `PATCH`, `DELETE` | `acts/:actId` | Delete refuses when the act still has scenes. |
| `POST` | `acts/reorder` | Body `{ ids: string[] }` |
| `GET`, `POST` | `acts/:actId/scenes` | |
| `PATCH`, `DELETE` | `scenes/:sceneId` | Delete refuses when content remains. |
| `PUT` | `scenes/:sceneId/presence` | Body `{ characterIds, ensembleIds, locationIds }` |
| `GET`, `POST` | `scenes/:sceneId/contents` | |
| `PATCH`, `DELETE` | `contents/:contentId` | |
| `POST` | `scenes/:sceneId/contents/reorder` | |
| `GET` | `scenes/:sceneId/render` | Stored and rendered bodies |

MCP: `lab_act_create`, `lab_scene_create`, `lab_content_create`, `lab_scene_render`. `lab_content_create` takes `sceneId`, `kind`, `body`, and `position`.

Route test: a body that cites another project's character id returns 400. A commenter can `GET` the render and cannot `POST` content.

### 4. Backend for frontend

Matching `/api/bff/lab-projects/:id/...` routes. Session required. Reorder and presence use `PUT` or `POST` as above and call the same service.

### 5. Interface

`/app/lab-projects/[id]/script` shows acts, then scenes, then lines. Writers can add an act, add a scene, add a dialog line, and add a song-lyric block. The line editor inserts a speaker by choosing a character or ensemble, which writes a token. The read view shows names, not tokens. A scene editor attaches locations and who is present.

Renaming a character on the phase 06 screen and returning to the script shows the new name without a save of the line.

Playwright: create an act, a scene, a dialog line for a character, and confirm the rendered name. Delete is refused after a line cites that character.

## Tests to write first

- A token for a character in another project fails.
- Reorder persists the given order.
- `interpolateScript` uses the name map and does not require the database.
- Deleting a cited character fails and the row remains.
- Producer scope returns no `lab_contents`.
