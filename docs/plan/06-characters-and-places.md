# Phase 06 — Characters and places

## Outcome

On a lab project, the owner or a collaborator records who created the book, lyrics, music, and arrangements, and they add characters, ensembles, and locations. The project home lists them. Deleting a character that later phases still reference is refused once those references exist. In this phase nothing references them yet, so delete is allowed.

## Depends on

- [Phase 05](05-sponsored-project-and-roles.md)

## Decisions

- Credits are named people plus a kind. The person may be a user id or a display name when they have no account. Kinds: `book`, `lyrics`, `music`, `arrangement`, `other`. A project can have several credits of the same kind.
- A character belongs to one project and has a name and a description. An ensemble belongs to one project and has a name and a description. A location belongs to one project and has a name and a description.
- Many-to-many links to scenes and songs are created in phases 07 and 08. This phase does not add those join tables.
- Names are unique per project after trimming, case-insensitive, among characters, and separately among ensembles and among locations. "Ada" and "ada" conflict. A character and an ensemble may share a name.
- Owner, project manager, and collaborator may write. Voter and commenter may read. Staff may read every project and write any project.

## Out of scope

- Attaching a character to a scene or a song.
- Version history. Phase 10 snapshots these rows.
- Casting people into characters. That is the producer tenant in phase 20.

## Data

Platform-tenant owned, forced row-level security. Readable only through a lab-project role check in the service, on top of the tenant policy.

`lab_credits`

| Column | Notes |
| --- | --- |
| `id` | |
| `tenant_id` | |
| `project_id` | |
| `kind` | `book`, `lyrics`, `music`, `arrangement`, `other` |
| `name` | Display name |
| `user_id` | Nullable |
| `detail` | Text, default empty |
| `position` | Integer |

`lab_characters`

| Column | Notes |
| --- | --- |
| `id` | `char_` prefix |
| `tenant_id`, `project_id` | |
| `name`, `description` | Description default empty |
| `created_at`, `updated_at` | |

`lab_ensembles`

| Column | Notes |
| --- | --- |
| `id` | `ens_` prefix |
| `tenant_id`, `project_id` | |
| `name`, `description` | |
| `created_at`, `updated_at` | |

`lab_locations`

| Column | Notes |
| --- | --- |
| `id` | `loc_` prefix |
| `tenant_id`, `project_id` | |
| `name`, `description` | |
| `created_at`, `updated_at` | |

Unique indexes on `(project_id, lower(name))` for each of the three name tables.

## Legacy

Do not store characters in `project_pages` JSON or as `project_needs`.

## Build order

### 1. Schema

Test first: a collaborator on another project, queried inside the same platform tenant, is rejected by the service, and a producer tenant's scope returns no character rows.

Add the four tables to `TENANT_TABLES`.

### 2. Service

`src/server/script/credit-service.ts` and `src/server/script/company-service.ts` (characters, ensembles, locations). One repository module is fine if the tests stay separate.

- Create, update, delete, and list for each entity.
- `canWriteScript(roles, actor)` is true for owner, project manager, collaborator, and staff.
- `canReadScript` is true for any project role and for staff.
- Delete of a missing id is a 404 from the API, which the service expresses as null.

Duplicate names throw a validation error.

### 3. API and MCP

Under `/api/v1/lab-projects/:id/`:

| Method | Path | Result |
| --- | --- | --- |
| `GET`, `POST` | `credits` | List, create |
| `PATCH`, `DELETE` | `credits/:creditId` | Update, delete |
| `GET`, `POST` | `characters` | |
| `PATCH`, `DELETE` | `characters/:characterId` | |
| `GET`, `POST` | `ensembles` | |
| `PATCH`, `DELETE` | `ensembles/:ensembleId` | |
| `GET`, `POST` | `locations` | |
| `PATCH`, `DELETE` | `locations/:locationId` | |

MCP: `lab_credit_list`, `lab_credit_create`, `lab_character_list`, `lab_character_create`, `lab_ensemble_create`, `lab_location_create`. Arguments include `projectId` and the fields. They do not include `tenantId`. The tool uses the closed-over actor and then checks the project role.

Route test: a voter receives 403 on `POST` and 200 on `GET`. A user with no role receives 404 on `GET`.

### 4. Backend for frontend

The same paths under `/api/bff/lab-projects/:id/...`. Session required. The handlers call the same services.

### 5. Interface

`/app/lab-projects/[id]` gains three sections: Credits, Characters and ensembles, Locations. Each section lists rows and, for people who can write, a form to add and edit. Empty description is allowed. The empty state says no characters yet.

Playwright: the owner adds a book credit, a character, an ensemble, and a location, and a voter session can see them and cannot see the add form.

## Tests to write first

- Case-insensitive duplicate character names fail.
- A voter cannot create a character.
- A collaborator can create one.
- A producer-scoped query returns no `lab_characters`.
- Staff can write on a project where they have no role row.
