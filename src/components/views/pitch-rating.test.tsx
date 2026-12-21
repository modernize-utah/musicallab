/**
 * @jest-environment jsdom
 */
import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PitchRating } from "@/components/views/pitch-rating";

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

const summary = {
  count: 1,
  scoreSum: 5,
  averageDisplay: "5.0",
  viewerScore: 5,
  eligibleCount: false,
  eligibleAverage: true,
  minRatings: 100,
  minAverage: 4,
};

function renderRating(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("PitchRating", () => {
  it("exposes large labeled score buttons for raters", () => {
    renderRating(<PitchRating pitchId="pitch_1" role="rater" summary={summary} slug="harbor" />);

    const group = screen.getByRole("group", { name: "Rate this pitch" });
    const five = within(group).getByRole("button", { name: "Rate 5" });
    expect(within(group).getByRole("button", { name: "Rate 1" })).toBeInTheDocument();
    expect(five).toHaveAttribute("aria-pressed", "true");
    expect(five.className).toMatch(/min-h-11/);
    expect(screen.getByText("1 unique rating")).toBeInTheDocument();
    expect(screen.getByText("Average 5.0")).toBeInTheDocument();
  });

  it("points visitors to sign in", () => {
    renderRating(<PitchRating pitchId="pitch_1" role="visitor" summary={{ ...summary, viewerScore: null }} slug="harbor" />);
    expect(screen.getByRole("link", { name: "Sign in to rate" })).toHaveAttribute("href", "/sign-in?callbackUrl=/pitches/harbor");
  });
});
