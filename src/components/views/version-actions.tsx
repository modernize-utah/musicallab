"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingState } from "@/components/common/states";
import { FormError } from "@/components/common/form-field";
import { queryKeys } from "@/lib/query-keys";

type VersionSummary = { id: string; number: number; label: string };

export function VersionActions({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const versions = useQuery({
    queryKey: queryKeys.labProjects.versions(projectId),
    queryFn: async () => apiFetch<{ canSnapshot: boolean; versions: VersionSummary[] }>(`/api/bff/lab-projects/${projectId}/versions`),
  });
  const snapshot = useMutation({
    mutationFn: async () =>
      apiFetch(`/api/bff/lab-projects/${projectId}/versions`, { method: "POST", body: {} }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.labProjects.versions(projectId) });
    },
  });
  const rows = versions.data?.versions ?? [];

  return (
    <section aria-label="Versions" className="space-y-2">
      <h2 className="text-base font-medium">Versions</h2>
      {versions.isPending ? <LoadingState label="Loading versions…" /> : null}
      {versions.error ? <ErrorState error={versions.error} retry={() => void versions.refetch()} /> : null}
      {snapshot.error ? <FormError error={snapshot.error} /> : null}
      {versions.isSuccess && rows.length === 0 ? <p className="text-sm">No versions yet.</p> : null}
      {rows.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {rows.map((version) => (
            <li key={version.id}>
              <Link className="underline underline-offset-4" href={`/app/lab-projects/${projectId}/versions/${version.id}`}>
                Version {version.number}
              </Link>
              {version.label ? <span className="text-sm text-muted-foreground"> {version.label}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {versions.data?.canSnapshot ? (
        <Button type="button" variant="outline" disabled={snapshot.isPending} onClick={() => snapshot.mutate()}>
          Snapshot
        </Button>
      ) : null}
    </section>
  );
}
