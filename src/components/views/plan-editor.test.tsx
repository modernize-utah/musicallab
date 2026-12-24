/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PlanEditor } from "@/components/views/plan-editor";
import { mockFetch } from "@/test/render";

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const plan = {
  canEdit: true,
  summary: "",
  cashGoalCents: 5000,
  estimateCents: 5000,
  needs: [
    {
      id: "need_1",
      title: "Arranging",
      category: "music",
      fulfillment: "paid",
      quantity: 1,
      rateCents: 5000,
      countsAsCash: true,
    },
  ],
  milestones: [],
};

function renderPlan() {
  mockFetch({
    "/api/bff/lab-projects/proj/plan": { body: { plan } },
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PlanEditor projectId="proj" />
    </QueryClientProvider>,
  );
}

describe("PlanEditor", () => {
  it("keeps the add forms closed until Add a need or Add a milestone", async () => {
    renderPlan();

    expect(await screen.findByText("Arranging paid Cash $50.00")).toBeInTheDocument();
    expect(screen.queryByLabelText("Need title")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Milestone title")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add a need" }));
    expect(screen.getByLabelText("Need title")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add a milestone" }));
    expect(screen.getByLabelText("Milestone title")).toBeInTheDocument();
  });

  it("shows the paid cash line and keeps an invalid rate in the field", async () => {
    const user = userEvent.setup();
    renderPlan();

    expect(await screen.findByText("Arranging paid Cash $50.00")).toBeInTheDocument();
    expect(screen.getByText("Cash to raise $50.00")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Needs" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Milestones" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add a need" }));
    await user.type(screen.getByLabelText("Need title"), "Lyrics");
    fireEvent.change(screen.getByLabelText("Rate (USD)"), { target: { value: "-1" } });
    await user.click(screen.getByRole("button", { name: "Add need" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a rate of zero or more.");
    expect(screen.getByLabelText("Rate (USD)")).toHaveFocus();
    expect(screen.getByLabelText("Need title")).toHaveValue("Lyrics");
    expect(screen.getByLabelText("Rate (USD)")).toHaveValue(-1);
  });

  it("marks an unsaved need title before it is added", async () => {
    const user = userEvent.setup();
    renderPlan();

    await user.click(await screen.findByRole("button", { name: "Add a need" }));
    await user.type(screen.getByLabelText("Need title"), "Lyrics");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
