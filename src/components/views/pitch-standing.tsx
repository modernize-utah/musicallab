import type { PitchStanding } from "@/lib/pitch-standing";
import { StatusBadge } from "@/components/common/status-badge";
import { cn } from "@/lib/utils";

function GateItem({ met, children }: { met: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3 rounded-md border border-border px-3 py-2">
      <span
        className={cn(
          "mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-medium",
          met ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-muted text-muted-foreground",
        )}
        aria-hidden="true"
      >
        {met ? "✓" : "–"}
      </span>
      <span className="text-sm">{children}</span>
    </li>
  );
}

export function PitchStandingView({ standing }: { standing: PitchStanding }) {
  const decision = standing.decision === "greenlit" ? "Greenlit" : standing.decision === "rejected" ? "Rejected" : "Waiting";
  const countLabel = `${standing.count} unique rating${standing.count === 1 ? "" : "s"}`;

  return (
    <section className="space-y-3 rounded-lg border border-border p-4" aria-label="Sponsorship">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-medium">Sponsorship</h2>
        <StatusBadge tone={standing.eligible ? "success" : "warning"}>{standing.eligible ? "Eligible" : "Blocked"}</StatusBadge>
      </div>
      <p className="text-sm text-muted-foreground">
        {countLabel} · Average {standing.averageDisplay}
      </p>
      <p className="text-sm font-medium">Decision: {decision}</p>
      {standing.comment ? <p className="text-sm text-muted-foreground">{standing.comment}</p> : null}
      <ul className="flex flex-col gap-2" aria-label="Sponsorship gates">
        <GateItem met={standing.eligibleCount}>
          {standing.eligibleCount ? "Met" : "Not met"}: at least {standing.minRatings} unique rating
          {standing.minRatings === 1 ? "" : "s"}
        </GateItem>
        <GateItem met={standing.eligibleAverage}>
          {standing.eligibleAverage ? "Met" : "Not met"}: average over {standing.minAverage}
        </GateItem>
        <GateItem met={standing.greenlit}>{standing.greenlit ? "Met" : "Not met"}: staff greenlight</GateItem>
        <GateItem met={standing.tosCompliant}>{standing.tosCompliant ? "Met" : "Not met"}: terms of service</GateItem>
      </ul>
    </section>
  );
}
