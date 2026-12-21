/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PolishDesk } from "@/components/views/polish-desk";
import { mockFetch, renderWithQuery, testQueryClient } from "@/test/render";

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const versionsPayload = {
  canSnapshot: false,
  versions: [{ id: "v1", number: 2, label: "beta" }],
};

function renderDesk() {
  mockFetch({
    "/api/bff/lab-projects/proj/polish": {
      body: {
        polish: {
          workflowPhase: "polish",
          catalogStatus: "beta",
          instructions: "",
          ownerConfirmed: true,
          pmConfirmed: true,
          scenes: [],
          songs: [],
        },
      },
    },
    "/api/bff/lab-projects/proj/versions": { body: versionsPayload },
  });
  const client = testQueryClient();
  client.setQueryData(["versions", "proj"], versionsPayload);
  return renderWithQuery(<PolishDesk projectId="proj" />, { client });
}

describe("PolishDesk", () => {
  it("names the next version from the shared versions payload", async () => {
    const user = userEvent.setup();
    renderDesk();

    expect(await screen.findByLabelText("Instructions")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Release" }));
    expect(await screen.findByRole("alertdialog", { name: "Release Version 3?" })).toBeInTheDocument();
  });

  it("marks unsaved instructions before they are saved", async () => {
    const user = userEvent.setup();
    renderDesk();

    await user.type(await screen.findByLabelText("Instructions"), "Tell us what to keep.");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
