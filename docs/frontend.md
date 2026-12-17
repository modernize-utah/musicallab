# Frontend

## Public pages

`src/app/page.tsx` is a Server Component. It renders real HTML for the heading, the layer cards, and the header. The brand style is a nested server component inside `Suspense` because it reads the `Host` header.

Add a new public page as a Server Component under `src/app`. Fetch public data on the server. Do not mark the page `"use client"` to read a tenant's private rows. A public page that is not inside the app shell wraps its content in `PublicPage`, which renders the page's only `<main id="main">`.

## Signed-in pages

`src/app/app/layout.tsx` is the gate. The app shell renders the single `<main id="main">`. Views under it never render another `<main>`; they start with `PageContainer`.

Views use React Query. Fetch with `apiFetch` from `src/lib/api.ts` and build keys with `queryKeys` from `src/lib/query-keys.ts`, so a mutation can invalidate the same key a view reads. Loading, empty, and error states are part of the view, not an afterthought.

A query that more than one view reads lives in a hook module under `src/hooks/`, one per domain: `use-lab-project`, `use-script`, `use-pitch`, `use-production`, `use-production-people`, `use-tickets`, `use-payments`, and `use-platform`. The hook owns the response type and unwraps the payload, so every reader of a key sees the same shape. Views never copy server data into `useState` from an effect. Seed a form from loaded data by rendering the form only after the data arrives, or keep a draft that falls back to the server value.

Section layouts check access on the server. `src/app/app/lab-projects/[id]/layout.tsx` and `src/app/app/staff/layout.tsx` call `notFound()` for anyone who cannot see the section, and other pages call their service before rendering.

Zustand is for interface state that is not server data. `useUiStore` tracks whether the mobile navigation sheet is open. Do not put notes or the tenant id in Zustand.

## Common components

`src/components/common` holds the building blocks every view uses. Use them before writing markup by hand.

| Component | Use |
| --- | --- |
| `PageContainer` | Page width (`narrow`, `default`, `wide`, `full`) and the vertical rhythm between sections |
| `PageHeader` | The page's one `h1`, a description, a back link, and actions |
| `PageSection` | An `h2` section labelled by its heading |
| `FormField` | Label, description, and error wired to one control with `aria-describedby` and `aria-invalid` |
| `FormError`, `FormStatus` | A failed request (`role="alert"`) or a saved message (`role="status"`) |
| `NativeSelect`, `Checkbox`, `CheckboxGroup` | Styled native controls; a checkbox group is a `fieldset` with a `legend` |
| `LoadingState`, `EmptyState`, `ErrorState`, `QueryState` | The three states of a query |
| `ConfirmButton` | An alert dialog in front of an action that cannot be undone |
| `StatusBadge` | A status word with a tone from `toneFor` |
| `SlotUpload`, `DualConfirmation` | Lab package slots and the owner plus project manager sign-off |

Show a toast with `toast` from `sonner` after a mutation succeeds. Keep the inline `FormStatus` when a test or a screen reader needs the message next to the form.

## Spacing

- `gap-6` between sections of a page. `PageContainer` sets it.
- `gap-4` between fields of a form and between cards in a grid.
- `gap-2` inside a field row: a label and its control, or a row of buttons.
- Headings: `h1` is `text-2xl md:text-3xl font-semibold tracking-tight` (from `PageHeader`); `h2` is `text-lg font-semibold`; `h3` is `text-base font-medium`.

Use the theme tokens: `text-muted-foreground`, `text-destructive`, `border-border`, `bg-muted`. Do not invent token names. Tailwind drops classes that do not resolve.

## Money and enums

Store money as cents. Show it with `formatCents`. Ask for dollars in a form and convert with `Math.round(value * 100)`. Show an enum value with its label, or with `humanize` when there is no label table.

## Layout

The public header is a row on `md` screens and a menu button plus a sheet below that. The app shell shows a sidebar from `md` up and the same sheet below that. Use the primitives in `src/components/ui` before adding a new control.

Stack sections in one column, then use `sm:grid-cols-2` when a pair of cards should sit side by side.

## Providers

`src/components/providers.tsx` wraps the tree in theme, then React Query, and renders the toaster. Public project pages stay Server Components. The page editor is a client view.

## Fonts

Geist and Geist Mono come from `next/font`. `globals.css` names those families with literal strings inside `@theme inline`. Do not point `--font-sans` at `var(--font-sans)` or `var(--font-geist-sans)`. The first is circular. The second is not available when Tailwind parses the file.
