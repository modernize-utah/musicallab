import { sponsorshipEligible } from "@/server/pitches/eligibility";

const passing = {
  count: 20,
  scoreSum: 81,
  minRatings: 100,
  minAverage: 4,
  decision: "greenlit" as const,
  tosCompliant: true,
};

describe("sponsorshipEligible", () => {
  it("is false when any gate is false, including an average of exactly 4", () => {
    expect(sponsorshipEligible({ ...passing, count: 20, scoreSum: 80, minRatings: 1 })).toBe(false);
    expect(sponsorshipEligible({ ...passing, count: 99, scoreSum: 500, minRatings: 100 })).toBe(false);
    expect(sponsorshipEligible({ ...passing, minRatings: 1, decision: "rejected" })).toBe(false);
    expect(sponsorshipEligible({ ...passing, minRatings: 1, decision: null })).toBe(false);
    expect(sponsorshipEligible({ ...passing, minRatings: 1, tosCompliant: false })).toBe(false);
    expect(sponsorshipEligible({ ...passing, minRatings: 1 })).toBe(true);
  });
});
