import type { StaffDecisionName } from "@/lib/pitch-standing";

export type EligibilityInput = {
  count: number;
  scoreSum: number;
  minRatings: number;
  minAverage: number;
  decision: StaffDecisionName | null;
  tosCompliant: boolean;
};

export function sponsorshipGates(input: EligibilityInput) {
  const eligibleCount = input.count >= input.minRatings;
  const eligibleAverage = input.scoreSum > input.minAverage * input.count;
  const greenlit = input.decision === "greenlit";
  const tosCompliant = input.tosCompliant;
  return {
    eligibleCount,
    eligibleAverage,
    greenlit,
    tosCompliant,
    eligible: eligibleCount && eligibleAverage && greenlit && tosCompliant,
  };
}

export function sponsorshipEligible(input: EligibilityInput) {
  return sponsorshipGates(input).eligible;
}
