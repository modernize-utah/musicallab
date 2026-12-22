/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ChatRoom } from "@/components/views/chat-room";
import { mockFetch, renderWithQuery } from "@/test/render";

function routes() {
  mockFetch({
    "/api/bff/me/chat-opt-in": { body: { enabled: true } },
    "/api/bff/profile": { body: { profile: { userId: "me" } } },
    "/api/bff/productions/lic/channels": { body: { channels: [] } },
    "/api/bff/productions/lic/people": {
      body: { assignments: [], relationships: [], invites: [], members: [], people: [{ userId: "u2", name: "Ada", email: "ada@example.com" }], canManage: true },
    },
  });
}

describe("ChatRoom", () => {
  it("marks a typed group name as unsaved until the group is created", async () => {
    routes();
    renderWithQuery(<ChatRoom licenseId="lic" />);

    const name = await screen.findByLabelText("Group name");
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.type(name, "Crew");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });

  it("does not call a person from a message link unsaved", async () => {
    routes();
    renderWithQuery(<ChatRoom licenseId="lic" withUser="u2" />);

    await screen.findByLabelText("Group name");
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
  });
});
