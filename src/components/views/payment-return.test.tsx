/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import { PaymentReturn } from "@/components/views/payment-return";
import { mockFetch, renderWithQuery } from "@/test/render";

describe("PaymentReturn", () => {
  it("offers retry when payment config fails to load", async () => {
    mockFetch({
      "/api/bff/payments/config": { status: 500, body: { error: "Checkout could not be loaded" } },
      "/api/bff/payments/status?purpose=ticket_order&localId=order_1": {
        body: { payment: { status: "unpaid", amountCents: 1800, reference: "zeffy_1" } },
      },
    });
    renderWithQuery(<PaymentReturn purpose="ticket_order" localId="order_1" />);

    expect(await screen.findByText("This order is unpaid.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});
