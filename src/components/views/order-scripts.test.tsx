/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OrderScripts } from "@/components/views/order-scripts";
import { mockFetch, renderWithQuery } from "@/test/render";

describe("OrderScripts", () => {
  it("updates the total when quantity changes", async () => {
    const user = userEvent.setup();
    mockFetch({});
    renderWithQuery(<OrderScripts licenseId="lic" unitPriceCents={2500} />);

    expect(screen.getByText("Total $25.00")).toBeInTheDocument();
    await user.clear(screen.getByLabelText("Quantity"));
    await user.type(screen.getByLabelText("Quantity"), "3");
    expect(screen.getByText("Total $75.00")).toBeInTheDocument();
  });

  it("keeps the address after a failed submit", async () => {
    const user = userEvent.setup();
    mockFetch({
      "/api/bff/productions/lic/script-orders": { status: 500, body: { error: "Order could not be placed" } },
    });
    renderWithQuery(<OrderScripts licenseId="lic" unitPriceCents={0} />);

    await user.type(screen.getByLabelText("Recipient name"), "Harbor High");
    await user.type(screen.getByLabelText("Address"), "1 Dock Street");
    await user.click(screen.getByRole("button", { name: "Place order" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Order could not be placed");
    expect(screen.getByLabelText("Address")).toHaveValue("1 Dock Street");
    expect(screen.getByLabelText("Recipient name")).toHaveValue("Harbor High");
  });

  it("names the order id, quantity, total, and status after submit", async () => {
    const user = userEvent.setup();
    mockFetch({
      "/api/bff/productions/lic/script-orders": {
        status: 201,
        body: {
          order: {
            id: "order_1",
            quantity: 2,
            unitPriceCents: 0,
            recipientName: "Harbor High",
            address: "1 Dock Street",
            status: "requested",
          },
        },
      },
    });
    renderWithQuery(<OrderScripts licenseId="lic" unitPriceCents={0} />);

    await user.clear(screen.getByLabelText("Quantity"));
    await user.type(screen.getByLabelText("Quantity"), "2");
    await user.type(screen.getByLabelText("Recipient name"), "Harbor High");
    await user.type(screen.getByLabelText("Address"), "1 Dock Street");
    await user.click(screen.getByRole("button", { name: "Place order" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Order order_1 · Quantity 2 · Total $0.00 · requested");
  });

  it("marks an unsent order as unsaved and clears the notice once it is placed", async () => {
    const user = userEvent.setup();
    mockFetch({
      "/api/bff/productions/lic/script-orders": {
        body: { order: { id: "so1", quantity: 1, unitPriceCents: 0, recipientName: "Harbor High", address: "1 Dock Street", status: "requested" } },
      },
    });
    renderWithQuery(<OrderScripts licenseId="lic" unitPriceCents={0} />);

    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Recipient name"), "Harbor High");
    await user.type(screen.getByLabelText("Address"), "1 Dock Street");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Place order" }));
    expect(await screen.findByText(/Order so1/)).toBeInTheDocument();
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
  });
});
