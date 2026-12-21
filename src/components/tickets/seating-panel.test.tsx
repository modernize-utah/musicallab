/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SeatingPanel } from "@/components/tickets/seating-panel";
import { renderWithQuery } from "@/test/render";

describe("SeatingPanel", () => {
  it("previews parsed seats and refuses a duplicate chart before save", async () => {
    renderWithQuery(<SeatingPanel licenseId="lic" charts={[]} canManage onSaved={async () => undefined} />);

    await userEvent.type(screen.getByLabelText("Seat labels"), "A1\nA1");
    expect(screen.getAllByText("A1").length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole("button", { name: "Save seats" }));
    expect(screen.getByText("Two seats cannot share a label")).toBeInTheDocument();
  });
});
