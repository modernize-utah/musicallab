# Phase 19 — People and minors

## Outcome

A producer admin invites staff, cast, volunteers, parents, and crew onto a production. They link parent, guardian, and sibling relationships. Each person has a profile with vocal range, training, interests, and media. A member under 18 cannot be marked cast, cannot be a recipient of a production message, and cannot be offered chat until a guardian link exists. The per-state law table has one default row and room for a later review to add states.

## Depends on

- [Phase 17](17-producer-license.md) and [phase 18](18-script-delivery.md)
- Minor rules in [00-principles.md](00-principles.md)

## Decisions

- Company administration reuses tenant membership. `owner` comes from phase 17. `producer_admin` may invite, link relationships, and order scripts. Any member may edit their own profile.
- A production assignment is separate from the tenant role. `prod_assignments.position` is `staff`, `cast`, `volunteer`, `parent`, or `crew`. A person may hold several positions. `cast` on this table means they are in the company, not that they have a character. Characters are assigned in phase 20.
- Invites go by email, expire in 14 days, and carry the positions they will receive on acceptance. The token is stored as a hash. Acceptance creates the tenant membership if needed and the assignment rows.
- Relationships are `parent`, `guardian`, or `sibling`. They are stored in the producer tenant. `parent` and `guardian` name an adult user and a youth user. `sibling` names two users. The service does not infer guardianship from a shared last name.
- The People page for a production lists that license's assignments and open invites. Relationships shown there are the producer tenant's links, so they apply to every production of that company. The page description says both.
- Age is calculated from `UserProfile.birthDate` in the production's time zone, using a date-only comparison. Missing birth date is treated as unknown, and unknown cannot be cast. The person must set a birth date before accepting a cast assignment.
- `minor_policies` holds `state` (text, `default` for the fallback), `guardian_required_under` (integer, default 18), and `chat_limited` (boolean, default true). The resolver uses the production's `state` column when a row exists, and otherwise the `default` row. This phase seeds `default` only. It does not seed Utah or any other state. Adding a state is an insert a later review can make. The app does not ship legal conclusions about a state that has no row.
- Profile fields live on an extended user-scoped profile so they follow the person to another production: `vocal_range`, `training`, `interests`. Media is `profile_media` with kind `image`, `audio`, or `link`. Files use Blob prefix `tenants/<platformTenantId>/profiles/<userId>/`. The row is user-scoped. The service rejects a pathname that does not end in that user id segment.
- Do not extend legacy `GuardianLink`. New links are `prod_relationships`. Phase 29 drops the old table.

## Out of scope

- Audition questions and casting decisions. Phase 20.
- Sending the messages this phase's guard will later allow. Phase 22 checks the same helper.
- A full state-law encoding.

## Data

Producer-tenant owned, forced row-level security, in `TENANT_TABLES`:

`prod_assignments`: `id`, `tenant_id`, `license_id`, `user_id`, `position`, `created_at`. Unique `(license_id, user_id, position)`.

`prod_invites`: `id`, `tenant_id`, `license_id`, `email`, `positions` text array, `token_hash`, `expires_at`, `accepted_at`.

`prod_relationships`: `id`, `tenant_id`, `kind` (`parent`, `guardian`, `sibling`), `from_user_id`, `to_user_id`, `created_at`. For parent and guardian, `from` is the adult and `to` is the youth. Unique on those three identity columns.

`prod_productions` may already be represented by `lab_licenses`. Add `state` text nullable on the producer tenant (`tenants.state`) so the policy resolver has a place to look. Do not put the youth's state only on the license.

`minor_policies`: `id`, `tenant_id` (platform tenant, so staff manage one table), `state` unique, `guardian_required_under`, `chat_limited`. Seed `default`.

User-scoped, in `USER_TABLES`:

Extend the profile with `vocal_range`, `training`, and `interests`, all text default empty.

`profile_media`: `id`, `user_id`, `kind`, `url` text, `pathname` text, `content_type`, `created_at`.

## Legacy

Do not write `guardian_links` or `volunteer_proposals`.

## Build order

### 1. Schema

Test first: producer A cannot read producer B's relationships, and a user-scoped media query for user A returns nothing when the scope user is B.

### 2. Service

`src/server/productions/people-service.ts` and `src/lib/minors.ts`.

- `invite`, `acceptInvite`, `assign`, `removeAssignment`.
- `linkRelationship`. Parent and guardian require the adult's birth date to show they are not under the guardian age.
- `assertMayCast(user, relationships, policy)` and `assertMayMessage` are pure. Phase 22 and phase 23 call them.
- `updatePerformerProfile` updates only the actor's own row.
- `addProfileMedia` checks the blob prefix.

Casting a minor with no guardian relationship throws and writes no assignment.

### 3. API and MCP

| Method | Path | Result |
| --- | --- | --- |
| `POST` | `/api/v1/productions/:licenseId/invites` | |
| `POST` | `/api/v1/productions/invites/accept` | Body `{ token }` |
| `GET` | `/api/v1/productions/:licenseId/people` | |
| `POST` | `/api/v1/productions/:licenseId/relationships` | |
| `PUT` | `/api/v1/me/performer-profile` | |
| `POST` | `/api/v1/me/profile-media` | Metadata after upload |

MCP: `production_invite`, `production_link_guardian`, `performer_profile_update`. No tenant id argument.

Route test: assigning `cast` to a 16-year-old with no guardian returns 400. The same call after a guardian link returns 201. Producer B receives 404.

### 4. Backend for frontend

Mirror the routes under `/api/bff`. Profile media upload is multipart on `POST /api/bff/me/profile-media`, writes Blob, then calls the service. Session required. Invite mail uses Resend. If Resend is unset, the response includes the accept path and the token is not logged.

### 5. Interface

`/app/productions/[licenseId]/people` lists assignments and invites. Admins see the invite form and the relationship form. `/app/profile` edits vocal range, training, interests, and media. A cast assignment that fails the guardian check shows the error on the people page.

Playwright: invite a crew member, accept as that user, add a vocal range, and link a guardian before a minor can be assigned to cast.

## Tests to write first

- Unknown birth date cannot be cast.
- A minor without a guardian cannot be cast.
- A minor with a guardian can be cast.
- The policy resolver uses `default` when `tenants.state` has no row.
- A sibling link does not satisfy the guardian requirement.
- Producer A cannot read producer B's assignments.
- Profile media for another user id is rejected.
