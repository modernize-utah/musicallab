/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApplyForm } from "@/components/views/apply-form";
import { mockFetch, renderWithQuery } from "@/test/render";

const audition = {
  audition: {
    title: "Spring auditions",
    videoAllowed: false,
    questions: [{ id: "q1", prompt: "Why this show?", required: true }],
  },
};

describe("ApplyForm", () => {
  it("does not show the form while the audition is loading", () => {
    mockFetch({
      "/api/bff/auditions/aud_1": () => ({ body: audition }),
    });
    renderWithQuery(<ApplyForm auditionId="aud_1" />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading audition…");
    expect(screen.queryByRole("button", { name: "Submit application" })).not.toBeInTheDocument();
  });

  it("keeps the answers and announces a failed submit", async () => {
    mockFetch({
      "/api/bff/auditions/aud_1": { body: audition },
      "/api/bff/auditions/aud_1/applications": { status: 500, body: { error: "Application could not be submitted" } },
    });
    renderWithQuery(<ApplyForm auditionId="aud_1" />);
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Why this show?"), "I know the harbor.");
    await user.click(screen.getByRole("button", { name: "Submit application" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Application could not be submitted");
    expect(screen.getByLabelText("Why this show?")).toHaveValue("I know the harbor.");
  });
});
