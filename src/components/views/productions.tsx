"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { PageContainer, PageHeader } from "@/components/common/page";
import { queryKeys } from "@/lib/query-keys";

type Production = { id: string; title: string; companyName: string; status: string };

export function ProductionsList() {
  const list = useQuery({
    queryKey: queryKeys.productions.list,
    queryFn: async () => apiFetch<{ productions: Production[] }>("/api/bff/productions"),
  });
  const productions = list.data?.productions ?? [];
  return (
    <PageContainer>
      <PageHeader title="Productions" />
      {productions.length === 0 ? <p>No productions yet.</p> : null}
      <ul className="flex flex-col gap-2">
        {productions.map((production) => (
          <li key={production.id}>
            <Link href={`/app/productions/${production.id}`}>
              {production.title} · {production.companyName}
            </Link>
          </li>
        ))}
      </ul>
    </PageContainer>
  );
}
