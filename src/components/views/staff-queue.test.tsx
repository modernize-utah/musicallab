/**
 * @jest-environment jsdom
 */
import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StaffQueue } from "@/components/views/staff-queue";
import { mockFetch } from "@/test/render";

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

describe("StaffQueue", () => {
  it("shows eligibility badge and a single Review action", async () => {
    mockFetch({
      "/api/bff/staff/pitches": {
        body: {
          pitches: [
            {
              id: "pitch_1",
              title: "Harbor Song",
              count: 12,
              averageDisplay: "4.5",
              decision: "waiting",
              tosCompliant: true,
              eligible: false,
            },
          ],
        },
      },
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <StaffQueue />
      </QueryClientProvider>,
    );

    const row = await screen.findByRole("listitem");
    expect(within(row).getByText("Harbor Song")).toBeInTheDocument();
    expect(within(row).getByText("Blocked")).toBeInTheDocument();
    expect(within(row).getByRole("link", { name: "Review" })).toHaveAttribute("href", "/app/staff/pitches/pitch_1");
    expect(within(row).queryByRole("link", { name: "Harbor Song" })).not.toBeInTheDocument();
  });
});
