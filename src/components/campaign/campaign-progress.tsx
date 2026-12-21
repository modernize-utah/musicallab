import { formatCents } from "@/lib/plan";

export function CampaignProgress({ goalCents, paidCents }: { goalCents: number; paidCents: number }) {
  const pct = goalCents > 0 ? Math.min(100, Math.round((paidCents / goalCents) * 100)) : 0;

  return (
    <section aria-label="Campaign progress" className="flex flex-col gap-3 rounded-xl border border-border p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-3xl font-semibold tracking-tight">Money received {formatCents(paidCents)}</p>
          <p className="text-sm text-muted-foreground">Goal {formatCents(goalCents)}</p>
        </div>
        <p className="text-sm font-medium text-muted-foreground">{pct}%</p>
      </div>
      <div
        role="progressbar"
        aria-label="Funding progress"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${pct}%` }} />
      </div>
    </section>
  );
}
