export type StaffDecisionName = "greenlit" | "rejected";

export type PitchStanding = {
  count: number;
  scoreSum: number;
  averageDisplay: string;
  minRatings: number;
  minAverage: number;
  eligibleCount: boolean;
  eligibleAverage: boolean;
  greenlit: boolean;
  tosCompliant: boolean;
  eligible: boolean;
  decision: StaffDecisionName | null;
  comment: string;
};
