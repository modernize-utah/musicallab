/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SeatSale } from "@/components/views/seat-sale";
import { mockFetch, renderWithQuery } from "@/test/render";

function routes(offer: Record<string, unknown>) {
  mockFetch({
    "/api/bff/productions/lic/offers": { body: { canManage: false, offers: [offer] } },
    "/api/bff/productions/lic/charts": {
      body: {
        charts: [
          {
            id: "chart1",
            name: "Main floor",
            seats: [{ id: "seat1", label: "A1", section: "", row: "A", free: true }],
          },
        ],
      },
    },
    "/api/bff/payments/config": { body: { configured: false } },
  });
}

describe("SeatSale", () => {
  it("marks picked seats as unsaved until the order is placed", async () => {
    routes({ id: "offer1", name: "Floor", priceCents: 1000, quantity: 10, chartId: "chart1" });
    renderWithQuery(<SeatSale licenseId="lic" />);

    const seat = await screen.findByLabelText("A1");
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.click(seat);
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });

  it("marks a changed general admission quantity as unsaved", async () => {
    routes({ id: "offer2", name: "General", priceCents: 500, quantity: 10, chartId: null });
    renderWithQuery(<SeatSale licenseId="lic" />);

    const quantity = await screen.findByLabelText("Quantity");
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.clear(quantity);
    await userEvent.type(quantity, "3");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
