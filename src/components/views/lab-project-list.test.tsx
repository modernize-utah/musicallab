/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import { LabProjectList } from "@/components/views/lab-project-list";
import { mockFetch, renderWithQuery } from "@/test/render";

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe("LabProjectList", () => {
  it("does not show an empty list while the load is pending", () => {
    mockFetch({
      "/api/bff/lab-projects": () => ({ body: { projects: [] } }),
    });
    renderWithQuery(<LabProjectList />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading lab projects…");
    expect(screen.queryByText("You have no lab projects.")).not.toBeInTheDocument();
  });

  it("shows a failed load with a focusable retry and no empty list", async () => {
    mockFetch({
      "/api/bff/lab-projects": { status: 500, body: { error: "Lab projects could not be loaded" } },
    });
    renderWithQuery(<LabProjectList />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Lab projects could not be loaded");
    const retry = screen.getByRole("button", { name: "Try again" });
    retry.focus();
    expect(retry).toHaveFocus();
    expect(screen.queryByText("You have no lab projects.")).not.toBeInTheDocument();
  });
});
