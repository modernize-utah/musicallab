# Phased UX improvements

Improve how Musical Lab looks and feels across every signed-in and public view. Each phase owns one area of responsibility, can ship and be tested alone, and each step inside a phase is one isolated feature that makes the design markedly better.

A step may polish only a state the service actually produces. A clearer control that implies a different outcome — paid shown as pledged, a file acceptance that a replacement already cleared, a door scan that admits a whole order, a save that overwrites a failed load — is a regression. When the truthful interface requires a different product outcome, update the owning phase in `docs/plan/` and its tests in the same change. Do not invent the rule in the view, and do not leave the feature docs promising behavior the screen does not perform.

These phases sit beside the product build order. They do not replace [00-principles.md](../00-principles.md), [development-rules.md](../../development-rules.md), or a product phase’s Outcome. Prefer extending `src/components/common` and `src/components/ui` over one-off markup in a view.

The detailed source review is [phased-ux-rules.md](./phased-ux-rules.md). It inventories views and failure modes from a code reading that predates Phases 1–5. This file is the plan: status, order, and the step to implement. When they disagree about sequence or what is already done, this file wins. Use the rules file for the long acceptance detail, then re-read current main before editing. Line numbers there are review anchors, not permission to patch stale code.

## Design principles

Every step names which principle it serves. The named principles are acceptance questions, not tags.

| Principle | Intent |
| --- | --- |
| **Clarity & Visual Hierarchy** | Within the first screen, what is this view, what matters most, and what is the primary action? Separate primary, secondary, and tertiary with scale, space, weight, and type. Keep the palette restrained: quiet surfaces, then supporting containers, with accent reserved for the action or state that earns it (60-30-10 as a judgment, not a meter). |
| **Consistency & Familiar Patterns** | Reuse the tokens, layout rhythm, status language, and controls people already meet here or expect from comparable products (Jakob’s Law). The same concept keeps the same name and behavior unless a difference is deliberate and explained. |
| **Accessibility First** | Semantic HTML, one logical h1, labelled sections, keyboard completion, visible focus, descriptive names, errors tied to fields, and status that is announced. Normal text at least 4.5:1; large text and meaningful non-text indicators at least 3:1, in both themes and under tenant brand. WCAG 2.2 AA. Axe is a supplement. `e2e/fixtures.ts` disables `color-contrast`, so a green axe run is not a contrast pass. |
| **Responsive, Mobile-First Layout** | Usable at 320px, a phone width, 200% zoom, and desktop, with no horizontal page overflow or clipped dialog. Readable line length for prose. Primary touch actions about 44px where space allows; 24px is the WCAG floor, not the goal. |
| **Speed & System Feedback** | Something meaningful is visible immediately, with space reserved so content does not jump. Pending is named, unsafe repeat submits are blocked, and success or failure is announced beside the control. A toast alone is not the record for money, release, listing, check-in, or any other consequence a test must prove. LCP ≤ 2.5s, CLS ≤ 0.1, and INP ≤ 200ms are budgets to measure on representative pages, not claims from reading code. |
| **Progressive Disclosure & Low Cognitive Load** | The first view shows the current task. Advanced controls stay discoverable and out of the way. Long scripts, rosters, and filters become scannable when scale requires it. Requirements are visible before submit. |
| **User Control & Forgiveness** | Cancel, back, edit, undo, or recover when the domain allows it. Irreversible actions name the exact target and consequence and ask for confirmation. Drafts survive pending, error, and navigation when that is reasonable. Validation names the fix. |

### Visual, feedback, and motion rules

Keep Geist and the theme tokens. Do not add a second font, one-off page-background hex values, decorative gradients, or status colors outside the shared semantic set. Use size, weight, and space before color. Status is a word plus tone. One primary action per decision area; name repeated primaries by their target. Destructive actions stay readable, including in dark theme.

Start from one readable column. Tables either become labelled stacked rows or sit in a named, keyboard-focusable scroll region. Long titles, emails, tokens, file names, and lyrics wrap at the component that sizes them. Media reserves its aspect ratio and has a useful alternative text or a named download.

Honor `prefers-reduced-motion` and `color-scheme`. Focus is the keyboard-equivalent state; hover may add to it. An optimistic update must roll back and then match the server. Loading uses the view’s label and approximate layout. An empty list during pending reads as “none” and is the wrong state.

Preserve the current interface contracts unless a step explicitly changes them: `PageContainer` widths and section gap; `PageHeader` as the single h1; `PageSection` as the labelled h2; `FormField` hint and error wiring; `FormError` as `alert` and `FormStatus` as `status`; `LoadingState`, `EmptyState`, `ErrorState`, and `QueryState`; `ConfirmButton` for irreversible actions; `StatusBadge` text plus tone; one `main` in the app shell; public pages as Server Components with client islands only where someone interacts. Improve those contracts in place.

## How to implement (TDD)

Follow [development-rules.md](../../development-rules.md), [frontend.md](../../frontend.md), [accessibility.md](../../accessibility.md), [theming.md](../../theming.md), and [testing.md](../../testing.md). Read the relevant Next.js guidance in `node_modules/next/dist/docs/` before writing Next.js code. Public pages stay Server Components. Signed-in views use React Query and the BFF. Money stays integer cents through `formatCents`.

A step is done on its own. Later steps may enrich it. They do not finish an outcome the earlier step left unusable. A step may edit a file a neighbor also edits. It must not depend on a component, route, token, or test that only a later phase introduces. If it needs that capability, bring the smallest version into this step and test it here.

Phases may touch the same shared file. Inspect current main before starting. If two phases are in flight, one owner lands the smaller behavior-preserving change first; the other rebases and both rerun their tests. Do not create a second design system or a duplicate component to avoid that coordination.

The source review was code inspection, not a browser session, assistive-technology pass, or performance trace. Re-verify focus rings, target sizes, wrapping, live announcements, and layout shift in a browser. Do not report a token-derived contrast ratio as a WCAG pass or fail.

Where a step says **Decide**, encode the choice with tests. Do not silently keep or reverse a business rule because one version looks cleaner. Record a change of observable behavior in the owning product phase.

1. **Write the failing test first.** Define who can do the thing, in which state, and what changes on screen. Prefer a Jest component or hook test under `src/components/**/*.test.tsx` for roles, names, pending, empty, error, and keyboard behavior. Prefer Playwright under `e2e/` for a composed flow. When the step changes a service rule, write the failing service test first, then the API or BFF, then the interface. A UI-only correction must not invent a table. Schema changes follow the repository’s migration, forced RLS, and database-test rules.
2. **Run it and confirm it fails for the expected reason.** Assert behavior. Good: “after a failed brand GET, Save cannot submit the blank defaults, and Retry issues a new GET.” Weak: “component renders” or “button has class.”
3. **Implement the smallest complete behavior.** Keep server authorization and tenant scoping. A disabled control may explain a dead end. It does not replace the service gate.
4. **Update previous tests in the same change.** Search `e2e/` and `src/**/*.test.{ts,tsx}`, not only the nearest spec. If names, status text, headings, or defaults change, update every assertion that described the old behavior. Scope an old query when a new control makes it ambiguous (two `Pledge` buttons, two `Add note` controls) and add a uniqueness assertion. Do not delete coverage, loosen an assertion only so it passes, narrow Playwright projects, or lower coverage thresholds.
5. **Run the safety net for the blast radius.** Targeted Jest, then the targeted Playwright specs in desktop and mobile projects, then `npm test`. Run `npm run test:db` when schema or RLS changes. A visible change is not verified on Jest alone. Include the happy path, one failure-and-recovery path, and one small-screen path.
6. **A phase is done** when every step’s tests pass, including any open follow-up still listed on that phase, the affected views use the shared primitives, and a person can complete the phase verification without a regression on unrelated product e2e specs.

Do not merge a UX feature whose only coverage is a manual click. If automation cannot show contrast or screen-reader behavior, write down the manual check. Do not cite axe in its place.

## Coverage

A phase is not done while a surface it owns was never considered. Shared primitives are owned once; later phases only consume them.

| Surface | Phase |
| --- | --- |
| Tokens, type, form and query states, primary action, touch and focus baseline | 1 (done) |
| App shell, home, company switch, mobile sheet | 2 (done) |
| Sign-in, callback, sign-up, setup, app error and not-found | 2 follow-up (done) |
| Company-switch cache | 2 follow-up (done) |
| Lab-project and production section navigation | 3 (done) |
| Public home, header, catalog, pitch, campaign, vetting, program | 4 (done); money, vetting rules, and program result re-checked in 7 and 9 |
| Pitch list and editor, standing, staff queue and decision, sponsorship | 5 (done); materials and in-flight follow-ups done |
| Lab project home, script, songs, assets, characters, versions, plan | 6 (done); unsaved script, plan, asset, company, invite, and public ticket, vetting, and licence follow-ups done |
| Campaign desk, demo and beta packages, vetting, terms, polish and release | 7 |
| Productions list, licence acceptance, people, auditions, casts, schedule, announcements, chat, notices, notes, profile, brand, invites | 8 |
| Ticket desk, purchase, door, payment return, program desk | 9 |
| Licensed script, scene reader, script orders | 10 |
| Leftover mutation feedback and measured vitals | 11 |
| Leftover accessibility, contrast, theme choice, and overflow | 12 |

`/app/community` is a redirect, not a community product. Keep or retire it through [29-legacy-removal.md](../29-legacy-removal.md). Do not design a community view in this plan.

## Current baseline

Phases 1–5 shipped on 2026-12-16. Later phases start from that tree, not from the older audit summary.

- **Tokens and primitives:** 60-30-10 tokens and page type utilities in `globals.css` and `src/lib/design-tokens.ts`. `PageActions`, type-scaled `PageHeader` / `PageSection`, hardened form and query states, and 44px mobile button targets, covered by `design-tokens.test.ts` and `common.test.tsx`.
- **Shell and home:** Grouped `AppNav`, header `CompanySwitcher`, next-actions `LabHome`. Section nav groups lab work into Overview, Writing, Planning, and Package, and production work into Script, People, and Schedule plus Casting, Communicate, and Show day.
- **Public:** Landing hero and catalog CTA, catalog rows with status and filters, stronger public pitch type and rating controls, campaign progress, clearer payment-return copy.
- **Pitches:** Deferred create, sectioned editor, unsaved-navigation guard, standing checklist, staff review cards with a confirmed decision save. Materials can be opened or downloaded, the file input resets, and Remove names the material. Save keeps text typed while the request is in flight. A staff decision needs an explicit score and decision. Sponsorship waits for a chosen project manager.
- **Still uneven:** Scene reading still competes with chrome. People and the scene reader miss the 2.5s LCP budget. The decisions in Phases 6–10 are the remaining product-truth work.

---

## Phase 1 — Design system and shared primitives

**Status:** Done (2026-12-16)

**Area of responsibility:** Tokens, typography, color roles, and the reusable page, form, and state building blocks every later phase depends on.

**Outcome:** One token set and one set of common components that encode hierarchy, loading, empty, error, and form feedback. New and updated views can look consistent without inventing local patterns.

**Depends on:** Nothing.

**Out of scope:** Rewriting individual product desks (later phases). Changing product rules or API shapes.

**Evidence:** Platform 60-30-10 tokens and page type utilities live in `globals.css` / `src/lib/design-tokens.ts`. `PageActions`, type-scaled `PageHeader`/`PageSection`, hardened `FormStatus`/`ErrorState`, and 44px mobile button targets are covered by `design-tokens.test.ts` and `common.test.tsx`.

### Steps

1. **Establish a 60-30-10 token map and semantic color roles**
   Extend `:root` / `.dark` in `globals.css` (and any brand override path) so background/surface (~60%), muted structure/secondary (~30%), and a single primary accent (~10%) are explicit. Document intended use (primary CTA vs secondary vs destructive) next to the tokens.
   **Principle:** Clarity & Visual Hierarchy; Consistency & Familiar Patterns.

2. **Define type scale and spacing rhythm for pages**
   Codify heading sizes (`h1`–`h3`), body, and helper text as reusable classes or small helpers used by `PageHeader` / `PageSection`, with comfortable line-length defaults inside `PageContainer`.
   **Principle:** Clarity & Visual Hierarchy; Consistency & Familiar Patterns.

3. **Harden shared query and form feedback primitives**
   Ensure `LoadingState`, `EmptyState`, `ErrorState`, `QueryState`, `FormField`, `FormError`, and `FormStatus` cover the contracts views need (retry, optional action slot, pending button labels). Add Jest coverage in `common.test.tsx` for each contract.
   **Principle:** Consistency & Familiar Patterns; Speed & System Feedback; Accessibility First.

4. **Add a primary-action button convention**
   Document and encode: one primary CTA per header/section; secondary actions use `outline`/`ghost`; destructive uses `ConfirmButton`. Update `PageHeader` examples/tests so implementors cannot casually put three equal filled buttons in a header.
   **Principle:** Clarity & Visual Hierarchy; Consistency & Familiar Patterns; User Control & Forgiveness.

5. **Touch-target and focus baseline**
   Raise interactive targets on small screens to at least 44×44px where controls are primary actions; keep visible `focus-visible` rings; assert in component tests that icon-only controls retain accessible names.
   **Principle:** Accessibility First; Responsive, Mobile-First Layout.

### Re-check before a later phase depends on contrast

These do not reopen the phase unless current main still fails them. Phase 12 owns the leftover sweep; fix a broken primitive here if a later step would otherwise patch it locally.

- Focus indicator at least 3:1 against background, card, and muted surfaces in light and dark, checked with computed styles or a contrast tool.
- Destructive text readable at body size in both themes.
- `StatusBadge` tones follow the same words as `humanize`, so a value such as `checked_in` is not styled as neutral.

### Verification

- Jest: `src/components/common/common.test.tsx` covers states, form invalid association, confirm cancel/confirm, and primary-action / focus naming contracts.
- Contrast of body text and the focus ring checked in light and dark (body text ≥ 4.5:1 against background). Axe-with-contrast-disabled is not that check.
- No product e2e required beyond ensuring existing specs still compile against unchanged selectors.

---

## Phase 2 — App shell, navigation, and home

**Status:** Done (2026-12-16). Cache and auth follow-ups done (2026-12-18).

**Area of responsibility:** Signed-in chrome — sidebar and sheet, account and tenant context, the `/app` home — plus the auth and system routes a person hits before that chrome.

**Outcome:** A person knows where they are, which company is active, and what to do next within one glance of the shell and home. Switching companies cannot leave the previous company’s data on screen or in the next save. Auth and system failures offer a next step.

**Depends on:** Phase 1 tokens and primitives (for styling consistency).

**Out of scope:** Section tabs inside a lab project or production (Phase 3). Public header (Phase 4).

**Evidence:** Grouped `AppNav`, header `CompanySwitcher`, and next-actions `LabHome` ship with unit coverage in `app-shell.test.tsx` / `lab-home.test.tsx`. Communities BFF returns `activeTenantId`. E2e expectations updated in `lab-home.spec.ts` and `legacy-removal.spec.ts`. After a successful switch, tenant-scoped React Query caches are dropped, the header names the new company, and `/app` productions and settings no longer show the previous company’s show or brand. A failed switch keeps the previous company and announces the error. Unsaved branding, notes, or profile edits ask Stay or Discard before the switch. Configured sign-in, callback, sent, sign-up, setup, app error, and not-found each name a next step; a phone-width provider timeout can be retried.

### Steps

1. **Role-aware application nav with clearer grouping**
   Regroup `AppShell` links (Overview, Create, Produce, Catalog, Notices; staff tools separated) so the list is shorter and labeled by job-to-be-done, still filtering staff links by membership. Update `e2e/lab-home.spec.ts` and any nav assertions.
   **Principle:** Clarity & Visual Hierarchy; Progressive Disclosure & Low Cognitive Load; Consistency & Familiar Patterns.

2. **Active company indicator in the header**
   Show the active producer company (or platform) in the shell header with a clear control to switch, instead of burying switch only on home. Keep the existing activate mutation; add tests for label and switch affordance.
   **Principle:** Clarity & Visual Hierarchy; Consistency & Familiar Patterns; User Control & Forgiveness.

3. **Redesign Lab home as a next-actions dashboard**
   Replace the underline link dump in `lab-home.tsx` with hierarchy: greeting, primary next actions (create pitch / open project / open production), then secondary lists and staff panel. Use `PageHeader`, `EmptyState`, and `QueryState`. Update `e2e/lab-home.spec.ts`.
   **Principle:** Clarity & Visual Hierarchy; Progressive Disclosure & Low Cognitive Load; Speed & System Feedback.

4. **Mobile navigation polish**
   Ensure the sheet nav has full-width tap targets, current-page indication, and closes on navigate (already partially present); prevent body scroll lock issues; assert in Playwright or component tests on small viewport.
   **Principle:** Responsive, Mobile-First Layout; Accessibility First.

### Follow-ups

5. **Company switch drops the previous tenant’s cached data** — Done (2026-12-18)
   After a successful switch, no cached brand, productions, notices, profile, or other tenant-scoped query from the previous company renders or is saved as the new one. A failed switch leaves the previous company on screen and says so. Block the switch when a form holds unsaved tenant data.
   **Decide:** Used the existing `/api/bff/communities` `activeTenantId` and POST `/api/bff/tenants/active`. The BFF was not extended.
   **Evidence:** `useCompanies` cancels in-flight queries, drops every cache except communities and platform membership, writes the new active tenant, and navigates to `/app`. The switcher announces `Switching company…` and disables competing switches. Settings, notes, and profile mark unsaved drafts; the header and home ask Stay or Discard. Jest: `use-companies.test.tsx`, `app-shell.test.tsx`, `settings-view.test.tsx`. Playwright desktop and mobile: licensing Harbor High, switching to Musical Lab hides the show and Harbor settings; a 500 on switch keeps Harbor High and `Could not switch company`. Browser: Stay kept `Harbor Browser draft`; Discard then switch showed Musical Lab settings and an empty productions list.
   **Principle:** User Control & Forgiveness; Speed & System Feedback; Clarity & Visual Hierarchy.

6. **Auth, setup, and system routes have a next step** — Done (2026-12-18)
   Configured sign-in fits a phone viewport and recovers from provider, network, and timeout failure. Callback, sent, and sign-up explain what happened and where to go. App error and not-found offer a focusable recovery. Document titles match the visible h1.
   **Decide:** `/app/community` stays a redirect. Do not add a community product.
   **Evidence:** Configured `/sign-in` shows a visible h1, loading status, and a viewport-height iframe. Digest, provider, exchange, offline, and 20s timeout failures offer Try again and Back to home. Callback times out to Back to sign in. Sent and sign-up explain Modernize Utah and link to sign-in. Setup and unconfigured sign-in link home. App error focuses Try again and hides the digest. Unmatched `/app` URLs use the signed-in not-found with a focused overview link. Jest: `embedded-sign-in.test.tsx`, `embedded-callback.test.tsx`, `sign-in-panel.test.tsx`, `setup-required.test.tsx`, `app/error.test.tsx`, `app/not-found.test.tsx`. Playwright desktop and mobile: `e2e/public.spec.ts` phone timeout retry, callback/sent/sign-up copy, unknown routes, and thrown app error focus. Browser: phone timeout showed Try again with no horizontal overflow; callback timeout offered Back to sign in; app not-found and error focused recovery.
   **Principle:** Clarity & Visual Hierarchy; Speed & System Feedback; User Control & Forgiveness; Accessibility First.

### Verification

- Playwright: signed-in home shows primary next actions; nav groups remain reachable; company switch still works (`e2e/lab-home.spec.ts`, `e2e/company.spec.ts`), including the cache follow-up.
- Jest: shell and nav rendering for staff vs member.
- Auth follow-up: phone-width sign-in timeout can be retried; thrown app error focuses Try again (`e2e/public.spec.ts`).

---

## Phase 3 — Project and production section navigation

**Status:** Done (2026-12-16)

**Area of responsibility:** `LabProjectNav` and `ProductionNav` breadcrumbs and section tabs.

**Outcome:** Nested workspaces stay scannable on a phone without an 11-tab horizontal scavenger hunt, while desktop keeps familiar section switching.

**Depends on:** Phase 1. Phase 2 optional but preferred for shell spacing consistency.

**Out of scope:** Redesigning the content of each section page. Hiding a destination the server still allows is a later desk’s job; this phase only groups and identifies current location.

**Evidence:** Lab projects use Overview + Writing/Planning/Package menus; productions keep Script/People/Schedule primary with Casting/Communicate/Show day menus. Active grouped tabs pin into the primary row. Covered by `section-nav.test.tsx`, `openSectionLink` in e2e fixtures, and `e2e/section-nav.spec.ts`.

### Steps

1. **Group lab-project sections by workflow stage**
   Collapse Script/Songs/Assets, Plan/Campaign, Demo/Vetting/Beta/Terms/Polish into disclosed groups or a “More” overflow so Overview plus the current stage stay primary. Preserve deep links. Update layout tests / e2e that click tab labels.
   **Principle:** Progressive Disclosure & Low Cognitive Load; Clarity & Visual Hierarchy; Consistency & Familiar Patterns.

2. **Group production sections by job**
   Keep Script, People, Schedule as primary; park Auditions/Casts, Announcements/Chat, Tickets/Program/Feedback behind grouped overflow or secondary nav. Preserve URLs. Update production e2e navigation helpers in `e2e/fixtures.ts` if they assume a flat tab list.
   **Principle:** Progressive Disclosure & Low Cognitive Load; Responsive, Mobile-First Layout.

3. **Breadcrumb and title ownership consistency**
   Keep section name out of competing `h1`s (already documented); ensure truncated names, `aria-current`, and keyboard access remain correct after grouping.
   **Principle:** Accessibility First; Consistency & Familiar Patterns.

### Re-check

On a narrow viewport, the current grouped tab is scrolled into view and reachable by keyboard, and the page does not scroll horizontally. Direct routes still enforce server denial when a grouped link is absent.

### Verification

- Playwright: open a lab project and a production on a narrow viewport; reach Script, Plan, and Tickets (as applicable) without horizontal page overflow.
- Update any e2e that queried the old flat tab set.

---

## Phase 4 — Public surfaces

**Status:** Done (2026-12-16)

**Area of responsibility:** Marketing home, catalog, public pitch, campaign, vetting, and program pages, and `PublicHeader`.

**Outcome:** Public pages feel branded and scannable; catalog and pitch pages make status and next action obvious without signing in.

**Depends on:** Phase 1.

**Out of scope:** Signed-in editors. The campaign money label is decided in Phase 7 and then applied here if the public words still disagree. Vetting rules and the public program result are finished with Phases 7 and 9.

**Evidence:** Landing hero + Browse catalog CTA; stronger `PublicHeader` brand; `CatalogList` with status badges and filters; public pitch typography + larger ratings; campaign progress bar; clearer payment return. Covered by Phase 4 unit tests and updated `e2e/public.spec.ts`.

### Steps

1. **Public header and brand hierarchy**
   Strengthen Musical Lab as the hero-level signal in `PublicHeader` and landing without turning the first viewport into a dashboard; one CTA (sign in / catalog). Update `e2e/public.spec.ts`.
   **Principle:** Clarity & Visual Hierarchy; Consistency & Familiar Patterns.

2. **Catalog browsing layout**
   Rebuild `catalog/page.tsx` rows with clear title → status → premise → price hierarchy, status using shared badge semantics, and empty state via `EmptyState`. Add light status filter only if it stays progressive (e.g. chips that default to “All”). Update `e2e/catalog.spec.ts`.
   **Principle:** Clarity & Visual Hierarchy; Progressive Disclosure & Low Cognitive Load; Consistency & Familiar Patterns.

3. **Public pitch and rating presentation**
   Make premise, outline, storyline, and materials scan with typography hierarchy; keep the rating control large, labeled, and keyboard-operable (`pitch-rating`). Update `e2e/pitch.spec.ts` / `e2e/rating.spec.ts` selectors as needed.
   **Principle:** Clarity & Visual Hierarchy; Accessibility First; Speed & System Feedback.

4. **Campaign pledge and payment-return clarity**
   Emphasize amount, progress, and the primary pledge CTA. On return, state success or failure with a single recovery path. Update fundraising and Zeffy e2e copy assertions.
   **Principle:** Clarity & Visual Hierarchy; User Control & Forgiveness; Speed & System Feedback.

### Re-check

- Catalog empty is distinct from a failed load.
- A submitted rating announces the new value. Staff score and decision stay off the public pitch ([03-public-ratings.md](../03-public-ratings.md)).
- Public campaign wording waits on the Phase 7 money decision before any further polish of the progress bar.
- Anonymous licence acceptance is Phase 8, not a second public redesign.

### Verification

- Playwright: `e2e/public.spec.ts`, `e2e/catalog.spec.ts`, `e2e/pitch.spec.ts`, `e2e/rating.spec.ts`, `e2e/fundraising.spec.ts` (and payment return where covered).
- No horizontal overflow on 320–375px widths for catalog and pitch.

---

## Phase 5 — Creator: pitches and sponsorship standing

**Status:** Done (2026-12-16). Materials follow-up done (2026-12-18). In-flight edits, explicit decision, and manager follow-up done (2026-12-20).

**Area of responsibility:** Pitch list, pitch editor, standing and eligibility, staff queue and decision, and sponsorship.

**Outcome:** Creating and publishing a pitch feels guided; staff can triage with clear eligibility signals. Edits, materials, decisions, and sponsorship name what actually happened.

**Depends on:** Phase 1. Phase 2 home links remain valid.

**Out of scope:** Lab project script and tools (Phase 6).

**Evidence:** Deferred create dialog + `QueryState` list; progressive pitch editor with materials disclosure and `UnsavedNavLink` / `pitchDraftDirty`; sponsorship checklist panel; staff queue Review cards and confirmed Save decision. A save in flight keeps later keystrokes. An untouched decision form stays empty and cannot record a greenlight. Sponsorship stays disabled until a manager is chosen, and the confirmation names that person. Covered by Jest (`pitch-list`, `pitch-standing`, `pitch-draft`, `unsaved-nav-link`, `staff-queue`, `pitch-editor`, `staff-decision`) and e2e updates in `pitch.spec.ts`, `greenlight.spec.ts`, `sponsor.spec.ts`.

### Steps

1. **Pitch list with empty state and deferred create**
   Primary CTA “New pitch”; create fields in a dialog or sheet or disclosed panel; list rows with status badge and updated date. Replace ad-hoc loading and error with `QueryState`. Update `e2e/pitch.spec.ts` and list component tests.
   **Principle:** Progressive Disclosure & Low Cognitive Load; Clarity & Visual Hierarchy; Consistency & Familiar Patterns.

2. **Pitch editor progressive sections**
   Lead with title and a primary Save or Publish. Put premise, outline, storyline, and materials in clear sections. Keep the materials add-form disclosed until “Add material”. Keep `ConfirmButton` for unpublish. Update pitch e2e.
   **Principle:** Progressive Disclosure & Low Cognitive Load; Clarity & Visual Hierarchy; User Control & Forgiveness.

3. **Unsaved-changes guard on pitch editor**
   Warn on navigate away when the draft differs from server state; offer Stay or Discard. Test with Jest (guard logic) and optionally Playwright.
   **Principle:** User Control & Forgiveness; Speed & System Feedback.

4. **Sponsorship standing as a status panel**
   Present gates (count, average, greenlight, terms) as a checklist with clear pass or fail, not a wall of sentences (`pitch-standing`).
   **Principle:** Clarity & Visual Hierarchy; Consistency & Familiar Patterns.

5. **Staff queue and decision hierarchy**
   Queue cards: title, eligibility badge, key metrics, single “Review” action. Decision page: primary action with confirmation and a readable gate summary. Update `e2e/greenlight.spec.ts`.
   **Principle:** Clarity & Visual Hierarchy; Accessibility First; User Control & Forgiveness.

### Follow-ups

6. **Materials can be opened, replaced, and removed by name** — Done (2026-12-18)
   Each material shows its kind and a working link or download, or an explicit unavailable state. The file input resets after success and failure. Remove names the material when more than one is present.
   **Decide:** Replacing a file means the input clears so another file can be chosen. There is no replace-material API.
   **Evidence:** The editor and public page offer `Download Score` or `Open Reference`, and they say `This file is unavailable.` or `This link is unavailable.` Duplicate titles become `Remove Harbor theme (1)`. The file input remounts empty after a failed or successful upload. Author and staff stream private files from `/api/bff/pitches/:id/materials/:materialId`. A published file streams from `/api/pitches/:slug/materials/:materialId` with no session; a draft or missing file is 404. Jest: `pitch-editor.test.tsx`, `pitch-service.test.ts`. Playwright desktop and mobile: `e2e/pitch.spec.ts` uploads Score and Chart, reopens an empty file input, and removes one of two Harbor theme materials from the keyboard. Browser: Download Score returned `application/pdf`; keyboard remove left `Second copy.`; 320px public and editor pages had no horizontal overflow.
   **Principle:** Clarity & Visual Hierarchy; User Control & Forgiveness; Speed & System Feedback.

7. **In-flight edits and decisions match what was submitted** — Done (2026-12-20)
   Save, publish, and material mutations do not drop keystrokes typed while a request is in flight. A staff decision requires an explicit score and decision, or a labelled recommendation the person confirms. Sponsorship confirms the chosen manager, not whichever staff row was first.
   **Decide:** Keep the current publish and slug rules in [02-pitch.md](../02-pitch.md) and [04-staff-greenlight.md](../04-staff-greenlight.md). Change them only in those files.
   **Evidence:** A deferred save keeps `Saved premise later` after the request returns, and the editor still says there are unsaved changes. An untouched decision form has an empty score, `Choose a decision`, and a disabled Save decision; the standing stays `Decision: Waiting`. After an explicit score 4 and Greenlit, confirmation says `This records a staff greenlight with score 4.` Project manager starts on `Choose a project manager` and Sponsor stays disabled. Choosing a manager who is not first names that email in the confirmation, and the lab project lists that person as Project manager. Jest: `pitch-editor.test.tsx`, `staff-decision.test.tsx`. Playwright desktop and mobile: `e2e/pitch.spec.ts`, `e2e/greenlight.spec.ts`, `e2e/sponsor.spec.ts`. Browser: delayed save kept the later premise; untouched Save decision stayed disabled; sponsor confirmation named the non-first manager; 320px editor and staff decision pages had no horizontal overflow.
   **Principle:** User Control & Forgiveness; Speed & System Feedback.

### Verification

- Playwright: create, edit, publish, and rate; staff greenlight with an explicit score and decision; materials upload, reopen, and named remove (`e2e/pitch.spec.ts`); sponsorship of a manager who is not first (`e2e/sponsor.spec.ts`).
- Jest: standing checklist rendering; unsaved guard; list empty and create disclosure; material open, unavailable, reset, and named remove; in-flight save keeps later text; untouched decision does not greenlight; manager is not preselected.

---

## Phase 6 — Creator: lab project workspace

**Status:** Done (2026-12-16).

**Area of responsibility:** Lab project home, script editor, songs, assets, characters and credits, notes on the script, versions, and the plan editor.

**Outcome:** Long-form creative tools emphasize content. Secondary forms stay out of the way. Loading, empty, and error match Phase 1. A person can tell what was saved, what is current, and what a destructive action will do.

**Depends on:** Phase 1. Phase 3 navigation grouping is preferred so Script and Plan feel primary.

**Out of scope:** Demo, vetting, beta, terms, and polish desks (Phase 7). Campaign fundraising UI beyond the plan’s own cost display (Phase 7).

**Evidence:** Lab home shows the workflow, a plan section with a distinct error, and an invite status that names the role and the returned link. Script chrome collapses add-act and add-scene once content exists and jumps by scene. A failed singer save retries the same song. Assets keep the error and earlier files. Character delete explains a linked-record refusal. Plan needs and milestones use the existing cash line, and an invalid rate stays in the field. Version pending is a loading status, and an opened version says it is a frozen snapshot. Opening demo creation refreshes the project so the home phase matches. Script, plan, and asset drafts say `You have unsaved changes.` and ask Stay or Discard before section or in-app navigation. A scene hash jump stays on the script. Covered by Jest (`lab-project-home`, `script-editor`, `scene-block`, `asset-library`, `script-sections`, `plan-editor`, `version-actions`, `unsaved-navigation-guard`) and desktop and mobile Playwright (`script`, `company`, `song`, `versions`, `notes`, `fundraising`). The fundraising phase assertion is exact so it waits for the workflow label.

### Steps

1. **Lab project home overview**
   Show workflow phase, a people summary, and one primary invite action. Demote secondary links. An invite success names the role and exposes the link that was created, in a status next to the form. Plan figures on this page link to Plan; an error is distinct from a zero.
   **Principle:** Clarity & Visual Hierarchy; Progressive Disclosure & Low Cognitive Load; Speed & System Feedback.
   **Red test:** From the keyboard, create an invite and observe a status that names the role and a copy or open control, without a false “link saved” when the service returns none. Extend `e2e/sponsor.spec.ts` or `e2e/company.spec.ts`.

2. **Script editor reading and writing chrome**
   Act and scene hierarchy with sticky or clearly separated act titles. Add-act and add-scene forms collapse once content exists. Notes stay adjacent and quieter than dialog. A long script can move by scene without every form expanded. Readers do not see write controls.
   **Decide:** Expose edit, delete, or reorder only when [07-acts-scenes-and-content.md](../07-acts-scenes-and-content.md) already allows it. If the service rejects the action, the screen explains that instead of offering a control that fails. Song creation stays one service outcome: a singer failure must not leave a duplicate song that looks saved.
   **Principle:** Clarity & Visual Hierarchy; Progressive Disclosure & Low Cognitive Load; User Control & Forgiveness.
   **Red test:** A long script jumps to a late scene; read-only shows the text and no add controls. A failed song-singer request does not create a second song. Extend `e2e/script.spec.ts` and `e2e/song.spec.ts`.

3. **Songs and asset library scannability**
   List or grid with titles, type, and empty states. Upload and add flows stay disclosed. The file input’s accept and size guidance match the server. After success the saved file has an identity; the input can select another file. Failure stays on the field and does not toast success.
   **Principle:** Clarity & Visual Hierarchy; Speed & System Feedback; User Control & Forgiveness.
   **Red test:** Upload, see the saved file, upload a second file, then fail a third and assert the form still holds the error and the previous files remain. Extend the asset assertions in `e2e/notes.spec.ts` and `e2e/song.spec.ts`.

4. **Characters, ensembles, locations, and credits**
   Each section loads, empties, and errors on its own. Edit mode has Cancel. Delete confirmation states the real consequence, including a refusal when the record is still linked, and the error stays with that dialog.
   **Decide:** Credits show detail only when the model has it. Owning phase: [06-characters-and-places.md](../06-characters-and-places.md).
   **Principle:** User Control & Forgiveness; Clarity & Visual Hierarchy; Speed & System Feedback.
   **Red test:** Delete a linked character and assert the dialog explains the refusal. A voter sees no edit controls. Extend `e2e/company.spec.ts` and `e2e/script.spec.ts`.

5. **Plan editor structure**
   Needs and milestones are two clear sections. Add forms stay disclosed. Replace raw loading and alert text with shared primitives (`plan-editor.tsx`). Cash figures use the server’s labels, and an empty plan is distinct from a failed load. Invalid quantity, rate, or provider focuses the field and keeps the draft.
   **Decide:** Do not invent a new cash formula. Label the figures [11-planning-and-cost.md](../11-planning-and-cost.md) already defines.
   **Principle:** Consistency & Familiar Patterns; Progressive Disclosure & Low Cognitive Load; Clarity & Visual Hierarchy.
   **Red test:** Add a paid need and see the normalized cash line; submit an invalid rate and assert focus returns to that field with the draft intact. Extend `e2e/fundraising.spec.ts`.

6. **Version compare readability**
   Pending is a status, not “No versions yet.” Compare view labels previous and current, and stays readable on a small screen. Opening a version shows whose snapshot it is and that it is immutable.
   **Decide:** Snapshot permission stays with [10-versions.md](../10-versions.md).
   **Principle:** Clarity & Visual Hierarchy; Responsive, Mobile-First Layout; Speed & System Feedback.
   **Red test:** A slow version list shows a loading status, then two revisions with distinct labels, including at phone width. Extend `e2e/versions.spec.ts`.

### Follow-ups

7. **Unsaved script, plan, and asset drafts stay until Stay or Discard** — Done (2026-12-20)
   Leaving a dirty working script, plan, or asset form asks Stay or Discard. Stay keeps the typed draft. A scene hash jump on the script does not ask.
   **Evidence:** Typing a dialog line, a need title, or an asset label shows `You have unsaved changes.` Overview or Lab project then asks `Discard unsaved changes?`. Stay kept `hello`, `Lyrics`, and `Logo`. A scene-index hash jump did not open that dialog, and the line stayed `hello`. Jest: `unsaved-navigation-guard.test.tsx`, `script-editor.test.tsx`, `plan-editor.test.tsx`, `asset-library.test.tsx`. Playwright desktop and mobile: `e2e/script.spec.ts`. Browser: Stay kept the script line, plan title, and asset label; 320px script, plan, and assets pages had no horizontal overflow.
   **Principle:** User Control & Forgiveness; Speed & System Feedback.

8. **Unsaved campaign, company, invite, polish, program, and announcement drafts stay until Stay or Discard** — Done (2026-12-21)
   The same notice and Stay or Discard guard now covers the campaign story, package, and payment reference; character, ensemble, location, and credit drafts; the lab-home invite form; polish instructions and marks; program look, sponsor, and file drafts; and announcement drafts. Stay keeps the draft. A hash-only jump does not ask.
   **Evidence:** Typing a story, a character name, polish instructions, a sponsor name, or an announcement message shows `You have unsaved changes.`. A section, breadcrumb, or Lab project link then asks `Discard unsaved changes?`, and Stay kept every typed value. Jest: `campaign-editor.test.tsx`, `script-sections.test.tsx`, `polish-desk.test.tsx`, `program-desk.test.tsx`, `announce-form.test.tsx` (full suite 558 passed). Playwright desktop and mobile: `e2e/fundraising.spec.ts`, `e2e/company.spec.ts`, `e2e/release.spec.ts`, `e2e/program.spec.ts`, `e2e/announcements.spec.ts`. The fundraising spec now waits for the notice to clear after Save story, which also stops it racing the package request into a duplicate campaign. The Next dev badge covered bottom-left buttons at phone width and blocked two mobile clicks, so `next.config.ts` sets `devIndicators: false`. IronBee browser and 320px checks were not repeated for this slice.
   **Principle:** User Control & Forgiveness; Speed & System Feedback.

9. **Unsaved demo, beta, terms, vetting, schedule, and audition drafts stay until Stay or Discard** — Done (2026-12-21)
   Demo and beta uploads (a chosen file, a ticked human-made box, or typed tags), terms, vetting rules, a new or edited schedule event, and the new-audition form show `You have unsaved changes.` and ask Stay or Discard before section or in-app navigation. A schedule event keeps its start and end times for the next event, so only a change from the last added event counts as a draft. The public vetting review and licence-acceptance forms sit outside the app shell and are not covered.
   **Evidence:** Jest: `demo-package.test.tsx`, `beta-package.test.tsx`, `terms-desk.test.tsx`, `vetting-desk.test.tsx`, `schedule-board.test.tsx`, `audition-form.test.tsx` (full suite 565 passed; typecheck clean; lint 0 errors). Playwright desktop and mobile: `e2e/demo-package.spec.ts`, `e2e/schedule.spec.ts` (terms and new event), `e2e/vetting.spec.ts`, `e2e/auditions.spec.ts`; each types a draft, opens a section link, sees `Discard unsaved changes?`, chooses Stay, and keeps the value (10 passed). Browser: on the terms desk, Restrictions showed the notice, Overview asked, Stay kept `No cuts to the finale` on `/terms`, Discard went to the project home, and a 320px page had no horizontal overflow; the console had no errors.
   **Principle:** User Control & Forgiveness; Speed & System Feedback.

10. **Unsaved feedback, chat, people, cast, audition-note, script-note, and ticket desk drafts stay until Stay or Discard** — Done (2026-12-21)
   Typed feedback and scene or song comments, a chat message, group name or members, an invite, assignment or relationship email, a new cast or an unplaced person, a staff note on an application, a new or edited script note, and the ticket desk offer, referral code, discount code, and payment forms show `You have unsaved changes.` and ask Stay or Discard before section or in-app navigation. Forms that keep their values after a save (offers, codes, payments, placements, assignments) compare against the last saved values, so a second save of the same value is not a draft and the "already in use" and "already placed" checks still work.
   **Evidence:** Jest: `feedback-form`, `chat-room`, `people-roster`, `cast-board`, `application-review`, `note-thread`, `offers-panel`, `codes-panel`, `payments-panel` tests (full suite 578 passed; typecheck clean; lint 0 errors). Playwright desktop and mobile: `e2e/people.spec.ts`, `e2e/chat.spec.ts`, `e2e/tickets.spec.ts`, `e2e/auditions.spec.ts`, `e2e/release.spec.ts` (feedback), `e2e/zeffy.spec.ts`, `e2e/seating.spec.ts`; each types a draft, opens a section link, sees `Discard unsaved changes?`, chooses Stay, and keeps the value. The first run caught a regression: clearing the person field after a placement broke the "already placed" check, so the cast board now compares against the last placement. `e2e/chat.spec.ts` on a phone never returned to the conversation list while choosing a second person or checking both conversations, and already failed on the earlier commit; it now clicks `Back to conversations` at both points and passes on mobile. Desktop `tickets.spec.ts` failed once on the seller leaderboard and passed on rerun. Browser and 320px checks were not repeated for this slice. Switching ticket desk tabs unmounts the tab and still drops a draft; the guard only covers navigation.
   **Principle:** User Control & Forgiveness; Speed & System Feedback.

11. **Unsaved script order and seat purchase drafts stay until Stay or Discard** — Done (2026-12-21)
   A script order with a changed quantity, recipient, or address, and a seat purchase with picked seats, a changed general admission quantity, or a typed assignee name, show `You have unsaved changes.` and ask Stay or Discard before section or in-app navigation. The script order form keeps its values after an order, so it compares against the last placed order; the notice clears once an order is placed.
   **Evidence:** Jest: `order-scripts.test.tsx` (notice, and cleared after a placed order), `seat-sale.test.tsx` (full suite passes; typecheck clean; lint 0 errors). Playwright desktop and mobile: `e2e/script-delivery.spec.ts` (script order) and `e2e/seating.spec.ts` (picked seats); each opens a section link, sees `Discard unsaved changes?`, chooses Stay, and keeps the value (6 passed). The public ticket sale at `/productions/<id>/tickets` is outside the app shell and is not covered. Switching ticket desk tabs still drops a draft in the tab you leave, because a tab change is not a navigation. Browser and 320px checks were not repeated for this slice.
   **Principle:** User Control & Forgiveness; Speed & System Feedback.

12. **Ticket desk tab switches ask before dropping a draft, and a seating chart draft is protected** — Done (2026-12-21)
   Switching ticket desk tabs while the tab you are on holds unsaved edits now opens `Discard unsaved changes?` with Stay and Discard. Stay keeps the tab and the typed value; Discard switches and drops the draft. Switching with nothing unsaved is unchanged. The new seating chart form (name changed from House, or seat labels typed) shows `You have unsaved changes.` and compares against the last saved chart, because it keeps its values after a save.
   **Evidence:** Jest: new `ticket-desk.test.tsx` (Stay keeps the tab and value, Discard switches, no prompt when clean) and a `seating-panel.test.tsx` case, written failing first. Playwright desktop and mobile: `e2e/tickets.spec.ts` types a referral code, clicks `Payments`, sees the dialog, chooses Stay, and stays on `Codes` with the value; `e2e/seating.spec.ts` passes on both. `tickets.spec.ts` failed at the seller leaderboard on both viewports in the first combined run (the leaderboard showed no referral sales after `Payment recorded`) and passed on rerun on both (desktop 7.1m, mobile 7.1m); this is the same intermittent failure seen once before and is not yet explained. IronBee browser and 320px checks were not repeated for this slice.
   **Principle:** User Control & Forgiveness.

13. **Public ticket sale, vetting review, and licence-acceptance drafts ask before leaving** — Done (2026-12-23)
   These three forms sit outside the app shell, so each now mounts the same Stay or Discard guard and shows `You have unsaved changes.` A typed referral or discount code, a changed quantity, or a changed offer on the public ticket sale; a score or comment on a public vetting review; and a typed company name on licence acceptance all count as drafts. After a placed order or a submitted review, the form compares against what was saved. Accepting terms clears the draft before the page leaves, so the successful navigation is not blocked. A hash jump on the vetting page, including `Go to the review`, does not ask. The public ticket sale now includes the public header, so Catalog and Musical Lab are leave paths the guard can catch.
   **Evidence:** Jest: `ticket-sale.test.tsx`, `vetting-review.test.tsx`, and `accept-terms.test.tsx`, written failing first (notice, Stay keeps the value, hash jump does not ask). Full suite 591 passed; typecheck clean; lint 0 errors. Playwright desktop and mobile: `e2e/tickets.spec.ts`, `e2e/vetting.spec.ts`, and `e2e/license.spec.ts` (8 passed). Each types a draft, opens a leave link, sees `Discard unsaved changes?`, chooses Stay, and keeps the value. Browser: on the licence form, Stay kept `Harbor High`; on the public ticket sale, Stay kept referral `harbor`; on the public vetting review, `Go to the review` did not ask and Stay kept `The book holds together.`; 320px pages for those three forms had no horizontal overflow. The only console error was a later licence attempt on a show that had already reached its production maximum.
   **Principle:** User Control & Forgiveness.

14. **Plan, tickets, campaign, package, program, and announcement desks open on the current list** — Done (2026-12-23)
   The first view of these desks shows the saved list or the current task. Adding a need, milestone, offer, seating chart, referral code, discount code, package, or sponsor, saving an event reminder, uploading a program file, and choosing a package file stay behind a reveal button. People already kept invite, assign, and link behind buttons, and announcements already kept cast and scene filters behind Narrow audience. A revealed form stays open, so an unsaved draft is not hidden.
   **Evidence:** Jest disclosure cases were written failing first, then `plan-editor`, `offers-panel`, `seating-panel`, `codes-panel`, `program-desk`, `campaign-editor`, `announce-form`, `demo-package`, `beta-package`, and `ticket-desk` passed. Full suite 598 passed; typecheck clean; lint 0 errors. Playwright desktop and mobile: `e2e/fundraising.spec.ts`, `e2e/tickets.spec.ts`, `e2e/seating.spec.ts`, `e2e/program.spec.ts`, `e2e/announcements.spec.ts`, `e2e/demo-package.spec.ts`, `e2e/beta-materials.spec.ts`, `e2e/a11y.spec.ts`, and `e2e/zeffy.spec.ts`. The first combined run had 3 failures from database transaction timeouts and the intermittent seller leaderboard; after a server restart, the failed specs passed on both viewports (16 passed). Browser: the tickets desk showed `Add an offer` and no Offer name until that button was used; the program desk showed `Add a sponsor` and `Upload files` with Sponsor name hidden; an editable plan showed `Add a need` and `Add a milestone` with Need title hidden until `Add a need`. Tickets, program, and plan at 320px had no horizontal overflow.
   **Principle:** Progressive Disclosure & Low Cognitive Load; Clarity & Visual Hierarchy.

### Verification

- Playwright: `e2e/script.spec.ts`, `e2e/song.spec.ts`, `e2e/versions.spec.ts`, `e2e/sponsor.spec.ts`, `e2e/fundraising.spec.ts` (plan), `e2e/company.spec.ts` (home and characters).
- Each step: happy path, one failure or refusal, one phone-width path.
- Jest where component structure changed (empty, disclosure, delete refusal).

---

## Phase 7 — Sponsored development desks

**Status:** Done (2026-12-17).

**Area of responsibility:** Campaign editor, demo package, vetting, beta materials, terms desk, and polish / release. The public campaign total, public vetting review, and public listing result use the same words as these desks.

**Evidence:** Money received is the sum of contributions with status `paid`, labeled the same way on the staff campaign desk and the public campaign page. Recording a payment names the package, and an empty reference stays an error without changing the total. Replacing a required demo file clears both acceptances and lists what is still needed. A saved vetting rule survives reload and keeps Enter Beta prep unavailable until that rule is met. Listing waits for a fresh confirmation of the latest version, and an older version cannot list. Editing a confirmed polish mark clears both confirmations, and Release names the next final version. The polish desk reads the shared versions payload, so the page no longer crashes beside the version list. Covered by Jest (`catalog-listing`, `campaign-progress`, `polish-desk`) and desktop Playwright (`fundraising`, `demo-package`, `beta-materials`, `vetting`, `catalog`, `release`, `license`). A 390px pass on the campaign, public campaign, and terms desks did not overflow.

**Outcome:** Checklist-heavy desks read as progress. Accept, list, and release actions state their consequence, and success means the service state a person can see afterward.

**Depends on:** Phase 1. Phase 6 for shared project chrome habits.

**Out of scope:** Producer licence acceptance (Phase 8). A new payment rail.

### Steps

1. **Campaign desk: goal, progress, and truthful money**
   Lead with funding progress and status. Editing fields stay secondary. Package actions are named by package. Record paid confirms the specific pledge. A new failure replaces a stale error.
   **Decide:** The public total and the staff total use one meaning, either pledged commitments or money received, and the label says which. Record the choice in [12-fundraising.md](../12-fundraising.md) and [00-principles.md](../00-principles.md). Apply the same label on the public campaign page from Phase 4.
   **Principle:** Clarity & Visual Hierarchy; Speed & System Feedback; User Control & Forgiveness.
   **Red test:** Public and staff views use the same money words for the same amount. Recording a payment confirms one named row and survives reload. Extend `e2e/fundraising.spec.ts`. Two tenants stay isolated if the aggregate changes.

2. **Demo and beta package checklists**
   Slot rows show status, one upload control tied to that slot, and authorship constraints when they matter (`slot-upload`). Replacing a required file clears both acceptances and says what is missing. A confirmation checkbox resets for the next file. Accept stays unavailable, with the missing slots named, until the service would accept.
   **Decide:** Keep authorship rules in [13-demo-package.md](../13-demo-package.md) and [15-beta-materials.md](../15-beta-materials.md). The screen does not offer an AI upload the service rejects.
   **Principle:** Clarity & Visual Hierarchy; Progressive Disclosure & Low Cognitive Load; User Control & Forgiveness.
   **Red test:** Accept a complete package, replace a required file, and assert both acceptances are cleared and the missing list is visible. Extend `e2e/demo-package.spec.ts` and `e2e/beta-materials.spec.ts`.

3. **Vetting review workflow**
   Show the saved rule, not a hardcoded default. Met and not-met are text. Starting a round that closes another asks for confirmation. Enter Beta prep is unavailable, with the reason, whenever the service would refuse. The public vetting page states what this review is for, shows progress in text, and can reach the review form without reading the entire script.
   **Decide:** Public reviewers see the same saved thresholds as the desk, and no approval power they do not have. Owning phase: [14-demo-vetting.md](../14-demo-vetting.md).
   **Principle:** User Control & Forgiveness; Clarity & Visual Hierarchy; Progressive Disclosure & Low Cognitive Load.
   **Red test:** Save a tighter rule, reload, and assert Enter is unavailable until the new rule is met. A public reviewer can move to the review form from the top of a long script. Extend `e2e/vetting.spec.ts`.

4. **Terms and catalog listing controls**
   Separate edit from list. Saving signed terms warns that owner and project-manager confirmations clear. List publicly is unavailable until the service’s eligibility is met, and the screen lists what is missing. Success shows the public page or a precise reason the show is not listed.
   **Decide:** Eligibility stays the rule in [16-catalog-and-terms.md](../16-catalog-and-terms.md): latest version, terms kind, both confirmations, production bounds, and the public flag.
   **Principle:** Clarity & Visual Hierarchy; User Control & Forgiveness; Speed & System Feedback.
   **Red test:** Save after both confirmations and assert listing waits for a fresh confirmation. An older version cannot list. Extend `e2e/catalog.spec.ts` and `e2e/license.spec.ts`.

5. **Polish and release desk**
   Mark and note controls match the polish phase; other phases see a read-only explanation. Editing a mark states that both confirmations clear. Release stays unavailable while a mark or confirmation mutation is in flight or the board is stale. The confirm dialog names the version and the consequence. The released view is read-only.
   **Decide:** Release prerequisites stay with [28-beta-feedback-and-release.md](../28-beta-feedback-and-release.md). Use the version list that exists when this step lands; Phase 6 owns the general history redesign.
   **Principle:** User Control & Forgiveness; Clarity & Visual Hierarchy; Speed & System Feedback.
   **Red test:** Confirm marks, edit one, and assert both confirmations clear and Release stays unavailable until both confirm again. Extend `e2e/release.spec.ts`.

### Verification

- Playwright: demo, vetting, beta, release, fundraising, and the public campaign and vetting specs those steps touch.
- Destructive, listing, and release actions require an explicit confirm in UI tests.
- Happy path, one blocked or failure path, and one phone-width path per step.

---

## Phase 8 — Producer operations

**Status:** Done (2026-12-17).

**Evidence:** A signed-out catalog visit returns through sign-in to Accept, a blank company name is a field error, and a $0 beta is shown as free on the list and the show. People opens on the roster, invite and assign stay behind disclosures, Message links name the person, and a guardian-policy error is on the Assignment field. Opening an application marks it seen and the roster says so; placing the same role twice is not a new save. A member who cannot edit the schedule sees that no member feed is listed. Announcement preview goes stale when the body changes, a zero-recipient preview cannot send, and success reports delivered and skipped. Two direct messages have different names, a phone-width open channel shows the composer, and a failed chat load offers retry. Marking a notice read survives reload. A failed skills or brand load leaves Save unavailable, and a brand save survives reload in light and dark. Accepting a production invite names the show and the next destination. Covered by Jest (`notes-view`, `announce-form`, `profile-view`, `settings-view`, `catalog-list`) and desktop Playwright (`license`, `catalog`, `people`, `auditions`, `schedule`, `announcements`, `chat`, `notes`, `settings`). A 390px pass on chat showed the composer and did not overflow.

**Area of responsibility:** Productions list, licence acceptance, people, auditions, casts, schedule, announcements, chat, notices, notes, profile, brand settings, and invite acceptance.

**Outcome:** Day-to-day production screens favor lists and progressive forms. People, messages, and money-adjacent actions name their target. Minors and guardians stay clear and safe by default. A failed load cannot be saved as a blank replacement.

**Depends on:** Phase 1. Phase 3 production nav grouping is preferred. Phase 2’s company-switch follow-up should land before brand or profile saves are trusted across tenants.

**Out of scope:** Tickets, door, and program desk (Phase 9). Scene-reader typography (Phase 10).

### Steps

1. **Productions list and licence acceptance**
   Show the title, status, and an enter action. The accept-terms page shows the terms that the service enforces, the company, the price, and one primary Accept. A signed-out visitor gets a sign-in link that returns to this show, not a form that fails with a raw unauthorized error.
   **Decide:** Acceptance remains the commitment in [17-producer-license.md](../17-producer-license.md) unless that phase adds a separate request step. Beta at $0 is shown as free.
   **Principle:** Clarity & Visual Hierarchy; User Control & Forgiveness; Consistency & Familiar Patterns.
   **Red test:** A signed-out visit returns through sign-in to Accept. A company-name error is associated with the field. Extend `e2e/license.spec.ts`. Update every spec that reuses Accept terms (`tickets`, `zeffy`, `program`, `seating`, `schedule`, `auditions`) when the copy changes.

2. **People roster: scope, invite, assign, relationships**
   The default view is the roster. Invite, assign, and link-guardian stay behind tabs or an Add menu. Each row names the person and position. Message links include the person in the accessible name. The form previews the resolved account before Assign, Link, or Invite.
   **Decide:** Whether People is this production or the whole producer tenant, and document it in [19-production-people-and-minors.md](../19-production-people-and-minors.md). The page description must match the rows. Guardian and minor rules stay server-enforced.
   **Principle:** Progressive Disclosure & Low Cognitive Load; Clarity & Visual Hierarchy; User Control & Forgiveness.
   **Red test:** Two people produce two distinguishable Message links. Assigning shows the resolved name before submit. A guardian-policy error is on the field. Extend `e2e/people.spec.ts`.

3. **Auditions and cast board**
   Publishing an audition is the primary action. The roster shows the real title, window, and applicant count, and can copy the real apply link. Review shows the applicant, answers, and media with useful names. Cast placement pairs person and character, and a duplicate placement is not reported as a new save.
   **Decide:** Opening an application either has no side effect, or it visibly marks the application seen and says so. Encode the choice in [20-auditions.md](../20-auditions.md). Do not mark seen only as an accidental effect of render.
   **Principle:** Clarity & Visual Hierarchy; Speed & System Feedback; User Control & Forgiveness.
   **Red test:** Publish, copy the apply link, submit as an applicant, and return to a roster whose status matches the seen decision. Place the same role twice and assert the second attempt is not a success toast. Extend `e2e/auditions.spec.ts`.

4. **Schedule board calendar readability**
   Event list with date hierarchy. The add form stays disclosed. Edit and delete name the event. A member who cannot edit can still copy a feed URL that contains the events, or the screen explains that no member feed exists.
   **Decide:** Feed rotation and revoke stay the rules in [21-schedule.md](../21-schedule.md).
   **Principle:** Clarity & Visual Hierarchy; Progressive Disclosure & Low Cognitive Load; User Control & Forgiveness.
   **Red test:** A non-editor copies a feed URL; after an editor changes an event, the member view and the feed agree. Extend `e2e/schedule.spec.ts`.

5. **Announcements: audience preview matches the send**
   Default the form to body, position, Preview, and Send. Cast, scene, song, and guardian filters stay behind “Narrow audience”. Preview is bound to the current filters and body and becomes stale when either changes. Send confirms the count. Success reports delivered and skipped, not only “Sent.”
   **Decide:** Whether filters are optional or a mandatory intersection, in [22-announcements.md](../22-announcements.md). Do not default Position to Crew when the intent is unknown.
   **Principle:** Progressive Disclosure & Low Cognitive Load; User Control & Forgiveness; Speed & System Feedback.
   **Red test:** Preview a count, edit the body, and assert Send is blocked until Preview runs again. A zero-recipient preview cannot send. Extend `e2e/announcements.spec.ts`.

6. **Chat room familiar layout**
   Channel list, transcript, and composer. Direct messages are named by the other person. On a phone, choosing a channel shows the composer. Opt-in links to profile. A load failure is distinct from an empty thread, and an unknown chat preference is distinct from off. Send shows pending and can be retried.
   **Decide:** Delivery stays request and response per [23-chat.md](../23-chat.md). Do not add a socket in this step. Minor policy remains the service’s.
   **Principle:** Consistency & Familiar Patterns; Accessibility First; Speed & System Feedback; Responsive, Mobile-First Layout.
   **Red test:** Two direct messages have different names. At phone width the composer is reachable for the open channel, and a failed load offers retry without looking like a conversation with no messages. Extend `e2e/chat.spec.ts`.

7. **Notices and notes**
   Notices show source and read state in text, and mark-read moves focus and survives reload. Notes use `PageHeader` and shared states. Pending and error must not also show “No notes yet.”
   **Decide:** Note edit and delete ship only if [09-notes-and-assets.md](../09-notes-and-assets.md) already supports them.
   **Principle:** Consistency & Familiar Patterns; Speed & System Feedback; Accessibility First.
   **Red test:** Mark a notice read, reload, and assert it stays read and focus is not stranded. A notes load error shows retry and does not show the empty state. Extend `e2e/announcements.spec.ts` and `e2e/notes.spec.ts`.

8. **Profile and brand settings save only what was loaded**
   Profile sections load and save independently. A failed skills, performer, or media GET cannot be submitted as empty data. Chat unknown is distinct from off. Brand settings show the contrast result before save, reject invalid hex, and on load failure stay read-only with retry so a Save cannot replace stored brand with defaults.
   **Decide:** Where tenant brand applies (public, app, auth, program) is recorded in [theming.md](../../theming.md). Program’s white page is called out if it is an exception.
   **Principle:** User Control & Forgiveness; Accessibility First; Speed & System Feedback.
   **Red test:** A failed profile GET leaves Save unavailable. A failed brand GET leaves Save unavailable, and a successful save survives reload in light and dark. Add a settings spec; extend profile assertions in `e2e/people.spec.ts` and `e2e/chat.spec.ts`.

9. **Invite acceptance names the commitment**
   Lab and production invite pages show the project or production, the role, and whose account is joining before Accept. Expired, wrong-account, and unknown tokens explain what to do. Success names what was joined and where to go next.
   **Principle:** Clarity & Visual Hierarchy; User Control & Forgiveness; Speed & System Feedback.
   **Red test:** Accept a production invite from the signed-in account and land on a named destination. An expired token does not show a generic crash. Extend `e2e/people.spec.ts`.

### Verification

- Playwright: people, auditions, schedule, announcements, chat, license, notes, plus the new profile, brand, and invite coverage.
- Jest: disclosure defaults (filters hidden until opened) and the failed-load save guards.
- Two-tenant coverage for switch, people scope, and brand if those payloads change.

---

## Phase 9 — Tickets, seating, door, and program

**Status:** Done (2026-12-17).

**Evidence:** The ticket desk keeps Offers, Seating, Codes, Payments, and Sellers. An admin sees Limit, Remaining, Held, and Sold, and a static cap is labeled as a limit. A duplicate chart stays on the form with “Two seats cannot share a label” and a preview of the seats that would be created; a valid chart saves. A duplicate referral code is a field error with `aria-invalid`. Buy seats shows unit price, quantity, and total before commit; success states the order id, total, and unpaid reservation. Taken seats are named Taken. Public general admission says no seat was chosen. Payment return ignores `paid=1` and a failed checkout config offers Try again. Door defaults to Single ticket, names Ada on check-in, and Whole order lists the party before Confirm. Program QR and upload stay unavailable until save; the public token page shows sans and `#7c3aed` and omits empty headed sections. Covered by Jest (`door-desk`, `seating-panel`, `program-desk`, `offers-panel`, `payment-return`) and desktop Playwright (`tickets`, `seating`, `program`, `zeffy`). A 390px pass on Buy seats and Door kept the controls tappable and did not overflow.

**Area of responsibility:** Ticket desk, buy and seat sale, codes, payments, payment return, door check-in, and the program desk including the public program a token opens.

**Outcome:** Box-office flows are hard to misuse. A buyer sees price and payment state before and after commit. Door check-in admits the ticket the operator named. The public program matches what the desk saved.

**Depends on:** Phase 1. Phase 8 people naming stays available for assignment labels.

**Out of scope:** Zeffy adapter protocol changes ([26-zeffy.md](../26-zeffy.md) owns the rail). Script-delivery reading (Phase 10). Campaign fundraising totals (Phase 7), except shared checkout wording.

### Steps

1. **Ticket desk tab IA, role, and empty guidance**
   Keep Offers, Seating, Codes, Payments, and Sellers. Each tab explains its one job and the empty next step. A seller sees selling information. Manager forms are hidden or explained for roles that cannot use them, and the server still denies the mutation.
   **Decide:** Quantity wording is remaining, held, sold, or an explicit static limit, matching [24-tickets-and-codes.md](../24-tickets-and-codes.md). Do not label a static cap as live inventory.
   **Principle:** Consistency & Familiar Patterns; Progressive Disclosure & Low Cognitive Load; Clarity & Visual Hierarchy.
   **Red test:** An ordinary member does not get a successful offer create. An admin sees the chosen quantity label. Extend `e2e/tickets.spec.ts`.

2. **Offers and codes forms**
   Primary create actions with inline validation. Seating-chart attachment is optional and explained. A duplicate code is an error on the field. Code delivery either can be copied and deactivated or is explained as one-time.
   **Principle:** Clarity & Visual Hierarchy; User Control & Forgiveness.
   **Red test:** Submit a duplicate code and assert the field error. Extend `e2e/tickets.spec.ts`.

3. **Seating setup assist**
   Preview parsed seats and validate before save, keeping the same API. Duplicate and empty charts fail on the form with a named reason.
   **Principle:** Clarity & Visual Hierarchy; Speed & System Feedback; User Control & Forgiveness.
   **Red test:** An invalid chart does not save, and the preview shows the seats that would be created. Extend `e2e/seating.spec.ts`.

4. **Buy tickets, payment, and return**
   The buyer sees the offer, unit price, quantity, and total before committing, and only seats that fit the chosen offer. Taken seats are announced, not dimmed alone. Success states the order id, total, and whether the service recorded a payment or an unpaid reservation. Payment return does not treat a client `paid=1` as proof, and a config or network failure offers retry. General admission does not pretend a seat was chosen.
   **Decide:** Whether internal buy is a reservation or a sale, and whether public tickets and internal buy are one flow or two labelled flows. Record it in [24-tickets-and-codes.md](../24-tickets-and-codes.md) and [26-zeffy.md](../26-zeffy.md).
   **Principle:** Accessibility First; Responsive, Mobile-First Layout; Clarity & Visual Hierarchy; Speed & System Feedback.
   **Red test:** Through the UI, choose a quantity, see the total, place one order, and read a status that matches the service’s payment state. A return with a failed config can be retried. Do not use a direct API payment as the only proof. Extend `e2e/tickets.spec.ts`, `e2e/seating.spec.ts`, and `e2e/zeffy.spec.ts`.

5. **Door desk admits the named ticket**
   Large token field and Check-in. Success and already-in are visually distinct and announced. The default mode checks in a single ticket. Whole-order mode is explicit, lists the tickets, and confirms before marking them.
   **Decide:** Change the default and the group confirm in [25-seating-and-check-in.md](../25-seating-and-check-in.md) if the service today marks the whole order. The screen must not mark everyone and only then warn.
   **Principle:** Speed & System Feedback; Accessibility First; User Control & Forgiveness.
   **Red test:** One token checks in one ticket and announces who. Whole-order mode lists the party before any ticket is marked. Extend `e2e/seating.spec.ts`.

6. **Program desk and public program**
   Save is available before download QR or upload, and those actions explain why they are unavailable. Accent and font preview against the program’s real background. Sponsors can be corrected if the service allows edit or delete; otherwise the screen says add-only. The public token page shows only sections that have content, names downloads, and reserves image space.
   **Decide:** Token rotate and revoke ship only when [27-program.md](../27-program.md) supports them. Brand-on-white exceptions match the Phase 8 theming note.
   **Principle:** Progressive Disclosure & Low Cognitive Load; Clarity & Visual Hierarchy; Accessibility First.
   **Red test:** On first run, QR download is unavailable until save. After save, the public token page shows the saved font and accent and no empty headed section. Extend `e2e/program.spec.ts`.

### Verification

- Playwright: `e2e/tickets.spec.ts`, `e2e/seating.spec.ts`, `e2e/program.spec.ts`, `e2e/zeffy.spec.ts` wherever copy, defaults, or payment status changed.
- Phone width: seat and door controls stay tappable without page-wide horizontal scroll.
- Door, payment, and listing success assertions describe the server outcome.

---

## Phase 10 — Script delivery and reading experience

**Status:** Done (2026-12-17).

**Evidence:** The script index lists scenes under the act and offers Start reading, then Continue reading after a scene is opened. A slow load says “Loading script…” and does not look empty. Next and Previous name the destination scene. Downloads name the PDF. Production notes appear only when the scene has notes. The order form shows the total before submit, keeps the address after a failed submit, and names the order id, quantity, total, and requested status. Covered by Jest (`production-script`, `scene-reader`, `order-scripts`) and mobile Playwright (`script-delivery`). A 390px pass kept the reader and order controls on the page without overflow.

**Area of responsibility:** Production script index, scene reader, downloads, and script orders. This is the phone-first cast experience.

**Outcome:** Reading a scene on a phone is calm and typographically clear. Previous and next name the destination. An order shows its price and can be accounted for after submit.

**Depends on:** Phase 1. Phase 3 production nav (Script primary).

**Out of scope:** Editing the canonical working script (Phase 6).

### Steps

1. **Production script index**
   Act and scene list with a readable hierarchy and a continue-reading affordance. Empty and error stay distinct from loading. Update `e2e/script-delivery.spec.ts`.
   **Principle:** Clarity & Visual Hierarchy; Consistency & Familiar Patterns.
   **Red test:** A production with scenes lists them under the act, and a slow load does not show an empty script. Extend `e2e/script-delivery.spec.ts`.

2. **Scene reader typography and chrome**
   Script lines are the visual focus (measure, leading, speaker weight). Downloads and order-scripts stay secondary. Previous and next are sticky or thumb-reachable on mobile and include the destination in the accessible name (`scene-reader.tsx`). Downloads name type and purpose.
   **Principle:** Clarity & Visual Hierarchy; Responsive, Mobile-First Layout; Accessibility First.
   **Red test:** From a scene, Next names the following scene and moves there. A download control names the file. Extend `e2e/script-delivery.spec.ts` on a mobile project.

3. **Production notes in the reader**
   Notes are visually distinct and quieter than dialog. An empty note state stays quiet.
   **Principle:** Progressive Disclosure & Low Cognitive Load; Clarity & Visual Hierarchy.
   **Red test:** A scene with notes shows them as notes; a scene without notes does not show an empty alert. Extend `e2e/script-delivery.spec.ts`.

4. **Order scripts flow**
   Show quantity, recipient, and a total calculated from the unit price before submit. Success names the order id, quantity, total, and status. Failure keeps the draft. Cancel or track only if that API exists; otherwise say the order cannot be changed here. A person who cannot order gets an explanation and a way back.
   **Decide:** Keep quote and cancel rules in [18-script-delivery.md](../18-script-delivery.md).
   **Principle:** User Control & Forgiveness; Speed & System Feedback; Clarity & Visual Hierarchy.
   **Red test:** Changing quantity updates the total before submit. A failed submit keeps the address. Extend `e2e/script-delivery.spec.ts`.

### Verification

- Playwright: `e2e/script-delivery.spec.ts` on a mobile project viewport.
- No horizontal overflow. Previous and next remain keyboard accessible.

---

## Phase 11 — Leftover feedback and performance

**Status:** Done (2026-12-17).

**Evidence:** Leftover forms use `FormError`, `FormStatus`, `ErrorState`, and labelled `LoadingState`. A failed chat toggle returns to the server value and announces the failure. Removing a pitch material names that material, and cancel leaves both. Codes cannot be removed here because the service has no delete. Production-build vitals under Slow 4G and 4× CPU: catalog LCP 1120ms, CLS 0; people LCP 8876ms, CLS 0.00008; scene reader LCP 3392ms, CLS 0.00008. People and the scene reader miss the 2.5s LCP budget; CLS stays under 0.1. Script Tab INP was 16ms; catalog and people clicks did not emit Event Timing entries in this lab browser. Covered by Jest (`lab-project-list`, `apply-form`, `pitch-editor`, `profile-view`, `version-actions`, `common`) and desktop Playwright (`lab-home`, `catalog`, `pitch`, `chat`, `tickets`).

**Area of responsibility:** Mutation feedback, optimistic updates, undo, and Core Web Vitals on surfaces that earlier phases did not already finish.

**Outcome:** Remaining mutations feel immediate and recoverable. Loading does not look like an empty page. CLS and INP regressions from the UX work are measured.

**Depends on:** The phase that owns a surface ships that surface’s pending, error, and inline status. This phase cleans up what is left and records the measurements. It may start on a desk as soon as that desk’s phase has landed.

**Out of scope:** Backend performance work that does not change what a person sees. Re-deciding money, door, listing, or release feedback that Phases 7 and 9 own.

### Steps

1. **Standardize leftover mutation feedback**
   Success uses a toast plus inline `FormStatus` where the outcome must be testable. Errors use `FormError` or `ErrorState` with retry. Buttons say what is pending. Migrate remaining raw alert paragraphs.
   **Principle:** Speed & System Feedback; Consistency & Familiar Patterns.
   **Red test:** A leftover form that still renders a raw alert instead uses `FormError` or `ErrorState`, and the retry is focusable. Extend `common.test.tsx` and the view’s spec.

2. **Safe optimistic UI for low-risk toggles**
   Optimistic updates only where rollback is easy, such as a preference switch. Payments, release, check-in, listing, and sponsorship are never optimistic. Tests cover rollback.
   **Principle:** Speed & System Feedback; User Control & Forgiveness.
   **Red test:** A failed preference toggle returns to the server value and announces the failure.

3. **Undo or confirm for destructive list actions**
   Removals the service allows (materials, events, codes) use confirm or a toast undo. The confirm names the item.
   **Principle:** User Control & Forgiveness.
   **Red test:** Removing one of two similarly named items confirms that item, and cancel leaves both. Update the affected e2e.

4. **Skeleton parity and reserved space**
   Replace leftover “Loading…” text with `LoadingState` sized to reduce layout shift.
   **Principle:** Speed & System Feedback; Consistency & Familiar Patterns.
   **Red test:** A slow query shows the labelled loading state and does not show the empty state.

5. **Measure the performance budgets**
   On a production build, measure LCP, CLS, and INP for home or catalog, one data-heavy production desk, and a long script view, under agreed throttling. Record the numbers in the PR. Fix layout reservation where a budget fails because this UX work added shift. Do not remove state feedback to improve a score.
   **Principle:** Speed & System Feedback.
   **Red test:** The PR records the three routes and the three metrics. A regression against the budget is called out with the page that caused it.

### Verification

- Jest: optimistic rollback and confirm or undo.
- Playwright smoke: home, catalog, one creator desk, one producer desk, and door or buy, after feedback changes.
- Measured vitals for the three routes in the PR description.

---

## Phase 12 — Leftover accessibility and responsive hardening

**Status:** Done (2026-12-18).

**Evidence:** Audited pages keep one h1, a skip link to `#main`, and no 320px overflow. Confirm cancel returns focus, ticket tabs move with ArrowRight, and the mobile nav sheet returns focus to Open navigation. Theme is an explicit System/Light/Dark menu named `Theme: Dark` (or the active choice); Dark survives reload and System restores the OS preference. Rating buttons are named Rate 1 through Rate 5. Door check-in exposes Token, Mode, and Check in; a successful scan announces `Bea · Checked in 1` and lists `Bea checked in`. Contrast was measured from painted pixels, not axe (`color-contrast` stays disabled): muted-on-muted 5.63 light / 5.88 dark; public body and muted text 16.97 / 6.37 light and 16.73 / 7.6 dark; tenant preview 16.97; destructive text 5.79 light / 5.32 dark after the light token was darkened. Headers wrap so 200% zoom at 320px no longer overflows. VoiceOver and TalkBack were not run; the rating and door notes above are from the accessibility tree. Covered by Jest (`theme-toggle`, `public-header`, `pitch-rating`, `common`, `design-tokens`) and Playwright (`a11y`, `lab-home`, `rating`) on desktop and mobile.

**Area of responsibility:** An AA pass over shells and high-traffic views for issues earlier phases did not already close, including theme choice.

**Outcome:** Keyboard and screen-reader paths work for the primary flows that remain. Contrast and targets meet WCAG 2.2 AA where a phase shipped UI. Layouts hold at 320px. Theme choice states what is active.

**Depends on:** Run this on a phase as it ships. The full leftover pass waits until Phases 2–10 are largely complete.

**Out of scope:** New features and redesign for its own sake. Contrast bugs in a primitive that Phase 1’s re-check still owns.

### Steps

1. **Landmark and heading audit**
   One `h1` per page via `PageHeader`. Sections via `PageSection` or `aria-labelledby`. The skip link still targets `#main`.
   **Principle:** Accessibility First; Consistency & Familiar Patterns.
   **Red test:** Playwright asserts one h1 and a skip link on home, a pitch editor, production people, tickets, and the scene reader.

2. **Keyboard paths for dialogs, sheets, tabs, and menus**
   Focus trap and restore on `ConfirmButton`, the nav sheet, and ticket tabs. A query refetch does not drop focus.
   **Principle:** Accessibility First; User Control & Forgiveness.
   **Red test:** Open a confirm dialog from the keyboard, cancel, and assert focus returns to the trigger.

3. **Contrast and dark-mode sweep**
   Fix muted-on-muted text and dark destructive text that fail AA. Status includes a word, not color alone. Check with computed styles or a contrast tool.
   **Principle:** Accessibility First; Clarity & Visual Hierarchy.
   **Red test:** The PR notes the pairs that were measured in light, dark, and one tenant brand. Axe is additional evidence, not the contrast result.

4. **Responsive overflow and form stacking**
   Fix remaining row forms that crush inputs, contain section-nav overflow, and stack tables or lists on small screens.
   **Principle:** Responsive, Mobile-First Layout.
   **Red test:** At 320px and 200% zoom, audited pages do not scroll horizontally, and a long token or title wraps inside its control.

5. **Names for icon controls, and an explicit theme choice**
   Theme toggle, menu, seat cells, and rating controls have accessible names. Replace an icon-only theme toggle whose name mixes the current state and the next action with an explicit System, Light, and Dark choice that announces the active one and can return to the OS preference.
   **Principle:** Accessibility First; User Control & Forgiveness.
   **Red test:** Keyboard users can set Dark, reload, and see Dark still selected, then return to System and follow `prefers-color-scheme`. Extend the theme-toggle and public-header tests.

### Verification

- Playwright accessibility smoke (landmarks, named controls) on home, pitch editor, production people, tickets, and scene reader.
- Manual VoiceOver or TalkBack spot-check of door check-in and rating, written into the PR.
- 320px assertion: no `document.documentElement.scrollWidth` overflow on audited pages.
- Contrast notes that do not rely on the disabled axe rule.

---

## Suggested build order

| Order | Phase | Ships independently when… |
| --- | --- | --- |
| 1 | Design system and shared primitives | Common tests pass; tokens documented. Done. |
| 2 | App shell, navigation, and home | Lab home and nav e2e pass. Done. Cache and auth follow-ups done. |
| 3 | Project and production section navigation | Nested nav e2e pass on a mobile viewport. Done. |
| 4 | Public surfaces | Public, catalog, and pitch e2e pass. Done. Money words match Phase 7: Money received. |
| 5 | Creator: pitches and sponsorship | Pitch and greenlight e2e pass. Done. Materials follow-up done. In-flight edits, explicit decision, and manager follow-up done. |
| 6 | Creator: lab project workspace | Script, song, character, plan, and version e2e pass, including one failure path each. Done. Unsaved script, plan, asset, company, invite, campaign, polish, program, announcement, demo, beta, terms, vetting, schedule, audition, feedback, chat, people, cast, application-note, script-note, ticket desk, script order, seat purchase, and public leave-warning follow-ups done. Plan, ticket, campaign, package, program, and announcement add forms stay behind a reveal. |
| 7 | Sponsored development desks | Demo, vetting, beta, release, and fundraising e2e pass, including the money, acceptance, listing, and release truth tests. Done. |
| 8 | Producer operations | People, schedule, announce, chat, license, profile, and invite e2e pass. Done. |
| 9 | Tickets, seating, door, and program | Tickets, seating, program, and Zeffy e2e pass, including door default and a real UI purchase. Done. |
| 10 | Script delivery and reading | Script-delivery e2e pass on mobile, including order total. Done. |
| 11 | Leftover feedback and performance | Mutation and undo tests, smoke e2e, and recorded vitals. Done. People and scene-reader LCP miss the 2.5s budget. |
| 12 | Leftover accessibility and responsive hardening | A11y, contrast notes, theme choice, and 320px checks pass on audited routes. Done. |

Phases 6–10 may proceed in parallel after Phase 1, as long as each PR updates the tests it touches and does not fork primitives that belong in `src/components/common`. The Phase 2 cache follow-up has landed, so profile or brand work that saves tenant data can proceed. The public campaign total already uses the Phase 7 label, Money received.

Highest user-harm, when choosing the next step: remaining product-truth decisions in Phases 6–10, starting with scene reading still competing with chrome.

## Implementor checklist (every PR)

- [ ] Failing test written first (Jest and/or Playwright), and it failed for the expected reason.
- [ ] The assertion describes what a person sees, including one failure or recovery and one small screen when the step changes layout or a mutation.
- [ ] Existing tests updated on purpose for new copy, structure, names, and selectors. Ambiguous queries scoped.
- [ ] The step’s named principle is visible in the UI.
- [ ] The screen tells the truth about the service outcome. Any changed product rule is recorded in the owning `docs/plan/` phase.
- [ ] Shared primitives extended in place, not copied into the view.
- [ ] Light and dark contrast checked on changed surfaces with a method other than axe (`color-contrast` is disabled in `e2e/fixtures.ts`).
- [ ] Narrow viewport checked for overflow on changed surfaces.
- [ ] No product Outcome from `docs/plan/01`–`29` regressed. Tenant isolation still holds when a payload or cache changes.
