---
name: update-master-plan
description: >-
  Update docs/plan/master-plan.md when Musical Lab plan progress changes.
  Use when implementing or finishing a phase in docs/plan, when the user says
  a phase started, advanced, or is done, or after shipping work that changes
  which phase is current or what is completed.
---

# Update the master plan

`docs/plan/master-plan.md` is the only progress tracker. Phase files stay the spec. Update the tracker when progress changes, in the same work as the progress, before you finish.

## When to update

Update after a phase's outcome moves: work toward it landed, or the phase is finished. Skip the update when the change does not move a phase outcome. Legacy community screens, auth fixes, and docs that are not a phase do not count as phase progress.

## How to judge status

Read the phase file's **Outcome** and [README.md](../../../docs/plan/README.md) ("A phase is done when..."). Compare that with what the repository actually does.

- **Done**: a person can complete that phase's outcome without a legacy screen, and a second tenant cannot read the new rows. Partial screens, schema-only work, and tests without the outcome stay `In progress`.
- **In progress**: some of that outcome exists and the rest does not.
- **Not started**: nothing from that outcome is in the product.

Do not mark a later phase done because an earlier one is done. Do not mark a phase done from the legacy community product. That product is listed under "Already shipped, outside the phases" until phase 29 removes it.

## Edit the tracker

1. Set the phase row's **Status** to `Not started`, `In progress`, or `Done`.
2. Replace **Evidence** with one short sentence about what a person can do now, or what is still missing. Leave it empty when the status is `Not started`.
3. Set **Now** to the lowest-numbered phase that is not `Done`, and say whether it is not started or in progress. When phase 29 is `Done`, say the plan is complete.
4. Set **Last updated** to today's date as `YYYY-MM-DD`.

Keep the section order, the four group headings, and the table columns: Phase, Document, Status, Evidence. Do not add phases. Do not rewrite phase files, the README phase list, or `00-principles.md` from this skill.

## Example

Phase 01's home names a signed-in person as a Musical Lab member, and staff see a staff home. The schema has `tenants.kind`, but the home still opens the legacy community app.

- Status: `In progress`
- Evidence: `Platform tenant kind exists. The signed-in home is still the legacy community app.`
- Now stays on phase 01.
