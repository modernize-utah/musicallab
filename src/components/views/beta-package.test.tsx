/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BetaPackage } from "@/components/views/beta-package";
import { mockFetch, renderWithQuery } from "@/test/render";

describe("BetaPackage", () => {
  it("marks a chosen beta file as unsaved until it is uploaded", async () => {
    mockFetch({
      "/api/bff/lab-projects/proj/beta-package": {
        body: {
          beta: {
            workflowPhase: "beta_prep",
            catalogStatus: "draft",
            publicAvailable: false,
            canUpload: true,
            acceptAs: "owner",
            ownerAccepted: false,
            pmAccepted: false,
            files: [],
            songs: [],
            missing: [],
          },
        },
      },
    });
    renderWithQuery(<BetaPackage projectId="proj" />);

    expect(await screen.findByRole("heading", { name: "Beta materials" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Book")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Choose a file for Book" }));
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.upload(screen.getByLabelText("Book"), new File(["x"], "book.pdf", { type: "application/pdf" }));
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
