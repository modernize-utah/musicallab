"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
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
  const [current, setCurrent] = useState(summary);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const countLabel = `${current.count} unique rating${current.count === 1 ? "" : "s"}`;

  async function rate(score: number) {
    setPending(true);
    setError("");
    const response = await fetch(`/api/bff/pitches/${pitchId}/rating`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ score }),
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "The rating was not saved");
      setPending(false);
      return;
    }
    const body = (await response.json()) as { summary: RatingSummary };
    setCurrent(body.summary);
    setPending(false);
  }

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
            {current.eligibleCount ? "Met" : "Not met"}: {current.minRatings} unique ratings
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
              disabled={pending}
              onClick={() => void rate(score)}
            >
              {score}
            </Button>
          ))}
        </div>
      ) : null}
      {role === "visitor" ? <Link href={`/sign-in?callbackUrl=/pitches/${slug}`}>Sign in to rate</Link> : null}
      {error ? <p role="alert">{error}</p> : null}
    </section>
  );
}
