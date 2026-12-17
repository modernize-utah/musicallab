"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/common/form-field";
import { apiFetch } from "@/lib/api";
import type { RatingRole, RatingSummary } from "@/lib/pitch-rating";

export function PitchRating({
  pitchId,
  role,
  summary,
  slug,
}: {
  pitchId: string;
  role: RatingRole;
  summary: RatingSummary;
  slug: string;
}) {
  const rate = useMutation({
    mutationFn: (score: number) => apiFetch<{ summary: RatingSummary }>(`/api/bff/pitches/${pitchId}/rating`, { method: "PUT", body: { score } }),
  });
  const current = rate.data?.summary ?? summary;
  const countLabel = `${current.count} unique rating${current.count === 1 ? "" : "s"}`;

  return (
    <section className="space-y-3" aria-labelledby="ratings-heading">
      <h2 id="ratings-heading" className="text-base font-medium">
        Ratings
      </h2>
      <p>{countLabel}</p>
      <p>Average {current.averageDisplay}</p>
      {role === "author" ? (
        <>
          <p>
            {current.eligibleCount ? "Met" : "Not met"}: at least {current.minRatings} unique rating{current.minRatings === 1 ? "" : "s"}
          </p>
          <p>
            {current.eligibleAverage ? "Met" : "Not met"}: average over {current.minAverage}
          </p>
        </>
      ) : null}
      {role === "rater" ? (
        <div role="group" aria-label="Rate this pitch" className="flex gap-2">
          {[1, 2, 3, 4, 5].map((score) => (
            <Button
              key={score}
              type="button"
              variant={current.viewerScore === score ? "default" : "outline"}
              aria-pressed={current.viewerScore === score}
              disabled={rate.isPending}
              onClick={() => rate.mutate(score)}
            >
              {score}
            </Button>
          ))}
        </div>
      ) : null}
      {role === "visitor" ? <Link href={`/sign-in?callbackUrl=/pitches/${slug}`}>Sign in to rate</Link> : null}
      <FormError error={rate.error} />
    </section>
  );
}
