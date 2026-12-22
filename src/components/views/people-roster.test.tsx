/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PeopleRoster } from "@/components/views/people-roster";
import { mockFetch, renderWithQuery } from "@/test/render";

describe("PeopleRoster", () => {
  it("marks a typed invite email as unsaved until the invite is sent", async () => {
    mockFetch({
      "/api/bff/productions/lic/people": {
        body: { assignments: [], relationships: [], invites: [], members: [], people: [], canManage: true },
      },
    });
    renderWithQuery(<PeopleRoster licenseId="lic" />);

    await userEvent.click(await screen.findByRole("button", { name: "Add an invite" }));
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Email"), "crew@example.com");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
