/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LabProjectHome } from "@/components/views/lab-project-home";
import { mockFetch } from "@/test/render";

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const project = {
  id: "proj",
  title: "Harbor",
  workflowPhase: "planning",
  catalogStatus: "in_development",
  canInvite: true,
  canWrite: true,
  roles: [{ userId: "user_ada", name: "Ada", email: "ada@example.com", role: "owner" as const }],
};

function renderHome(options: { planStatus?: number; plan?: unknown; invitePath?: string } = {}) {
  const invitePath = options.invitePath ?? "/app/lab-projects/invites/tok";
  mockFetch({
    "/api/bff/lab-projects/proj": { body: { project } },
    "/api/bff/lab-projects/proj/plan":
      options.planStatus === 500
        ? { status: 500, body: { error: "Plan unavailable" } }
        : {
            body: {
              plan: options.plan ?? { canEdit: false, summary: "", cashGoalCents: 0, estimateCents: 0, needs: [], milestones: [] },
            },
          },
    "/api/bff/lab-projects/proj/invites": {
      status: 201,
      body: { invite: { email: "bea@example.com", role: "voter", path: invitePath } },
    },
    "/api/bff/lab-projects/proj/characters": { body: { characters: [] } },
    "/api/bff/lab-projects/proj/ensembles": { body: { ensembles: [] } },
    "/api/bff/lab-projects/proj/locations": { body: { locations: [] } },
    "/api/bff/lab-projects/proj/credits": { body: { credits: [] } },
    "/api/bff/lab-projects/proj/versions": { body: { canSnapshot: false, versions: [] } },
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LabProjectHome projectId="proj" />
    </QueryClientProvider>,
  );
}

describe("LabProjectHome", () => {
  it("names the invited role and exposes the link only when the service returns one", async () => {
    const user = userEvent.setup();
    renderHome();

    expect(await screen.findByText("Cash to raise $0.00")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open plan" })).toHaveAttribute("href", "/app/lab-projects/proj/plan");

    await user.type(screen.getByLabelText("Email"), "bea@example.com");
    await user.selectOptions(screen.getByLabelText("Role"), "voter");
    await user.click(screen.getByRole("button", { name: "Invite" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Invited bea@example.com as Voter.");
    expect(screen.getByRole("link", { name: "Open invite link" })).toHaveAttribute("href", "/app/lab-projects/invites/tok");
    expect(screen.queryByText(/link saved/i)).not.toBeInTheDocument();
  });

  it("does not claim a link was saved when the service returns none", async () => {
    const user = userEvent.setup();
    renderHome({ invitePath: " " });

    await user.type(await screen.findByLabelText("Email"), "bea@example.com");
    await user.click(screen.getByRole("button", { name: "Invite" }));

    expect(await screen.findByText(/No invite link was returned/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Open invite link" })).not.toBeInTheDocument();
  });

  it("shows a plan error instead of a zero cash total", async () => {
    renderHome({ planStatus: 500 });

    expect(await screen.findByRole("alert")).toHaveTextContent("Plan unavailable");
    expect(screen.queryByText(/Cash to raise/)).not.toBeInTheDocument();
  });
});
