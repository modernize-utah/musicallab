/**
 * @jest-environment jsdom
 */
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SectionNav, labProjectSections, productionSections } from "@/components/layout/section-nav";

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
  } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

jest.mock("next/navigation", () => ({
  usePathname: jest.fn(),
  useParams: jest.fn(),
}));

import { usePathname } from "next/navigation";

const mockedPathname = jest.mocked(usePathname);

function renderLab(pathname: string) {
  mockedPathname.mockReturnValue(pathname);
  const sections = labProjectSections("project_1");
  return render(
    <SectionNav
      label="Project sections"
      parent={{ href: "/app/lab-projects", label: "Lab projects" }}
      name="Spring Musical"
      primary={sections.primary}
      groups={sections.groups}
    />,
  );
}

function renderProduction(pathname: string) {
  mockedPathname.mockReturnValue(pathname);
  const sections = productionSections("license_1");
  return render(
    <SectionNav
      label="Production sections"
      parent={{ href: "/app/productions", label: "Productions" }}
      name="North High Spring"
      primary={sections.primary}
      groups={sections.groups}
    />,
  );
}

describe("lab project section nav", () => {
  it("keeps Overview primary and parks the rest in workflow groups", () => {
    renderLab("/app/lab-projects/project_1");

    const nav = screen.getByRole("navigation", { name: "Project sections" });
    expect(within(nav).getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).queryByRole("link", { name: "Songs" })).not.toBeInTheDocument();
    expect(within(nav).queryByRole("link", { name: "Vetting" })).not.toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Writing" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Planning" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Package" })).toBeInTheDocument();
  });

  it("pins the current grouped section and marks the group trigger", async () => {
    renderLab("/app/lab-projects/project_1/songs");

    const nav = screen.getByRole("navigation", { name: "Project sections" });
    expect(within(nav).getByRole("link", { name: "Songs" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("button", { name: "Writing" })).toHaveAttribute("aria-current", "true");

    await userEvent.click(within(nav).getByRole("button", { name: "Writing" }));
    expect(await screen.findByRole("menuitem", { name: "Script" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Songs" })).toBeInTheDocument();
  });

  it("keeps breadcrumb links and truncates the project name", () => {
    renderLab("/app/lab-projects/project_1/plan");
    const crumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumb).getByRole("link", { name: "Lab projects" })).toHaveAttribute("href", "/app/lab-projects");
    expect(within(crumb).getByText("Spring Musical")).toHaveClass("truncate");
  });
});

describe("production section nav", () => {
  it("keeps Script, People, and Schedule primary", () => {
    renderProduction("/app/productions/license_1/people");

    const nav = screen.getByRole("navigation", { name: "Production sections" });
    expect(within(nav).getByRole("link", { name: "Script" })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "People" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "Schedule" })).toBeInTheDocument();
    expect(within(nav).queryByRole("link", { name: "Tickets" })).not.toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Casting" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Communicate" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Show day" })).toBeInTheDocument();
  });

  it("opens grouped sections from the overflow menu", async () => {
    renderProduction("/app/productions/license_1");

    const nav = screen.getByRole("navigation", { name: "Production sections" });
    await userEvent.click(within(nav).getByRole("button", { name: "Show day" }));
    const tickets = await screen.findByRole("menuitem", { name: "Tickets" });
    expect(tickets).toHaveAttribute("href", "/app/productions/license_1/tickets");
  });
});
