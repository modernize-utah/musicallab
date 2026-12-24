/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UnsavedDraftProvider } from "@/components/common/unsaved-draft";
import { OffersPanel } from "@/components/tickets/offers-panel";
import { mockFetch, renderWithQuery } from "@/test/render";

describe("OffersPanel", () => {
  it("keeps the new offer form closed until Add an offer", async () => {
    mockFetch({
      "/api/bff/productions/lic/offers": { body: { canManage: true, offers: [] } },
    });
    renderWithQuery(<OffersPanel licenseId="lic" charts={[]} chartId="" onChartChange={() => undefined} />);

    expect(await screen.findByText(/No offers yet/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Offer name")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add an offer" }));
    expect(screen.getByLabelText("Offer name")).toBeInTheDocument();
  });

  it("labels the static limit separately from remaining, held, and sold", async () => {
    mockFetch({
      "/api/bff/productions/lic/offers": {
        body: {
          canManage: true,
          offers: [{ id: "offer_1", name: "Adult", priceCents: 1000, quantity: 10, limit: 10, remaining: 7, held: 2, sold: 1 }],
        },
      },
    });
    renderWithQuery(<OffersPanel licenseId="lic" charts={[]} chartId="" onChartChange={() => undefined} />);

    expect(await screen.findByText(/Limit 10/)).toBeInTheDocument();
    expect(screen.getByText(/Remaining 7/)).toBeInTheDocument();
    expect(screen.getByText(/Held 2/)).toBeInTheDocument();
    expect(screen.getByText(/Sold 1/)).toBeInTheDocument();
  });

  it("hides the create form when the caller cannot manage tickets", async () => {
    mockFetch({
      "/api/bff/productions/lic/offers": { body: { canManage: false, offers: [] } },
    });
    renderWithQuery(<OffersPanel licenseId="lic" charts={[]} chartId="" onChartChange={() => undefined} />);

    expect(await screen.findByText(/Only production staff can add offers/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add offer" })).not.toBeInTheDocument();
  });

  it("marks an edited offer as unsaved until it is added", async () => {
    mockFetch({
      "/api/bff/productions/lic/offers": { body: { canManage: true, offers: [] } },
    });
    renderWithQuery(
      <UnsavedDraftProvider>
        <OffersPanel licenseId="lic" charts={[]} chartId="" onChartChange={() => undefined} />
      </UnsavedDraftProvider>,
    );

    await userEvent.click(await screen.findByRole("button", { name: "Add an offer" }));
    const name = screen.getByLabelText("Offer name");
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.clear(name);
    await userEvent.type(name, "Student");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
