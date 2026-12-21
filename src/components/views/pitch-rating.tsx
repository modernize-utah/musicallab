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
    <section className="flex flex-col gap-4 rounded-xl border border-border p-5" aria-labelledby="ratings-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="ratings-heading" className="text-lg font-semibold tracking-tight">
            Ratings
          </h2>
          <p className="text-sm text-muted-foreground">{countLabel}</p>
          <p className="text-sm text-muted-foreground">Average {current.averageDisplay}</p>
        </div>
        {current.count ? (
          <p className="text-3xl font-semibold tracking-tight" aria-hidden="true">
            {current.averageDisplay}
          </p>
        ) : null}
      </div>
      {role === "author" ? (
        <div className="flex flex-col gap-1 text-sm">
          <p>
            {current.eligibleCount ? "Met" : "Not met"}: at least {current.minRatings} unique rating
            {current.minRatings === 1 ? "" : "s"}
          </p>
          <p>
            {current.eligibleAverage ? "Met" : "Not met"}: average over {current.minAverage}
          </p>
        </div>
      ) : null}
      {role === "rater" ? (
        <div role="group" aria-label="Rate this pitch" className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((score) => (
            <Button
              key={score}
              type="button"
              size="lg"
              className="min-h-11 min-w-11"
              variant={current.viewerScore === score ? "default" : "outline"}
              aria-pressed={current.viewerScore === score}
              aria-label={`Rate ${score}`}
              disabled={rate.isPending}
              onClick={() => rate.mutate(score)}
            >
              {score}
            </Button>
          ))}
        </div>
      ) : null}
      {role === "visitor" ? (
        <Button variant="outline" className="w-fit" asChild>
          <Link href={`/sign-in?callbackUrl=/pitches/${slug}`}>Sign in to rate</Link>
        </Button>
      ) : null}
      <FormError error={rate.error} />
    </section>
  );
}
