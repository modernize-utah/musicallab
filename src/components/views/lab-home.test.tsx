/**
 * @jest-environment jsdom
 */
import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LabHome } from "@/components/views/lab-home";
import { mockFetch } from "@/test/render";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }),
}));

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

function renderHome(role: string | null = "member") {
  mockFetch({
    "/api/bff/platform/me": { body: { role } },
    "/api/bff/communities": {
      body: {
        communities: [
          { id: "tenant_musical_lab", name: "Musical Lab", roles: ["member"] },
          { id: "tenant_school", name: "North High", roles: ["admin"] },
        ],
        activeTenantId: "tenant_musical_lab",
      },
    },
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LabHome />
    </QueryClientProvider>,
  );
}

describe("LabHome", () => {
  it("leads with next actions instead of a bare link dump", async () => {
    renderHome("member");

    expect(screen.getByRole("heading", { level: 1, name: "Musical Lab" })).toBeInTheDocument();
    const actions = await screen.findByRole("navigation", { name: "Next actions" });
    expect(within(actions).getByRole("link", { name: "Create a pitch Start a premise or full storyline." })).toHaveAttribute("href", "/app/pitches");
    expect(within(actions).getByRole("link", { name: "Open lab projects Continue sponsored musicals." })).toHaveAttribute("href", "/app/lab-projects");
    expect(within(actions).getByRole("link", { name: "Open productions Run a licensed school show." })).toHaveAttribute("href", "/app/productions");
    expect(screen.queryByRole("link", { name: "Your pitches" })).not.toBeInTheDocument();
  });

  it("keeps the staff panel for staff only", async () => {
    const { unmount } = renderHome("member");
    expect(screen.queryByRole("region", { name: "Staff" })).not.toBeInTheDocument();
    unmount();

    renderHome("staff");
    expect(await screen.findByRole("region", { name: "Staff" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pitch queue" })).toBeInTheDocument();
  });

  it("lists companies with a clear active state", async () => {
    renderHome("member");
    const companies = await screen.findByRole("region", { name: "Companies" });
    expect(await within(companies).findByText("Musical Lab")).toBeInTheDocument();
    expect(within(companies).getByText("Active")).toBeInTheDocument();
    expect(within(companies).getByRole("button", { name: "Use North High" })).toBeInTheDocument();
  });
});
