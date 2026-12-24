/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CampaignEditor } from "@/components/views/campaign-editor";
import { mockFetch, renderWithQuery } from "@/test/render";

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe("CampaignEditor", () => {
  it("keeps the package form closed until Add a package", async () => {
    mockFetch({
      "/api/bff/lab-projects/proj/campaign": {
        body: {
          campaign: {
            canManage: true,
            canReconcile: false,
            canOpenDemo: false,
            workflowPhase: "planning",
            catalogStatus: "in_development",
            paidCents: 0,
            campaign: { story: "", goalCents: 0, status: "draft", providersConfirmed: false },
            packages: [],
            pledged: [],
          },
        },
      },
    });
    renderWithQuery(<CampaignEditor projectId="proj" />);

    expect(await screen.findByLabelText("Story")).toBeInTheDocument();
    expect(screen.queryByLabelText("Package name")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add a package" }));
    expect(screen.getByLabelText("Package name")).toBeInTheDocument();
  });

  it("marks an unsaved story before it is saved", async () => {
    const user = userEvent.setup();
    mockFetch({
      "/api/bff/lab-projects/proj/campaign": {
        body: {
          campaign: {
            canManage: true,
            canReconcile: false,
            canOpenDemo: false,
            workflowPhase: "planning",
            catalogStatus: "in_development",
            paidCents: 0,
            campaign: { story: "", goalCents: 0, status: "draft", providersConfirmed: false },
            packages: [],
            pledged: [],
          },
        },
      },
    });
    renderWithQuery(<CampaignEditor projectId="proj" />);

    await user.type(await screen.findByLabelText("Story"), "Help us arrange the score.");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
