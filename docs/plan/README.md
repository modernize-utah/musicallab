# Musical Lab plan

Musical Lab is the product this repository is becoming. It is a nonprofit subsidiary of [Modernize Utah](https://modernizeutah.org), hosted at `musicallab.org`. These documents are the build order. They do not replace [development-rules.md](../development-rules.md), [layers.md](../layers.md), or [tenancy-and-security.md](../tenancy-and-security.md). Those still govern how each phase is built.

Progress lives in [master-plan.md](master-plan.md): which phase is current, and which phases are done. Read [00-principles.md](00-principles.md) before any phase. It holds the rules that every phase inherits: who the tenant is, when a pitch can be sponsored, what AI is allowed to touch, and which current tables are legacy.

## Personas

A **Creator** is a person developing an original musical. They write a pitch, and after Musical Lab sponsors it they become the project owner. They work with a staff project manager and with service providers. They do not run a school's production.

A **Producer** is a school or company that accepts terms and receives a frozen copy of one project version. Cast, guardians, the schedule, chat, and tickets live in that producer's tenant.

Musical Lab staff belong to the platform. They greenlight pitches, manage sponsorship, and can be assigned as a project manager. They are not a third persona with a separate product.

## How to build a phase

Each phase is one usable slice. Finish it in this order, and finish each layer before the next one starts:

1. Schema, including forced row-level security.
2. Service, with a failing test written first.
3. Hono API at `/api/v1` and MCP tools on the authenticated server.
4. Backend-for-frontend at `/api/bff`, session cookie only.
5. A screen a person can complete.

The browser never calls `/api/v1`. MCP tools call the same service as Hono and close over the actor from `authenticateRequest`. They do not accept a tenant id in their arguments.

A phase is done when a person can complete its outcome without using a legacy screen, and when a second tenant cannot read the new rows.

## Phase order

Creator path, through sponsorship:

| Phase | Document | Usable outcome |
| --- | --- | --- |
| 01 | [Platform and personas](01-platform-and-personas.md) | Sign in and see Musical Lab. Staff are distinguishable. |
| 02 | [Pitch](02-pitch.md) | Publish a pitch and open its public page. |
| 03 | [Public ratings](03-public-ratings.md) | Rate a pitch and see the count and average. |
| 04 | [Staff greenlight](04-staff-greenlight.md) | Staff accept or reject a pitch against the sponsorship gates. |
| 05 | [Sponsored project and roles](05-sponsored-project-and-roles.md) | An eligible pitch becomes a project with an owner, a project manager, and invited roles. |

Canonical script:

| Phase | Document | Usable outcome |
| --- | --- | --- |
| 06 | [Characters and places](06-characters-and-places.md) | Record creators, characters, ensembles, and locations. |
| 07 | [Acts, scenes, and content](07-acts-scenes-and-content.md) | Write an ordered script whose speaker names come from character ids. |
| 08 | [Songs](08-songs.md) | Attach a song to a scene and to the people who perform it. |
| 09 | [Notes and assets](09-notes-and-assets.md) | Attach director notes and labeled media to the project. |
| 10 | [Versions](10-versions.md) | Read an older scene or song beside the current one. |

Sponsored development:

| Phase | Document | Usable outcome |
| --- | --- | --- |
| 11 | [Planning and cost](11-planning-and-cost.md) | A project manager publishes a roadmap and a cost estimate. |
| 12 | [Fundraising](12-fundraising.md) | A project manager runs a campaign. Funding opens demo creation. |
| 13 | [Demo package](13-demo-package.md) | The book, melody sheets, demos, and backing tracks can be checked off. |
| 14 | [Demo vetting](14-demo-vetting.md) | Reviewers leave feedback until each asset meets its own rule. |
| 15 | [Beta materials](15-beta-materials.md) | Human-made beta assets are accepted and beta production can open. |

Producer path:

| Phase | Document | Usable outcome |
| --- | --- | --- |
| 16 | [Catalog and terms](16-catalog-and-terms.md) | A school browses Beta and Final shows and reads their terms. |
| 17 | [Producer license](17-producer-license.md) | Accepting terms copies a frozen version into the producer tenant. |
| 18 | [Script delivery](18-script-delivery.md) | Read a scene on a phone, download it, or place a print order. |
| 19 | [People and minors](19-production-people-and-minors.md) | Invite a company and link guardians. Members have profiles. |
| 20 | [Auditions](20-auditions.md) | Run auditions into multiple casts, including understudies. |
| 21 | [Schedule](21-schedule.md) | Publish a production calendar as iCal and as a PDF. |
| 22 | [Announcements](22-announcements.md) | Message people by role, scene, song, or family link. |
| 23 | [Chat](23-chat.md) | Opted-in members use groups and direct messages. |
| 24 | [Tickets and codes](24-tickets-and-codes.md) | Sell tickets with referral codes, discount codes, and a leaderboard. |
| 25 | [Seating and check-in](25-seating-and-check-in.md) | Number seats, split a group order, and check a group in with one code. |
| 26 | [Zeffy](26-zeffy.md) | Campaign gifts and ticket orders confirm through Zeffy. |
| 27 | [Program](27-program.md) | Download program data, or publish a live program and its QR code. |
| 28 | [Beta feedback and release](28-beta-feedback-and-release.md) | Mark cuts and rewrites, then publish the next project version. |
| 29 | [Legacy removal](29-legacy-removal.md) | Remove the community-project screens this plan replaces. |

## Catalog status and workflow

The public catalog uses four statuses: Being Vetted, In Development, Beta, and Final. The workflow phase is finer and is what the project home shows to the owner and the project manager.

| Workflow phase | Set by | Catalog status |
| --- | --- | --- |
| Planning | Phase 05 | In Development |
| Demo creation | Phase 12, when funds and providers are in place | In Development |
| Demo vetting | Phase 13, when the demo package is checked off | Being Vetted |
| Beta prep | Phase 14, when every vetting rule is met and approved | In Development |
| Beta production | Phase 15, when beta materials are accepted | Beta |
| Polish | Phase 28, when required beta feedback has arrived | In Development |
| Released | Phase 28, when the next version is published | Final |

A pitch is not a catalog project. Beta and Final appear to producers only when the project is also marked publicly available. That flag defaults to off.

## Open items

Phase 18 leaves the print-on-demand vendor unnamed. Phase 19 leaves the per-state minor table empty except for one default rule. Phase 26 leaves the Zeffy request shape behind one adapter. Those three are open on purpose. Everything else in a phase is decided there.
