"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import type { StaffDecisionName } from "@/lib/pitch-standing";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/common/page";
import { EmptyState, LoadingState, QueryState } from "@/components/common/states";
import { StatusBadge, toneFor } from "@/components/common/status-badge";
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
      <PageHeader title="Pitch queue" description="Published pitches waiting for a staff decision." />
      <QueryState
        query={queue}
        loading={<LoadingState label="Loading pitch queue…" />}
        isEmpty={(data) => data.pitches.length === 0}
        empty={<EmptyState title="No pitches in the queue." description="Published pitches appear here for triage." />}
      >
        {({ pitches }) => (
          <ul className="flex flex-col gap-3">
            {pitches.map((pitch) => {
              const decision = decisionLabel(pitch.decision);
              return (
                <li key={pitch.id} className="flex flex-col gap-3 rounded-lg border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-2">
                    <p className="font-medium">{pitch.title}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge tone={pitch.eligible ? "success" : "warning"}>
                        {pitch.eligible ? "Eligible" : "Blocked"}
                      </StatusBadge>
                      <StatusBadge tone={toneFor(decision)}>{decision}</StatusBadge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {pitch.count} unique rating{pitch.count === 1 ? "" : "s"} · Average {pitch.averageDisplay}
                      {pitch.tosCompliant ? " · Terms met" : " · Terms not met"}
                    </p>
                  </div>
                  <Button asChild className="w-fit shrink-0">
                    <Link href={`/app/staff/pitches/${pitch.id}`}>Review</Link>
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </QueryState>
    </PageContainer>
  );
}
