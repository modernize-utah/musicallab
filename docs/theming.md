# Theming

Two layers of theme exist. They do different jobs.

## Light and dark

`next-themes` sets the `class` attribute on `html`. The default is dark, and the system preference is available. `ThemeToggle` is a menu of System, Light, and Dark. The trigger is named `Theme: System`, `Theme: Light`, or `Theme: Dark` for the active choice, and System returns to the OS preference.

Surface colors live as CSS variables in `src/app/globals.css`. Components use `bg-background`, `text-foreground`, `bg-card`, `text-muted-foreground`, and `border-border`. Do not add one-off hex colors on page backgrounds.

## Tenant brand

Each tenant stores:

- `brandPrimary` and `brandPrimaryForeground` as hex colors
- `radius` as a `rem` length up to `2rem`
- an optional `https` logo URL

`parseBrandInput` normalizes the colors and rejects the pair unless the contrast ratio is at least 4.5:1. The settings form uses the same function's contrast check and disables save when the pair fails. The server checks again on `PUT /api/bff/brand`.

`BrandStyle` prints a `<style>` tag that sets `--primary`, `--primary-foreground`, `--ring`, and `--radius` on `:root` and `:root.dark`. Values are passed through `parseBrandInput` first, so a stored value cannot break out of the declaration.

Public pages apply that tag when the host is `<slug>.<NEXT_PUBLIC_ROOT_DOMAIN>`. Today that host check runs on the public home page. The signed-in app shell, sign-in, and catalog pages keep the platform tokens. Signed-in branding is edited at `/app/settings` and stored on the tenant row. A failed brand load leaves the form unmounted so Save cannot write the default colors over a stored brand. Invalid hex is rejected before save.

The public program at `/programs/[token]` is an exception: it paints `PROGRAM_PAPER` as the page background and uses the program's own font and accent, not the tenant brand pair.

Shadcn primitives already read these variables. A new component should too.
