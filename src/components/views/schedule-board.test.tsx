/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ScheduleBoard } from "@/components/views/schedule-board";
import { mockFetch, renderWithQuery } from "@/test/render";

const event = {
  id: "ev1",
  title: "Harbor rehearsal",
  kind: "rehearsal",
  startsAt: "2027-05-02T17:00:00.000Z",
  endsAt: "2027-05-02T19:00:00.000Z",
  location: "Gym",
  googleUrl: "https://calendar.google.com/x",
};

function setup() {
  mockFetch({ "/api/bff/productions/lic/events": { body: { canEdit: true, events: [event] } } });
  renderWithQuery(<ScheduleBoard licenseId="lic" />);
}

describe("ScheduleBoard", () => {
  it("marks a new event title as unsaved before it is added", async () => {
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Add an event" }));
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Title"), "Tech week");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });

  it("marks an edited event as unsaved before it is saved", async () => {
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Edit Harbor rehearsal" }));
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Location for Harbor rehearsal"), " annex");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
