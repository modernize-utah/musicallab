/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FeedbackForm } from "@/components/views/feedback-form";
import { mockFetch, renderWithQuery } from "@/test/render";

describe("FeedbackForm", () => {
  it("marks typed feedback as unsaved until it is submitted", async () => {
    mockFetch({
      "/api/bff/productions/lic/feedback": {
        body: {
          feedback: {
            instructions: "",
            overall: "",
            comments: { scenes: {}, songs: {} },
            scenes: [{ id: "s1", title: "Opening" }],
            songs: [],
            locked: false,
          },
        },
      },
    });
    renderWithQuery(<FeedbackForm licenseId="lic" />);

    const overall = await screen.findByLabelText("Overall");
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.type(overall, "Strong first act");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });

  it("marks a scene comment as unsaved", async () => {
    mockFetch({
      "/api/bff/productions/lic/feedback": {
        body: {
          feedback: {
            instructions: "",
            overall: "Fine",
            comments: { scenes: {}, songs: {} },
            scenes: [{ id: "s1", title: "Opening" }],
            songs: [],
            locked: false,
          },
        },
      },
    });
    renderWithQuery(<FeedbackForm licenseId="lic" />);

    await userEvent.type(await screen.findByLabelText("Opening"), "Cut a line");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
