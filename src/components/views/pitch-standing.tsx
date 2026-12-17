import type { PitchStanding } from "@/lib/pitch-standing";

export function PitchStandingView({ standing }: { standing: PitchStanding }) {
  const decision = standing.decision === "greenlit" ? "Greenlit" : standing.decision === "rejected" ? "Rejected" : "Waiting";
  const countLabel = `${standing.count} unique rating${standing.count === 1 ? "" : "s"}`;
  return (
    <section className="space-y-2" aria-label="Sponsorship">
      <h2 className="text-base font-medium">Sponsorship</h2>
      <p>{countLabel}</p>
      <p>Average {standing.averageDisplay}</p>
      <p>
        {standing.eligibleCount ? "Met" : "Not met"}: at least {standing.minRatings} unique rating{standing.minRatings === 1 ? "" : "s"}
      </p>
      <p>
        {standing.eligibleAverage ? "Met" : "Not met"}: average over {standing.minAverage}
      </p>
      <p>{standing.greenlit ? "Met" : "Not met"}: staff greenlight</p>
      <p>{standing.tosCompliant ? "Met" : "Not met"}: terms of service</p>
      <p>Decision: {decision}</p>
      {standing.comment ? <p>{standing.comment}</p> : null}
      <p>{standing.eligible ? "Eligible" : "Blocked"}</p>
    </section>
  );
}
