/**
 * Platform design tokens for Musical Lab.
 *
 * 60-30-10 split (light):
 * - ~60% canvas: `--background`, `--card`
 * - ~30% structure: `--muted`, `--secondary`, `--border`, `--sidebar`
 * - ~10% accent: `--primary` (CTAs), `--ring` (focus)
 *
 * Primary is for one filled CTA per header/section. Secondary actions use outline/ghost.
 * Destructive actions use the destructive token via ConfirmButton — never the primary fill.
 *
 * CSS lives in `src/app/globals.css`. Hex pairs below mirror those oklch values for contrast tests.
 */

export const platformPalette = {
  light: {
    background: "#fbfcfd",
    foreground: "#1a1c1f",
    muted: "#eef1f5",
    mutedForeground: "#5c6570",
    primary: "#2f5f8a",
    primaryForeground: "#f7fbff",
    destructive: "#9f1d14",
    destructiveForeground: "#ffffff",
  },
  dark: {
    background: "#14181e",
    foreground: "#f3f5f7",
    muted: "#242a33",
    mutedForeground: "#a8b0ba",
    primary: "#8eb6d9",
    primaryForeground: "#152033",
    destructive: "#f09890",
    destructiveForeground: "#2a0f0c",
  },
} as const;

/** CSS custom properties that encode the 60-30-10 roles. */
export const semanticTokenNames = [
  "--background",
  "--foreground",
  "--muted",
  "--muted-foreground",
  "--secondary",
  "--secondary-foreground",
  "--primary",
  "--primary-foreground",
  "--ring",
  "--destructive",
  "--border",
  "--card",
] as const;

export type SemanticTokenName = (typeof semanticTokenNames)[number];

/** Page type scale class names applied by PageHeader / PageSection. */
export const pageType = {
  title: "text-page-title",
  section: "text-section-title",
  body: "text-body",
  helper: "text-helper",
} as const;
