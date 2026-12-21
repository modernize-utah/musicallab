"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { PageContainer, PageHeader } from "@/components/common/page";
import { EmptyState, LoadingState, QueryState } from "@/components/common/states";
import { StatusBadge, humanize, toneFor } from "@/components/common/status-badge";
import { queryKeys } from "@/lib/query-keys";

type Production = { id: string; title: string; companyName: string; status: string };

function statusLabel(status: string) {
  if (status === "accepted") return "Licensed";
  if (status === "awaiting_payment") return "Awaiting payment";
  if (status === "void") return "Void";
  return humanize(status);
}

export function ProductionsList() {
  const list = useQuery({
    queryKey: queryKeys.productions.list,
    queryFn: async () => apiFetch<{ productions: Production[] }>("/api/bff/productions"),
  });
  return (
    <PageContainer>
      <PageHeader title="Productions" description="Shows this company has licensed." />
      <QueryState
        query={list}
        loading={<LoadingState label="Loading productions…" />}
        isEmpty={(data) => data.productions.length === 0}
        empty={<EmptyState title="No productions yet" description="Accept a public show to start a production." />}
      >
        {(data) => (
          <ul className="flex flex-col gap-2">
            {data.productions.map((production) => (
              <li key={production.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-4 py-3">
                <div className="flex flex-col gap-1">
                  <span className="font-medium">{production.title}</span>
                  <span className="text-sm text-muted-foreground">{production.companyName}</span>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge tone={toneFor(production.status)}>{statusLabel(production.status)}</StatusBadge>
                  <Link className="text-sm underline underline-offset-4" href={`/app/productions/${production.id}`}>
                    Open {production.title}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </PageContainer>
  );
}
