/**
 * @jest-environment jsdom
 */
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CatalogList } from "@/components/catalog/catalog-list";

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

const shows = [
  {
    slug: "harbor",
    title: "Harbor Song",
    catalogStatus: "beta",
    premise: "A town learns a new song.",
    licensePriceCents: 2500,
    restrictions: "Credit the authors.",
  },
  {
    slug: "finale",
    title: "Finale Night",
    catalogStatus: "final",
    premise: "",
    licensePriceCents: 4000,
    restrictions: "No recording.",
  },
];

describe("CatalogList", () => {
  it("renders title, status, premise, and price in hierarchy", () => {
    render(<CatalogList shows={shows} />);

    const harbor = screen.getByRole("link", { name: "Harbor Song" }).closest("li");
    expect(harbor).not.toBeNull();
    expect(within(harbor!).getByText("Beta")).toBeInTheDocument();
    expect(within(harbor!).getByText("A town learns a new song.")).toBeInTheDocument();
    expect(within(harbor!).getByText("License $25.00")).toBeInTheDocument();
  });

  it("shows a zero license price as free", () => {
    render(<CatalogList shows={[{ ...shows[0]!, licensePriceCents: 0 }]} />);
    expect(screen.getByText("License free")).toBeInTheDocument();
  });

  it("filters by status chip and defaults to all", async () => {
    render(<CatalogList shows={shows} />);

    expect(screen.getByRole("link", { name: "Harbor Song" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Finale Night" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Final" }));
    expect(screen.queryByRole("link", { name: "Harbor Song" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Finale Night" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "All" }));
    expect(screen.getByRole("link", { name: "Harbor Song" })).toBeInTheDocument();
  });

  it("shows an empty state when there are no shows", () => {
    render(<CatalogList shows={[]} />);
    expect(screen.getByText("No shows are listed.")).toBeInTheDocument();
  });
});
