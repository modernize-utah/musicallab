import { ruleMet } from "@/lib/vetting";

const comments = Array.from({ length: 10 }, () => ({ score: null, body: "Clear" }));

describe("vetting rules", () => {
  it("counts a score only when it meets the minimum", () => {
    expect(ruleMet({ minReviews: 1, minScore: 4, requireComment: false }, [{ score: 3, body: "" }])).toBe(false);
    expect(ruleMet({ minReviews: 1, minScore: 4, requireComment: false }, [{ score: 4, body: "" }])).toBe(true);
  });

  it("treats a null minimum as any score and can require a comment", () => {
    expect(ruleMet({ minReviews: 10, minScore: 4, requireComment: false }, comments)).toBe(false);
    expect(ruleMet({ minReviews: 10, minScore: null, requireComment: true }, comments)).toBe(true);
    expect(ruleMet({ minReviews: 10, minScore: null, requireComment: true }, comments.map((review) => ({ ...review, body: " " })) )).toBe(false);
  });
});
