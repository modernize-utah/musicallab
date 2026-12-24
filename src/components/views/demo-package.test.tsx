/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DemoPackage } from "@/components/views/demo-package";
import { mockFetch, renderWithQuery } from "@/test/render";

describe("DemoPackage", () => {
  it("marks a chosen demo file as unsaved until it is uploaded", async () => {
    mockFetch({
      "/api/bff/lab-projects/proj/demo-package": {
        body: {
          demo: {
            workflowPhase: "demo_creation",
            catalogStatus: "draft",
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
    renderWithQuery(<DemoPackage projectId="proj" />);

    expect(await screen.findByRole("heading", { name: "Demo package" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Book file")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Choose a file for Book" }));
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.upload(screen.getByLabelText("Book file"), new File(["x"], "book.pdf", { type: "application/pdf" }));
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
