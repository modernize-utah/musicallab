/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApplicationReview } from "@/components/views/application-review";
import { mockFetch, renderWithQuery } from "@/test/render";

describe("ApplicationReview", () => {
  it("marks a typed staff note as unsaved until it is saved", async () => {
    mockFetch({
      "/api/bff/auditions/aud/applications/app": {
        body: {
          application: {
            id: "app",
            userId: "u1",
            videoPathname: "",
            profile: { name: "Ada", email: "ada@example.com", vocalRange: "", training: "", interests: "", media: [] },
            answers: [],
            notes: [],
          },
        },
      },
    });
    renderWithQuery(<ApplicationReview auditionId="aud" applicationId="app" />);

    const note = await screen.findByLabelText("Note");
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.type(note, "Strong tenor");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
