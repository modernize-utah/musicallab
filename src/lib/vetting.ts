export type VettingTargetType = "book" | "song";

export type VettingRule = {
  minReviews: number;
  minScore: number | null;
  requireComment: boolean;
};

export type VettingReviewScore = {
  score: number | null;
  body: string;
};

export function ruleMet(rule: VettingRule, reviews: VettingReviewScore[]) {
  const qualifying = reviews.filter((review) => {
    if (rule.minScore !== null && (review.score === null || review.score < rule.minScore)) {
      return false;
    }
    if (rule.requireComment && review.body.trim() === "") {
      return false;
    }
    return true;
  });
  return qualifying.length >= rule.minReviews;
}
