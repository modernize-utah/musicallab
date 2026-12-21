/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { VersionActions } from "@/components/views/version-actions";

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

function renderVersions(fetchImpl: typeof fetch) {
  global.fetch = fetchImpl;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <VersionActions projectId="proj" />
    </QueryClientProvider>,
  );
}

describe("VersionActions", () => {
  it("shows a loading status instead of an empty list while versions are pending", () => {
    renderVersions(jest.fn(() => new Promise(() => undefined)) as unknown as typeof fetch);

    expect(screen.getByRole("status")).toHaveTextContent("Loading versions…");
    expect(screen.queryByText("No versions yet.")).not.toBeInTheDocument();
  });

  it("shows a failed load with a focusable retry", async () => {
    renderVersions(
      jest.fn(async () => ({
        ok: false,
        status: 500,
        json: async () => ({ error: "Versions could not be loaded" }),
      })) as unknown as typeof fetch,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("Versions could not be loaded");
    const retry = screen.getByRole("button", { name: "Try again" });
    retry.focus();
    expect(retry).toHaveFocus();
    expect(screen.queryByText("No versions yet.")).not.toBeInTheDocument();
  });
});
