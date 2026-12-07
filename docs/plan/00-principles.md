# Principles

These rules apply to every phase in this folder. A phase file repeats a rule only when that phase is the one that enforces it.

## Identity

Musical Lab is a nonprofit subsidiary of Modernize Utah. The public site is `musicallab.org`. The product name in the interface, metadata, and emails is Musical Lab. Modernize Utah remains the sign-in provider at `https://mu-auth.org`, as described in [authentication.md](../authentication.md).

People sign in with Auth.js. Machines call `/api/v1` and `/mcp` with a `wak_` API key. The browser calls `/api/bff` with the session cookie and never sends that key.

## Tenancy

There are two tenant kinds.

The **platform tenant** is Musical Lab. There is one. Pitches, ratings, staff decisions, lab projects, the canonical script, campaigns, and the public catalog belong to it.

A **producer tenant** is one school or company. A licensed production, its people, guardianship links, auditions, schedule, announcements, chat, tickets, and program belong to it. Licensing copies one frozen project version into that tenant. The copy is immutable. The producer does not gain a login to the canonical rows.

Row-level security stays forced on every new tenant-owned table. The tenant id still comes from the credential, never from a body, query, or header. Follow [tenancy-and-security.md](../tenancy-and-security.md): `findFirst`, `updateMany`, and `deleteMany` inside `withScope`. Register every new table in `src/server/tenancy/tables.ts` and in the migration that enables and forces row-level security.

A platform member can read a published pitch and a publicly available Beta or Final catalog entry without a producer membership. That read uses a public scope, the same idea as today's listed-project scope. It does not set `app.tenant_id` to a producer.

Isolation tests that every phase adds:

- A second producer tenant receives no rows from the first.
- A platform actor whose credential is not the platform tenant receives no platform rows.
- A producer actor receives no canonical script rows, only their frozen copy.

## Names while legacy tables exist

The current `projects` table is the legacy community project. New musicals are stored as `lab_projects` while that table still exists. [Phase 29](29-legacy-removal.md) drops the legacy table. It renames `lab_projects` to `projects` only when that rename is the whole change. If the prefix stays, phase 29 updates this paragraph so the schema and this file agree. Services and routes say "project" to people. Schema and code use the `lab_` prefix until a rename actually ships.

Do not add columns, routes, or MCP tools to these legacy models:

`Project`, `ProjectMembership`, `ProjectLink`, `ProjectPage`, `ProjectEvent`, `ProjectNeed`, `NeedEvent`, `PageNeed`, `VolunteerProposal`, `ProposalAvailability`, `ProjectMessage`, `MessageRecipient`.

`FileAsset` stays the legacy attachment table. New uploads use phase-owned asset tables and the same Blob rule: object keys start with `tenants/<tenantId>/`.

`GuardianLink` is not the production guardian model. Phase 19 specifies the replacement. Leave the old table in place until phase 29.

## Sponsorship gates

A pitch becomes eligible for sponsorship only when all of the following are true:

- Unique public ratings are at least the platform minimum. Default 100.
- The average of those ratings is strictly greater than the platform minimum. Default 4. Compare with integers: `score_sum > minimum_average * rating_count`. An average of exactly 4 does not pass.
- A staff member has greenlit it.
- A staff member has marked it compliant with Musical Lab's terms of service.

The public average does not include the staff score. The staff decision does not create a public rating. The minimum count and the minimum average are columns on the platform tenant so staff can change them without a deploy. Changing them does not rewrite history; eligibility is recomputed.

Sponsorship creates one lab project from that pitch. It is not reversed by a later rating change.

## Catalog

Public catalog status is one of `in_development`, `being_vetted`, `beta`, or `final`, shown as In Development, Being Vetted, Beta, and Final. The mapping from workflow phase to catalog status is in [README.md](README.md).

Producers can browse a project only when `public_available` is true and the status is `beta` or `final`. The flag defaults to false.

## AI and authorship

Musical Lab does not generate or rewrite the book, lyrics, melody, arrangements, produced tracks, or backing tracks. The product has no action that sends script text or music to a model and writes the result back onto the musical.

Allowed uses:

- A **song demo** uploaded during demo creation may be tagged `ai_demo`. That tag is allowed on the demo-audio slot only. Copying an `ai_demo` file into a beta or final slot fails.
- During beta prep, a person may attach an **error report** tagged `ai_flag`. The report is a note. It is not a script edit, and the service rejects any request that would apply it as one.
- Recordings may use digital instruments from a DAW when a person arranged them. The asset is tagged `human`.

Every protected asset stores `authorship` as `human`, `ai_demo`, or `ai_flag`. The service is the check. The client hides disallowed choices and still receives the same rejection if it sends them.

Book, lyric, and melody files are `human` only, in every phase, including demos. Backing tracks are `human` only, in every phase. The phrase "AI for song demos only" means the demo-audio file, not the sheet music and not the backing track.

## Money

Zeffy is the only payment rail. The app stores no card number, bank account, or Zeffy secret in a row that the browser can read. A contribution or ticket order stores a Zeffy reference and a status. Phase 26 is the only phase that talks to Zeffy. Earlier phases record the amount and leave the reference empty until that phase confirms it.

Amounts are integer cents.

## People and minors

App notifications cannot be disabled. Email, SMS, and chat default to off and follow the existing opt-in columns where those columns already mean the same thing. Chat with a person under 18 is limited to linked guardians and staff assigned to that production, until a state rule says otherwise.

Phase 19 adds a `minor_policy` table. The first row is the default: a member under 18 needs a guardian link before they can be cast, messaged, or sold a path into chat. The table is where a later legal review adds a state. This plan does not encode state statutes.

Age comes from `UserProfile.birthDate`. The profile remains user-scoped.

## Roles on a lab project

| Role | Who grants it | What it can do |
| --- | --- | --- |
| `owner` | Created with the project. The pitch author. | Edit the script, decide phase gates together with the project manager, invite collaborator, voter, and commenter. |
| `project_manager` | Platform staff. Must itself be staff. | Roadmap, cost, campaign, packages, service-provider assignments, phase gates together with the owner. |
| `collaborator` | Owner or project manager. | Edit the script and upload assets. Cannot change a phase or a campaign. |
| `voter` | Owner or project manager. | Submit ratings and vetting scores when the round is restricted to the project. |
| `commenter` | Owner or project manager. | Comment when the round is restricted to the project. |
| `service_provider` | Project manager. | Upload assets for an assigned need. Cannot change a phase. |

Public platform members rate published pitches. They review a project during demo vetting when the project manager has left the round open. Restricting a round to voter and commenter roles is a setting on that round.

## Build order

Every phase file lists its own tables, routes, tools, and screen. The order is always:

1. Write the Jest test that fails, including the tenant that must not see the data.
2. Schema and migration, then `TENANT_TABLES`.
3. Service over a repository. Reject a row whose `tenantId` does not match the actor.
4. Hono route and MCP tool. One route test uses two credentials.
5. `/api/bff` route that calls `auth()` and the same service.
6. React Query hook and a client view under `/app`. Public read-only pages stay Server Components.

Do not merge a phase whose only coverage is a manual click. Visible flows also get a Playwright spec, as in [testing.md](../testing.md).

## Legacy removal

Phases 01 through 28 leave the legacy screens working for data already stored there. They do not link the new Musical Lab home to those screens. Phase 29 deletes them after the replacement outcome exists.
