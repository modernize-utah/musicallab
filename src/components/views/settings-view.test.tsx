/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SettingsView } from "@/components/views/settings-view";
import { useUiStore } from "@/stores/ui-store";
import { mockFetch, renderWithQuery } from "@/test/render";

describe("SettingsView", () => {
  it("hides Save branding when the brand load fails", async () => {
    mockFetch({ "/api/bff/brand": { status: 500, body: { error: "Branding could not be loaded" } } });
    renderWithQuery(<SettingsView />);

    expect(await screen.findByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save branding" })).not.toBeInTheDocument();
  });

  it("marks branding edits as unsaved tenant data", async () => {
    mockFetch({
      "/api/bff/brand": {
        body: {
          brand: {
            name: "Harbor High",
            slug: "harbor-high",
            primary: "#18181b",
            foreground: "#fafafa",
            radius: "0.625rem",
            logoUrl: null,
          },
        },
      },
    });
    renderWithQuery(<SettingsView />);
    const name = await screen.findByLabelText("Name");
    await userEvent.type(name, "!");
    expect(useUiStore.getState().tenantDraftDirty).toBe(true);
  });
});
