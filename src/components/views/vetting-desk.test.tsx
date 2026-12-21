/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VettingDesk } from "@/components/views/vetting-desk";
import { mockFetch, renderWithQuery } from "@/test/render";

describe("VettingDesk", () => {
  it("marks an edited review rule as unsaved until it is saved", async () => {
    mockFetch({
      "/api/bff/lab-projects/proj/vetting": {
        body: {
          vetting: {
            workflowPhase: "demo_vetting",
            catalogStatus: "draft",
            canManage: true,
            round: { audience: "public" },
            targets: [{ targetType: "book", songId: null, title: "Book", count: 0, met: false, ownerApproved: false, pmApproved: false }],
            rules: [{ targetType: "book", songId: null, minReviews: 1, minScore: null, requireComment: true }],
            lines: [],
          },
        },
      },
    });
    renderWithQuery(<VettingDesk projectId="proj" />);

    const reviews = await screen.findByLabelText("Minimum reviews");
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.clear(reviews);
    await userEvent.type(reviews, "3");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
