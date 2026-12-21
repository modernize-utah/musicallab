import { readFileSync } from "node:fs";
import { join } from "node:path";
import { meetsTextContrast } from "@/lib/brand";
import { pageType, platformPalette, semanticTokenNames } from "@/lib/design-tokens";

describe("platform design tokens", () => {
  it("keeps body and primary CTA text at WCAG AA contrast in light and dark", () => {
    for (const mode of ["light", "dark"] as const) {
      const palette = platformPalette[mode];
      expect(meetsTextContrast(palette.foreground, palette.background)).toBe(true);
      expect(meetsTextContrast(palette.mutedForeground, palette.background)).toBe(true);
      expect(meetsTextContrast(palette.mutedForeground, palette.muted)).toBe(true);
      expect(meetsTextContrast(palette.primaryForeground, palette.primary)).toBe(true);
      expect(meetsTextContrast(palette.destructiveForeground, palette.destructive)).toBe(true);
    }
  });

  it("names the semantic 60-30-10 token set", () => {
    expect(semanticTokenNames).toEqual(
      expect.arrayContaining([
        "--background",
        "--muted",
        "--primary",
        "--primary-foreground",
        "--ring",
        "--destructive",
      ]),
    );
  });

  it("exports page type scale class names used by page chrome", () => {
    expect(pageType.title).toBe("text-page-title");
    expect(pageType.section).toBe("text-section-title");
    expect(pageType.helper).toBe("text-helper");
  });

  it("declares the type scale utilities and accent roles in globals.css", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    expect(css).toContain("60-30-10");
    expect(css).toContain(".text-page-title");
    expect(css).toContain(".text-section-title");
    expect(css).toContain(".text-helper");
    expect(css).toMatch(/--primary:\s*oklch\(/);
    expect(css).toMatch(/--page-gap:/);
  });
});
