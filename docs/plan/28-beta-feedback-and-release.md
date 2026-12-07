# Phase 28 — Beta feedback and release

## Outcome

Each beta production submits the feedback the project asked for. When the minimum number of beta productions have done that, the musical enters Polish. The owner and the project manager mark scenes and songs to keep, cut, rewrite, replace, shorten, or lengthen, and the script editors make those changes with the tools from earlier phases. Publishing the result snapshots a new project version, labels it final, and can move the catalog entry to Final.

## Depends on

- [Phase 10](10-versions.md), [phase 16](16-catalog-and-terms.md), and [phase 17](17-producer-license.md)
- The script editors in phases 07 and 08 stay the way changes are made. This phase adds the marks, not a second editor.

## Decisions

- A feedback requirement belongs to the lab project. The owner and the project manager set `instructions` and whether a packet must include an overall comment, which is required by default. Per-scene and per-song comments are optional fields inside the packet, always available, never a reason to block submission by themselves.
- A packet is one row per license. The producer admin or tenant owner submits it. It has `overall` text and optional comments keyed by source scene id and source song id from the copy, so the canonical project can group notes by the snap source id. A license can submit once. A second submit updates the packet until the project enters polish. After polish starts, packets are read-only.
- `enterPolish` requires the count of submitted packets to be at least `min_productions` on the beta terms for the version those licenses copied. It sets `workflow_phase` to `polish` and `catalog_status` to `in_development`. Phase 16 then drops the show from the producer catalog until it is Final and public again. `public_available` is left as it was.
- Marks live on the working head. `target_type` is `scene` or `song`. `mark` is `keep`, `cut`, `rewrite`, `replace`, `shorten`, or `lengthen`. `note` is optional text. Owner and project manager may set marks. A scene or song with no row is treated as `keep` on the list, and the list still shows it so nothing is hidden.
- Both the owner and the project manager confirm the mark list. Either may change a mark, which clears both confirmations.
- `release` requires both confirmations. It calls the phase 10 snapshot with label `final`, sets `workflow_phase` to `released` and `catalog_status` to `final`, and leaves `public_available` unchanged. It does not delete scenes that are marked `cut`. People delete or edit those with the script tools before they release, if that is what they decided. The mark is the decision record. The snapshot is the result. A cut that was never edited remains in the snapshot, and the release is still allowed. The confirmation step is where they agree the head is what they meant.
- Beta versions already frozen stay frozen. Schools that licensed them keep their copy. The new version is what a later Final license copies. Existing beta licenses are not rewritten.

## Out of scope

- Forcing a minimum star rating from schools. The gate is "packet submitted," plus the count against `min_productions`.
- Auto-applying cuts.
- AI rewrites. Notes stay notes.

## Data

Platform-tenant owned, forced row-level security.

`lab_feedback_requirements`: `id`, `tenant_id`, `project_id` unique, `instructions` text, `updated_at`.

`lab_feedback_packets`: `id`, `tenant_id` (platform), `project_id`, `license_id` unique, `producer_tenant_id`, `overall` text, `comments` jsonb, `submitted_by`, `updated_at`.

The packet is stored on the platform so the project owner can read every school's comments. The producer write path checks that the actor's tenant matches `producer_tenant_id` and that the license is theirs. A public scope cannot read packets.

`lab_change_marks`: `id`, `tenant_id`, `project_id`, `target_type`, `target_id`, `mark`, `note` text, `updated_at`. Unique `(project_id, target_type, target_id)`.

`lab_change_confirmations`: `project_id` unique, `tenant_id`, `owner_confirmed`, `pm_confirmed`.

Add the tables to `TENANT_TABLES`.

## Legacy

Do not store feedback on `project_messages`.

## Build order

### 1. Schema

Test first: producer A cannot read producer B's packet through producer scope, and a platform member with no project role cannot list packets. The owner can.

### 2. Service

`src/server/release/release-service.ts`.

- `saveRequirements` for owner or project manager.
- `submitPacket` for the producer admin of that license. The license's version must be the beta version these requirements apply to.
- `enterPolish` counts packets and throws when the count is short. It changes phase and catalog status together.
- `setMark` clears confirmations.
- `confirmMarks` sets the caller's flag.
- `release` snapshots and updates the project when both flags are true.

`countReady(packets, minimum)` is pure.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `PUT` | `/api/v1/lab-projects/:id/feedback-requirements` | |
| `POST` | `/api/v1/productions/:licenseId/feedback` | |
| `POST` | `/api/v1/lab-projects/:id/enter-polish` | |
| `PUT` | `/api/v1/lab-projects/:id/marks` | Body `{ targetType, targetId, mark, note }` |
| `POST` | `/api/v1/lab-projects/:id/marks/confirm` | |
| `POST` | `/api/v1/lab-projects/:id/release` | |

MCP: `lab_feedback_submit`, `lab_mark_set`, `lab_project_release`.

Route test: `enter-polish` with too few packets returns 400 and leaves the phase at `beta_production`. `release` with one confirmation returns 400 and creates no version. `release` with both creates a version labeled `final` and sets catalog status `final`. A school cannot read another school's packet.

### 4. Backend for frontend

The same routes under `/api/bff` with the session. Producer pages call the packet route. The lab project pages call marks and release.

### 5. Interface

`/app/productions/[licenseId]/feedback` is the packet form: overall, and a list of scenes and songs each with an optional comment.

`/app/lab-projects/[id]/polish` lists every scene and every song with the six marks, a note, and the two confirmation controls. Release is enabled only when both are confirmed. The page links to the script editor for the selected scene or song so the actual rewrite happens there. After release, the version list from phase 10 shows the new final snapshot, and the working head is still there for a future edit.

Playwright: with `min_productions` of 1, submit one packet, enter polish, mark a song `shorten`, confirm as both roles, release, and see catalog status Final and a new version. The licensed copy's song title is unchanged if the head title was edited before release.

## Tests to write first

- The packet count gate blocks polish.
- A mark change clears both confirmations.
- Release without both confirmations does not snapshot.
- Release creates one final version and does not alter `prod_songs` on an existing license.
- `cut` does not delete the scene by itself.
- A producer cannot set a mark.
- Packet reads do not cross schools.
