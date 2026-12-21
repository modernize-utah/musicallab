/**
 * @jest-environment jsdom
 */
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppNav } from "@/components/layout/app-nav";
import { CompanySwitcher } from "@/components/layout/company-switcher";
import { mockFetch } from "@/test/render";
import { useUiStore } from "@/stores/ui-store";

jest.mock("next/navigation", () => ({
  usePathname: () => "/app/pitches",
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

function Providers({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("AppNav", () => {
  it("groups links by job and hides staff tools from members", async () => {
    mockFetch({ "/api/bff/platform/me": { body: { role: "member" } } });
    render(
      <Providers>
        <AppNav />
      </Providers>,
    );

    const nav = await screen.findByRole("navigation", { name: "Application" });
    expect(within(nav).getByText("Create")).toBeInTheDocument();
    expect(within(nav).getByText("Produce")).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Pitches" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).queryByRole("link", { name: "Pitch queue" })).not.toBeInTheDocument();
    expect(within(nav).queryByText("Staff")).not.toBeInTheDocument();
  });

  it("shows the staff group for staff members", async () => {
    mockFetch({ "/api/bff/platform/me": { body: { role: "staff" } } });
    render(
      <Providers>
        <AppNav />
      </Providers>,
    );

    const nav = await screen.findByRole("navigation", { name: "Application" });
    expect(await within(nav).findByText("Staff")).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Pitch queue" })).toBeInTheDocument();
  });

  it("sizes nav links for touch", async () => {
    mockFetch({ "/api/bff/platform/me": { body: { role: "member" } } });
    render(
      <Providers>
        <AppNav />
      </Providers>,
    );
    const nav = await screen.findByRole("navigation", { name: "Application" });
    const pitches = within(nav).getByRole("link", { name: "Pitches" });
    expect(pitches.className).toMatch(/min-h-11/);
    expect(pitches.className).toMatch(/w-full/);
  });
});

describe("CompanySwitcher", () => {
  afterEach(() => {
    act(() => {
      useUiStore.setState({ tenantDraftDirty: false });
    });
  });

  it("shows the active company and offers other companies", async () => {
    mockFetch({
      "/api/bff/communities": {
        body: {
          communities: [
            { id: "tenant_musical_lab", name: "Musical Lab", roles: ["member"] },
            { id: "tenant_school", name: "North High", roles: ["admin"] },
          ],
          activeTenantId: "tenant_school",
        },
      },
    });
    render(
      <Providers>
        <CompanySwitcher />
      </Providers>,
    );

    const switcher = await screen.findByRole("button", { name: "Company: North High" });
    await userEvent.click(switcher);
    expect(await screen.findByRole("menuitem", { name: "Use Musical Lab" })).toBeInTheDocument();
  });

  it("keeps the previous company and announces a failed switch", async () => {
    mockFetch({
      "/api/bff/communities": {
        body: {
          communities: [
            { id: "tenant_musical_lab", name: "Musical Lab", roles: ["member"] },
            { id: "tenant_school", name: "North High", roles: ["admin"] },
          ],
          activeTenantId: "tenant_school",
        },
      },
      "/api/bff/tenants/active": { status: 500, body: { error: "Could not switch company" } },
    });
    render(
      <Providers>
        <CompanySwitcher />
      </Providers>,
    );

    await userEvent.click(await screen.findByRole("button", { name: "Company: North High" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Use Musical Lab" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not switch company");
    expect(screen.getByRole("button", { name: "Company: North High" })).toBeInTheDocument();
  });

  it("asks before switching when branding edits are unsaved", async () => {
    useUiStore.setState({ tenantDraftDirty: true });
    mockFetch({
      "/api/bff/communities": {
        body: {
          communities: [
            { id: "tenant_musical_lab", name: "Musical Lab", roles: ["member"] },
            { id: "tenant_school", name: "North High", roles: ["admin"] },
          ],
          activeTenantId: "tenant_school",
        },
      },
    });
    render(
      <Providers>
        <CompanySwitcher />
      </Providers>,
    );

    await userEvent.click(await screen.findByRole("button", { name: "Company: North High" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Use Musical Lab" }));
    expect(await screen.findByRole("heading", { name: "Discard unsaved changes?" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Stay" }));
    expect(screen.getByRole("button", { name: "Company: North High" })).toBeInTheDocument();
  });
});
