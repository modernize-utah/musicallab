/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UnsavedDraftProvider } from "@/components/common/unsaved-draft";
import { SeatingPanel } from "@/components/tickets/seating-panel";
import { renderWithQuery } from "@/test/render";

describe("SeatingPanel", () => {
  it("keeps the new chart form closed until Add a chart", async () => {
    renderWithQuery(<SeatingPanel licenseId="lic" charts={[]} canManage onSaved={async () => undefined} />);

    expect(screen.getByText(/No seating charts yet/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Seat labels")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add a chart" }));
    expect(screen.getByLabelText("Seat labels")).toBeInTheDocument();
  });

  it("previews parsed seats and refuses a duplicate chart before save", async () => {
    renderWithQuery(<SeatingPanel licenseId="lic" charts={[]} canManage onSaved={async () => undefined} />);

    await userEvent.click(screen.getByRole("button", { name: "Add a chart" }));
    await userEvent.type(screen.getByLabelText("Seat labels"), "A1\nA1");
    expect(screen.getAllByText("A1").length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole("button", { name: "Save seats" }));
    expect(screen.getByText("Two seats cannot share a label")).toBeInTheDocument();
  });

  it("marks typed seat labels as unsaved until the chart is saved", async () => {
    renderWithQuery(
      <UnsavedDraftProvider>
        <SeatingPanel licenseId="lic" charts={[]} canManage onSaved={async () => undefined} />
      </UnsavedDraftProvider>,
    );

    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add a chart" }));
    await userEvent.type(screen.getByLabelText("Seat labels"), "A1");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
