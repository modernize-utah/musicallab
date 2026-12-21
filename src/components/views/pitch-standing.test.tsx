/**
 * @jest-environment jsdom
 */
import { render, screen, within } from "@testing-library/react";
import { PitchStandingView } from "@/components/views/pitch-standing";
import type { PitchStanding } from "@/lib/pitch-standing";

const standing: PitchStanding = {
  count: 12,
  scoreSum: 54,
  averageDisplay: "4.5",
  minRatings: 100,
  minAverage: 4,
  eligibleCount: false,
  eligibleAverage: true,
  greenlit: true,
  tosCompliant: true,
  eligible: false,
  decision: "greenlit",
  comment: "Ready",
};

describe("PitchStandingView", () => {
  it("presents sponsorship gates as a pass/fail checklist", () => {
    render(<PitchStandingView standing={standing} />);

    const panel = screen.getByRole("region", { name: "Sponsorship" });
    expect(within(panel).getByRole("heading", { name: "Sponsorship" })).toBeInTheDocument();
    expect(within(panel).getByText("Blocked")).toBeInTheDocument();
    expect(within(panel).getByText("Decision: Greenlit")).toBeInTheDocument();

    const items = within(panel).getAllByRole("listitem");
    expect(items).toHaveLength(4);
    expect(items[0]).toHaveTextContent(/Not met/);
    expect(items[0]).toHaveTextContent(/at least 100 unique ratings/);
    expect(items[1]).toHaveTextContent(/Met/);
    expect(items[1]).toHaveTextContent(/average over 4/);
    expect(items[2]).toHaveTextContent("Met: staff greenlight");
    expect(items[3]).toHaveTextContent("Met: terms of service");
  });
});
