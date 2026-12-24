/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TicketDesk } from "@/components/views/ticket-desk";
import { mockFetch, renderWithQuery } from "@/test/render";
import { useUiStore } from "@/stores/ui-store";

function setup() {
  mockFetch({
    "/api/bff/productions/lic/people": {
      body: { assignments: [], relationships: [], invites: [], members: [], people: [], canManage: true },
    },
    "/api/bff/productions/lic/charts": { body: { charts: [] } },
    "/api/bff/productions/lic/ticket-leaderboard": { body: { leaderboard: [] } },
    "/api/bff/productions/lic/offers": { body: { canManage: true, offers: [] } },
  });
  renderWithQuery(<TicketDesk licenseId="lic" />);
}

describe("TicketDesk", () => {
  beforeEach(() => useUiStore.setState({ pageDraftDirty: false }));

  it("asks before a tab switch drops an unsaved offer, and Stay keeps it", async () => {
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Add an offer" }));
    const name = screen.getByLabelText("Offer name");
    await userEvent.clear(name);
    await userEvent.type(name, "Student");
    await userEvent.click(screen.getByRole("tab", { name: "Codes" }));

    expect(await screen.findByRole("alertdialog", { name: "Discard unsaved changes?" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Stay" }));
    expect(screen.getByLabelText("Offer name")).toHaveValue("Student");
    expect(screen.getByRole("tab", { name: "Offers" })).toHaveAttribute("aria-selected", "true");
  });

  it("switches tabs after Discard", async () => {
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Add an offer" }));
    const name = screen.getByLabelText("Offer name");
    await userEvent.type(name, "x");
    await userEvent.click(screen.getByRole("tab", { name: "Codes" }));
    await userEvent.click(await screen.findByRole("button", { name: "Discard" }));

    expect(screen.getByRole("tab", { name: "Codes" })).toHaveAttribute("aria-selected", "true");
  });

  it("switches tabs without asking when nothing is unsaved", async () => {
    setup();
    await screen.findByRole("button", { name: "Add an offer" });
    await userEvent.click(screen.getByRole("tab", { name: "Codes" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Codes" })).toHaveAttribute("aria-selected", "true");
  });
});
