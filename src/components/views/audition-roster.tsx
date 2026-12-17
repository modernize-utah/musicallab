"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/common/page";
import { EmptyState, QueryState } from "@/components/common/states";
import { StatusBadge, humanize, toneFor } from "@/components/common/status-badge";
import { personLabel } from "@/hooks/use-production-people";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

type Application = { id: string; userId: string; status: string; profile: { name: string; email: string } };

export function AuditionRoster({ licenseId, auditionId }: { licenseId: string; auditionId: string }) {
  const list = useQuery({
    queryKey: queryKeys.productions.auditionApplications(auditionId),
    queryFn: async () => (await apiFetch<{ applications: Application[] }>(`/api/bff/auditions/${auditionId}/applications`)).applications,
  });
  return (
    <PageContainer>
      <PageHeader
        title="Audition"
        description="Applications from people who want to join the cast."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={`/app/auditions/${auditionId}/apply`}>Apply</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href={`/app/productions/${licenseId}/casts`}>Go to casts</Link>
            </Button>
          </>
        }
      />
      <QueryState
        query={list}
        isEmpty={(rows) => rows.length === 0}
        empty={<EmptyState title="No applications yet" description="Share the audition link so people can apply." />}
      >
        {(rows) => (
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
            {rows.map((application) => (
              <li key={application.id} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                <Link
                  className="font-medium underline-offset-4 hover:underline"
                  href={`/app/productions/${licenseId}/auditions/${auditionId}/applications/${application.id}`}
                >
                  {personLabel({ userId: application.userId, ...application.profile }, "Applicant")}
                </Link>
                <StatusBadge tone={toneFor(application.status)}>{humanize(application.status)}</StatusBadge>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </PageContainer>
  );
}
