export type RatingSummary = {
  count: number;
  scoreSum: number;
  averageDisplay: string;
  eligibleCount: boolean;
  eligibleAverage: boolean;
  minRatings: number;
  minAverage: number;
  viewerScore: number | null;
};

export type RatingRole = "visitor" | "rater" | "author";
