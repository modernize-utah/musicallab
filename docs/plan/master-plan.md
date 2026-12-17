# Master plan

This file is the progress tracker for [the Musical Lab plan](README.md). Phase documents stay the spec. This file records which phase is current and what is finished.

Last updated: 2026-12-15.

## Now

The plan is complete.

## Already shipped, outside the phases

Auth.js sessions through Modernize Utah, tenant membership, private Blob storage, and forced row-level security stay. The community-project, casting-need, volunteer-proposal, guardian-link, and project-message screens are gone. Musicals live in lab projects, and each producer works in its own tenant.

## Phases

Status is `Not started`, `In progress`, or `Done`. The current phase is the lowest number that is not `Done`.

### Creator path

| Phase | Document | Status | Evidence |
| --- | --- | --- | --- |
| 01 | [Platform and personas](01-platform-and-personas.md) | Done | A signed-in person lands on a Musical Lab home that names them as a member, and staff see a Staff region. A producer credential cannot read platform memberships. |
| 02 | [Pitch](02-pitch.md) | Done | A member can write a pitch, attach a note, publish it, and open the public page. Another member does not see that draft, and a producer credential cannot read platform pitches. |
| 03 | [Public ratings](03-public-ratings.md) | Done | A signed-in member can rate a published pitch from 1 to 5. The public page shows the unique count and average, the author sees the sponsorship minimums, and a visitor can read the pitch without rating it. |
| 04 | [Staff greenlight](04-staff-greenlight.md) | Done | Staff can score a published pitch, mark terms compliance, and greenlight or reject it. The pitch shows whether it is eligible for sponsorship, and the public page keeps the staff score out of the average. |
| 05 | [Sponsored project and roles](05-sponsored-project-and-roles.md) | Done | Staff can sponsor an eligible pitch. The author becomes the owner, a staff member is the project manager, and the owner or project manager can invite a collaborator, voter, or commenter. |

### Canonical script

| Phase | Document | Status | Evidence |
| --- | --- | --- | --- |
| 06 | [Characters and places](06-characters-and-places.md) | Done | On a lab project, the owner can record a book credit, a character, an ensemble, and a location. A voter can read them and cannot add one. |
| 07 | [Acts, scenes, and content](07-acts-scenes-and-content.md) | Done | The owner can add an act, a scene, and a dialog line that shows the character's current name. Deleting that character is refused, and the character remains. |
| 08 | [Songs](08-songs.md) | Done | The owner can add a song in a scene, attach singers, link one lyric line, and see that song listed with its scene and singers. A voter does not see the create control. |
| 09 | [Notes and assets](09-notes-and-assets.md) | Done | A writer can attach a director note to a scene and upload a project asset labeled main logo with a branding tag. People on the project can read them, and a signed-out request for the asset is refused. |
| 10 | [Versions](10-versions.md) | Done | The owner can snapshot a script, rename a character, and open version 1 to read the earlier name while the working script shows the new name. |

### Sponsored development

| Phase | Document | Status | Evidence |
| --- | --- | --- | --- |
| 11 | [Planning and cost](11-planning-and-cost.md) | Done | The project manager can add an owner-fulfilled writing need and a paid arranging need, and the page shows a cash goal equal to the arranging line only. |
| 12 | [Fundraising](12-fundraising.md) | Done | The project manager can publish a campaign whose goal is the plan cash total. A visitor can open the campaign, and after paid funds meet the goal and providers are confirmed the project enters Demo creation. |
| 13 | [Demo package](13-demo-package.md) | Done | While the project is in Demo creation, the workers fill the book, a melody sheet, a demo recording, and a backing track for every song, and after both the owner and the project manager check the package off the project enters Demo vetting. |
| 14 | [Demo vetting](14-demo-vetting.md) | Done | The owner and project manager set a review rule for the book and each song. A signed-in member leaves a score and a comment. When both leads approve every target, the project enters Beta prep. |
| 15 | [Beta materials](15-beta-materials.md) | Done | In Beta prep, the book and each song's arrangement, rehearsal score, example track, and backing track are uploaded as human files. An AI demo is refused. After the owner and the project manager both accept, the catalog status is Beta and the show stays off the public catalog. |

### Producer path

| Phase | Document | Status | Evidence |
| --- | --- | --- | --- |
| 16 | [Catalog and terms](16-catalog-and-terms.md) | Done | The owner and the project manager confirm beta terms on a frozen version. The beta price is stored as free. After the show is marked public, the catalog lists it with the premise, price, and restrictions, and a project left non-public is absent. The show page has no license control. |
| 17 | [Producer license](17-producer-license.md) | Done | A signed-in member names a company and accepts public beta terms. The company can read the copied character name, and a person outside that company cannot open the script. |
| 18 | [Script delivery](18-script-delivery.md) | Done | A company member can open one scene, read the interpolated line and the production notes, and download that scene. The owner can place a script order stored at the terms price. |
| 19 | [People and minors](19-production-people-and-minors.md) | Done | A company admin can invite a crew member, that person can accept and save a vocal range, and a minor cannot be cast until a guardian is linked. |
| 20 | [Auditions](20-auditions.md) | Done | Staff can publish an audition, an applicant can send a short video, staff can write a note, and the same person can be placed as principal of one character and understudy of another. |
| 21 | [Schedule](21-schedule.md) | Done | A company admin can add a rehearsal and opening night, download a PDF, and open an iCal feed that lists both. |
| 22 | [Announcements](22-announcements.md) | Done | Staff can send an announcement to crew, that crew member sees the in-app notice, and a cast member does not. |
| 23 | [Chat](23-chat.md) | Done | Two adults can opt in and exchange a direct message, and a third member does not see that channel. |
| 24 | [Tickets and codes](24-tickets-and-codes.md) | Done | An admin can add an offer and a referral code, another person can start an unpaid order, and after staff mark it paid that member is at the top of the leaderboard. |
| 25 | [Seating and check-in](25-seating-and-check-in.md) | Done | A buyer can reserve two seats on one order, assign one to another name, and the door checks both in with the group token. |
| 26 | [Zeffy](26-zeffy.md) | Done | A buyer can check out a ticket order through Zeffy, a wrong amount leaves it unpaid, and staff confirming the matching amount marks it paid. |
| 27 | [Program](27-program.md) | Done | An admin can publish a live program with a sponsor and a placed actor, the public link shows both names, and the CSV includes the character name. |
| 28 | [Beta feedback and release](28-beta-feedback-and-release.md) | Done | A beta production can send the feedback the project asked for, and after both the owner and the project manager confirm the marks the release is Final while the licensed song title stays as it was. |
| 29 | [Legacy removal](29-legacy-removal.md) | Done | The home page names Musical Lab, a signed-in member can open the pitch list, and the old community project paths are gone. |
