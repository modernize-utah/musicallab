"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/common/page";
import { EmptyState, LoadingState, QueryState } from "@/components/common/states";
import { StatusBadge, humanize, toneFor } from "@/components/common/status-badge";
import { personLabel } from "@/hooks/use-production-people";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

type Application = { id: string; userId: string; status: string; profile: { name: string; email: string } };
type Audition = { audition: { title: string; opensAt: string; closesAt: string }; canManage: boolean };

const when = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function AuditionRoster({ licenseId, auditionId }: { licenseId: string; auditionId: string }) {
  const audition = useQuery({
    queryKey: queryKeys.productions.audition(auditionId),
    queryFn: () => apiFetch<Audition>(`/api/bff/auditions/${auditionId}`),
  });
  const list = useQuery({
    queryKey: queryKeys.productions.auditionApplications(auditionId),
    queryFn: async () => (await apiFetch<{ applications: Application[] }>(`/api/bff/auditions/${auditionId}/applications`)).applications,
  });
  const applyPath = `/app/auditions/${auditionId}/apply`;
  const [copied, setCopied] = useState(false);
  const title = audition.data?.audition.title ?? "Audition";
  const windowText = audition.data
    ? `${when.format(new Date(audition.data.audition.opensAt))} to ${when.format(new Date(audition.data.audition.closesAt))}`
    : "Applications from people who want to join the cast.";
  const count = list.data?.length;
  return (
    <PageContainer>
      <PageHeader
        title={title}
        description={`${windowText}${typeof count === "number" ? ` · ${count} ${count === 1 ? "application" : "applications"}` : ""}`}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={async () => {
                await navigator.clipboard.writeText(`${window.location.origin}${applyPath}`);
                setCopied(true);
              }}
            >
              Copy apply link
            </Button>
            <Button variant="outline" asChild>
              <Link href={applyPath}>Apply</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href={`/app/productions/${licenseId}/casts`}>Go to casts</Link>
            </Button>
          </>
        }
      />
      {copied ? <p role="status" className="text-sm">Apply link copied.</p> : null}
      <p className="text-sm text-muted-foreground">Opening an application marks it seen.</p>
      <QueryState
        query={list}
        loading={<LoadingState label="Loading applications…" />}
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
