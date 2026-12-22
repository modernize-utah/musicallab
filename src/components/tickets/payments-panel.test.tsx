/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UnsavedDraftProvider } from "@/components/common/unsaved-draft";
import { PaymentsPanel } from "@/components/tickets/payments-panel";
import { mockFetch, renderWithQuery } from "@/test/render";

function setup() {
  mockFetch({});
  renderWithQuery(
    <UnsavedDraftProvider>
      <PaymentsPanel onPaid={async () => undefined} />
    </UnsavedDraftProvider>,
  );
}

describe("PaymentsPanel", () => {
  it("marks a typed order number as unsaved until the payment is recorded", async () => {
    setup();
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Order", { exact: true }), "order_1");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });

  it("marks a typed Zeffy reference as unsaved", async () => {
    setup();
    await userEvent.type(screen.getByLabelText("Zeffy reference"), "ZF-1");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
