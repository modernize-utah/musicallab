# Phase 10 — Versions

## Outcome

The working script can be snapshotted. A person on the project can open an older project version, an older scene revision, or an older song revision beside the current one. Nothing in this phase publishes a Beta or Final version. Phase 28 creates the next project version when a musical moves from beta to release, using the snapshot action this phase provides.

## Depends on

- [Phase 06](06-characters-and-places.md) through [phase 09](09-notes-and-assets.md)

## Decisions

- The working copy stays in the tables from phases 06–09. Those tables are the editable head. Snapshots do not require those phases to have been version-aware when they shipped.
- A **project version** is a frozen tree. Creating one copies acts, scenes, content, songs, characters, ensembles, locations, join rows, credits, notes, and asset metadata into snapshot tables. Asset bytes are not duplicated. The snapshot stores the pathname. Later deletes of a working asset do not delete a pathname still referenced by a frozen version. The Blob delete in phase 09 is changed: delete the object only when no snapshot still cites that pathname.
- Scene revisions and song revisions are also written when a scene or song is saved after this phase, so a small edit can be compared without freezing the whole project. The first time a scene is saved after this phase, the previous body is stored as revision 1 and the save becomes revision 2. A project version records which scene revision and song revision it pinned, and also stores the full copied tree so a pin cannot dangle if a later cleanup runs. The copied tree is the source the side-by-side view reads.
- Versions are numbered per project starting at 1. The working head is not a number. Frozen versions are immutable. The service rejects updates to snapshot rows.
- Who may snapshot: owner and project manager. Who may read: any project role and staff.
- Interpolation of a snapshot uses the character and ensemble names stored in that snapshot, not the live names. Renaming a character after a snapshot does not change the old reading.
- Catalog status and workflow phase are not changed by a snapshot.

## Out of scope

- Diff highlighting beyond showing the two texts. A later polish pass can add a word diff. This phase shows the two rendered scenes or two song records in two columns.
- Licensing a version to a producer. Phase 17 copies a frozen version chosen from this list.
- Automatic snapshots on every keystroke. Scene and song revisions write on explicit save. Project versions write when a person chooses Snapshot, and when phase 28 asks for one.

## Data

Platform-tenant owned, forced row-level security. No public read.

`lab_project_versions`

| Column | Notes |
| --- | --- |
| `id` | |
| `tenant_id`, `project_id` | |
| `number` | Unique per project |
| `label` | Optional text, default empty. Phase 28 sets `beta` or `final`. |
| `created_by` | |
| `created_at` | |

Snapshot tables use the working columns plus `version_id`, and drop the uniqueness rules that apply only to the working head (a snapshot may keep a name the head has since renamed). Prefix them `lab_snap_acts`, `lab_snap_scenes`, `lab_snap_contents`, `lab_snap_songs`, `lab_snap_characters`, `lab_snap_ensembles`, `lab_snap_locations`, `lab_snap_credits`, `lab_snap_notes`, `lab_snap_assets`, plus snap join tables for presence, singers, and scene locations. Each row stores the source id (`source_scene_id`, and so on) so phase 17 can map a copy back to the canonical id.

`lab_scene_revisions`: `id`, `tenant_id`, `project_id`, `scene_id`, `number`, `title`, `content_json`, `created_at`. `content_json` is the ordered rendered and stored bodies at save time.

`lab_song_revisions`: `id`, `tenant_id`, `project_id`, `song_id`, `number`, `title`, `description`, `singer_json`, `created_at`.

`lab_project_versions` also stores `scene_revision_ids` and `song_revision_ids` as text arrays so the pin is visible. The snap tables remain the read model.

## Legacy

Do not version `project_pages`.

## Build order

### 1. Schema

Test first: a producer scope reads no snap rows, and an update against a snap table is rejected by the service.

Add the new tables to `TENANT_TABLES`.

### 2. Service

`src/server/script/version-service.ts`.

- `snapshot(actor, projectId, label)` copies the head in one transaction and returns `{ id, number }`.
- `listVersions`, `getVersion` return the tree for reading.
- `listSceneRevisions`, `listSongRevisions`.
- Extend scene and song save to append a revision when title, content, singers, or presence change. A no-op save does not append.
- `assertMutable` throws on any write whose id is a snap id.

Copying is server-side. The client does not post the tree back.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `POST` | `/api/v1/lab-projects/:id/versions` | Body `{ label? }`. 201. |
| `GET` | `/api/v1/lab-projects/:id/versions` | |
| `GET` | `/api/v1/lab-projects/:id/versions/:versionId` | The frozen tree |
| `GET` | `/api/v1/lab-projects/:id/scenes/:sceneId/revisions` | |
| `GET` | `/api/v1/lab-projects/:id/songs/:songId/revisions` | |

MCP: `lab_project_snapshot`, `lab_project_list_versions`, `lab_scene_list_revisions`.

Route test: a collaborator receives 403 on snapshot and 200 on list. Two snapshots get numbers 1 and 2. A voter on another project receives 404.

### 4. Backend for frontend

The same routes under `/api/bff`. Session required.

### 5. Interface

The project home shows Versions with a Snapshot action for the owner and the project manager. Opening a version is read-only and uses the snapshot names in the script reader. A scene has a control to view a prior revision beside the current rendered scene. A song has the same control.

Playwright: edit a character name, snapshot, edit the name again, open version 1, and see the old name. The working script shows the new name.

## Tests to write first

- The second snapshot number is 2, and snap rows equal the head at that moment.
- After a character rename, version 1 still renders the old name and the head renders the new name.
- A collaborator cannot snapshot.
- Updating a snap row fails.
- Deleting a working asset that a snapshot still cites does not delete the Blob object.
- Producer scope returns no `lab_project_versions`.
