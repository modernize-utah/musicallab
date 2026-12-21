/**
 * @jest-environment jsdom
 */
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PitchList } from "@/components/views/pitch-list";
import { mockFetch } from "@/test/render";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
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

function renderList(pitches: Array<{ id: string; title: string; slug: string | null; status: "draft" | "published"; updatedAt: string }>) {
  mockFetch({
    "/api/bff/pitches": { body: { pitches } },
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PitchList />
    </QueryClientProvider>,
  );
}

describe("PitchList", () => {
  it("defers create behind New pitch and shows an empty state", async () => {
    renderList([]);

    expect(await screen.findByText("You have no pitches yet.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Title")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "New pitch" }));
    expect(await screen.findByLabelText("Title")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create pitch" })).toBeInTheDocument();
  });

  it("lists pitches with status badges", async () => {
    renderList([
      {
        id: "pitch_1",
        title: "Harbor Song",
        slug: "harbor",
        status: "published",
        updatedAt: "2026-12-01T12:00:00.000Z",
      },
    ]);

    const link = await screen.findByRole("link", { name: /Harbor Song/ });
    expect(link).toHaveAttribute("href", "/app/pitches/pitch_1");
    expect(within(link).getByText("Published")).toBeInTheDocument();
  });
});
