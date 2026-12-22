/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CastBoard } from "@/components/views/cast-board";
import { mockFetch, renderWithQuery } from "@/test/render";

describe("CastBoard", () => {
  it("marks a typed cast name as unsaved until the cast is created", async () => {
    mockFetch({
      "/api/bff/productions/lic/casts": { body: { canManage: true, characters: [], casts: [] } },
      "/api/bff/productions/lic/people": {
        body: { assignments: [], relationships: [], invites: [], members: [], people: [], canManage: true },
      },
    });
    renderWithQuery(<CastBoard licenseId="lic" />);

    const name = await screen.findByLabelText("Cast name");
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.type(name, "Friday cast");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
