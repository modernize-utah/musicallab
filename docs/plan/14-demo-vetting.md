# Phase 14 — Demo vetting

## Outcome

The owner and the project manager set a review rule for the book and for each song. Signed-in members leave a score and a comment. When every target has met its rule, the owner and the project manager each mark that target approved. When every target is approved by both, the project enters Beta prep.

## Depends on

- [Phase 13](13-demo-package.md)
- [Phase 10](10-versions.md) so a review can name the version it read

## Decisions

- A rule belongs to one target: the book, or one song. The rule has `min_reviews` (integer, at least 1), `min_score` (integer 1–5 or null), and `require_comment` (boolean). A null `min_score` means any score counts. `require_comment` means the comment is non-empty. The examples in the product brief are both expressible: ten reviews at 4 or above, or ten reviews of any score with a comment.
- Reviews are one row per user per target per project version. The version is the latest snapshot if one exists, otherwise a review is tied to the working head with `version_id` null and is cleared from the "current" set when the next snapshot is taken. Meet-the-rule counts only reviews for the current head: the latest snapshot if the project manager has snapshotted for this round, otherwise `version_id` null. The project manager's action `startVettingRound` snapshots and is the recommended path. The service still accepts head reviews so a small project can collect notes before they learn snapshots. Switching to a snapshot starts a fresh count. Old reviews stay readable.
- Who may review: when `audience` is `public`, any signed-in platform member except the owner. When `audience` is `project`, only users with the voter role may submit a score and only users with the commenter role may submit a comment. A user with both roles may do both. A review that needs a score and the user is only a commenter fails. Default audience is `public`.
- Scores are 1–5 and are not pitch ratings. They do not change sponsorship eligibility.
- Approval flags `owner_approved` and `pm_approved` live on the target for the current round. A new snapshot clears them. Approval is refused while the rule is unmet.
- `enterBetaPrep` requires every target approved by both people and sets `workflow_phase` to `beta_prep` and `catalog_status` to `in_development`.
- Editing the script during vetting uses phases 07 and 08. This phase does not add a second editor. After an edit, the project manager starts a new round if they want the old reviews to stop counting.

## Out of scope

- Beta production feedback from schools. Phase 28.
- Applying an AI rewrite from a comment. Comments are text.

## Data

Platform-tenant owned, forced row-level security.

`lab_vetting_rounds`: `id`, `tenant_id`, `project_id`, `version_id` nullable, `audience` (`public` or `project`), `status` (`open` or `closed`), `created_at`. One open round per project.

`lab_vetting_rules`: `id`, `tenant_id`, `round_id`, `target_type` (`book` or `song`), `song_id` nullable, `min_reviews`, `min_score` nullable, `require_comment`. Unique `(round_id, target_type, song_id)`.

`lab_vetting_reviews`: `id`, `tenant_id`, `round_id`, `target_type`, `song_id` nullable, `user_id`, `score` nullable, `body` text, `created_at`. Unique `(round_id, target_type, song_id, user_id)`.

`lab_vetting_approvals`: `id`, `tenant_id`, `round_id`, `target_type`, `song_id` nullable, `owner_approved`, `pm_approved`. Unique on the target inside the round.

Public pages for an open round with `audience = public` may be read by a signed-in member through the service. Anonymous visitors see that vetting is open and must sign in to review. There is no public policy that returns review bodies to a credential-less query. The server page calls the service with a public-safe summary: counts only, until the viewer is signed in.

## Legacy

Do not store reviews in `project_messages`.

## Build order

### 1. Schema

Test first: a review in producer scope is invisible, and a second open round is rejected.

Add the tables to `TENANT_TABLES`.

### 2. Service

`src/server/vetting/vetting-service.ts`.

- `startRound(actor, { audience })` requires owner or project manager, closes any open round, and opens one. Optional `snapshot` boolean default true calls the version service.
- `setRule` requires owner or project manager.
- `review(actor, input)` enforces audience and role.
- `ruleMet(rule, reviews)` is a pure function.
- `approve(actor, target)` sets the caller's flag when `ruleMet` is true.
- `enterBetaPrep(actor)` checks every current target.

The owner cannot review their own project.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `POST` | `/api/v1/lab-projects/:id/vetting/rounds` | |
| `PUT` | `/api/v1/lab-projects/:id/vetting/rules` | |
| `POST` | `/api/v1/lab-projects/:id/vetting/reviews` | |
| `POST` | `/api/v1/lab-projects/:id/vetting/approvals` | |
| `POST` | `/api/v1/lab-projects/:id/vetting/enter-beta-prep` | |
| `GET` | `/api/v1/lab-projects/:id/vetting` | Rules, counts, flags |

MCP: `lab_vetting_set_rule`, `lab_vetting_review`, `lab_vetting_enter_beta_prep`.

Route test: ten comments with null scores do not meet a rule whose `min_score` is 4. They do meet a rule with `min_score` null and `require_comment` true. `enter-beta-prep` before approvals returns 400 and leaves the phase at `demo_vetting`.

### 4. Backend for frontend

The same paths under `/api/bff`. Session required for every review write. `GET` for a signed-in user returns bodies. The public project page, when one exists, shows counts via a server call.

### 5. Interface

`/app/lab-projects/[id]/vetting` lets the owner and project manager set each rule and the audience, and approve targets whose counts are met. `/vetting/[projectSlug]` lets a signed-in member submit a score and a comment on the book and on each song, and shows the rendered scene text from the round's version when a version exists.

Playwright: set a song rule of one review with a comment and no minimum score, submit that review as a second user, approve as owner and project manager for every target, and see the phase become Beta prep. Use a project with one song so the path stays short.

## Tests to write first

- `ruleMet` covers both example rules and rejects a score below `min_score`.
- The owner cannot review.
- A public round accepts a platform member. A project round rejects them if they lack voter and commenter.
- Approval before the rule is met fails.
- A new round clears the current count without deleting old review rows.
- Producer scope returns no reviews.
