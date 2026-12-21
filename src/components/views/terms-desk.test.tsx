/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TermsDesk } from "@/components/views/terms-desk";
import { mockFetch, renderWithQuery } from "@/test/render";

describe("TermsDesk", () => {
  it("marks edited terms as unsaved until they are saved", async () => {
    mockFetch({
      "/api/bff/lab-projects/proj/terms": {
        body: {
          desk: {
            publicAvailable: false,
            catalogStatus: "draft",
            slug: "harbor",
            confirmAs: "owner",
            versions: [{ id: "v1", number: 1, label: "First" }],
            terms: [],
          },
        },
      },
    });
    renderWithQuery(<TermsDesk projectId="proj" />);

    const restrictions = await screen.findByLabelText("Restrictions");
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.type(restrictions, "No cuts");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
