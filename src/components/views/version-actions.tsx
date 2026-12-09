"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { readJson } from "@/lib/api";
import { Button } from "@/components/ui/button";

type VersionSummary = { id: string; number: number; label: string };

export function VersionActions({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const versions = useQuery({
    queryKey: ["versions", projectId],
    queryFn: async () => readJson<{ canSnapshot: boolean; versions: VersionSummary[] }>(await fetch(`/api/bff/lab-projects/${projectId}/versions`)),
  });
  const snapshot = useMutation({
    mutationFn: async () =>
      readJson(
        await fetch(`/api/bff/lab-projects/${projectId}/versions`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({}),
        }),
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["versions", projectId] });
    },
  });
  const rows = versions.data?.versions ?? [];

  return (
    <section aria-label="Versions" className="space-y-2">
      <h2 className="text-base font-medium">Versions</h2>
      {versions.error || snapshot.error ? <p role="alert">{(versions.error ?? snapshot.error)?.message}</p> : null}
      {rows.length === 0 ? <p className="text-sm">No versions yet.</p> : null}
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
