"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import type { StaffDecisionName } from "@/lib/pitch-standing";
import { PageContainer, PageHeader } from "@/components/common/page";
import { queryKeys } from "@/lib/query-keys";

type QueueRow = {
  id: string;
  title: string;
  count: number;
  averageDisplay: string;
  decision: StaffDecisionName | "waiting";
  tosCompliant: boolean;
  eligible: boolean;
};

function decisionLabel(decision: QueueRow["decision"]) {
  if (decision === "greenlit") return "Greenlit";
  if (decision === "rejected") return "Rejected";
  return "Waiting";
}

export function StaffQueue() {
  const queue = useQuery({
    queryKey: queryKeys.pitches.staffQueue,
    queryFn: async () => apiFetch<{ pitches: QueueRow[] }>("/api/bff/staff/pitches"),
  });

  return (
    <PageContainer>
      <div className="space-y-1">
        <PageHeader title="Pitch queue" />
        <p className="text-sm text-muted-foreground">Published pitches waiting for a staff decision.</p>
      </div>
      {queue.isPending ? <p className="text-sm text-muted-foreground">Loading queue…</p> : null}
      {queue.error ? <p role="alert">{queue.error.message}</p> : null}
      {queue.data ? (
        <ul className="flex flex-col gap-3">
          {queue.data.pitches.map((pitch) => (
            <li key={pitch.id} className="rounded-lg border border-border p-4">
              <Link className="font-medium underline underline-offset-4" href={`/app/staff/pitches/${pitch.id}`}>
                {pitch.title}
              </Link>
              <p className="mt-2 text-sm">
                {pitch.count} unique rating{pitch.count === 1 ? "" : "s"}
              </p>
              <p className="text-sm">Average {pitch.averageDisplay}</p>
              <p className="text-sm">{decisionLabel(pitch.decision)}</p>
              <p className="text-sm">{pitch.tosCompliant ? "Terms met" : "Terms not met"}</p>
              <p className="text-sm">{pitch.eligible ? "Eligible" : "Blocked"}</p>
            </li>
          ))}
        </ul>
      ) : null}
    </PageContainer>
  );
}
