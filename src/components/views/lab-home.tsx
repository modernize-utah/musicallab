"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/common/page";
import { queryKeys } from "@/lib/query-keys";
import { usePlatformMe } from "@/hooks/use-platform";

type Company = { id: string; name: string; roles: string[] };

export function LabHome() {
  const queryClient = useQueryClient();
  const membership = usePlatformMe();
  const companies = useQuery({
    queryKey: queryKeys.communities,
    queryFn: async () => apiFetch<{ communities: Company[] }>("/api/bff/communities"),
  });
  const activate = useMutation({
    mutationFn: async (tenantId: string) =>
      apiFetch("/api/bff/tenants/active", { method: "POST", body: { tenantId } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.communities });
    },
  });

  return (
    <PageContainer>
      <div className="space-y-1">
        <PageHeader title="Musical Lab" />
        <p className="text-sm text-muted-foreground">You are a member of Musical Lab.</p>
        <ul className="flex flex-col gap-1 text-sm">
          <li><Link className="underline underline-offset-4" href="/app/pitches">Your pitches</Link></li>
          <li><Link className="underline underline-offset-4" href="/app/lab-projects">Lab projects</Link></li>
          <li><Link className="underline underline-offset-4" href="/catalog">Catalog</Link></li>
          <li><Link className="underline underline-offset-4" href="/app/productions">Productions</Link></li>
        </ul>
      </div>
      {membership.isError ? <p role="alert">{membership.error.message}</p> : null}
      {membership.data?.role === "staff" ? (
        <section aria-label="Staff" className="rounded-lg border border-border p-4">
          <h2 className="text-base font-medium">Staff</h2>
          <p className="mt-1 text-sm text-muted-foreground">You can read every pitch.</p>
          <p className="mt-2 text-sm">
            <Link className="underline underline-offset-4" href="/app/staff/pitches">
              Pitch queue
            </Link>
          </p>
        </section>
      ) : null}
      <section aria-label="Companies" className="rounded-lg border border-border p-4">
        <h2 className="text-base font-medium">Companies</h2>
        <p className="mt-1 text-sm text-muted-foreground">Switch the active company. A producer company is created when a license is accepted.</p>
        {companies.isError ? <p role="alert">{companies.error.message}</p> : null}
        <ul className="mt-3 flex flex-col gap-2">
          {companies.data?.communities.map((company) => (
            <li key={company.id} className="flex items-center justify-between gap-3 text-sm">
              <span>{company.name}</span>
              <Button type="button" variant="outline" onClick={() => activate.mutate(company.id)}>
                Use {company.name}
              </Button>
            </li>
          ))}
        </ul>
        {activate.isError ? <p role="alert">{activate.error.message}</p> : null}
      </section>
    </PageContainer>
  );
}
