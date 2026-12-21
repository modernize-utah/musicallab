"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { PageContainer, PageHeader } from "@/components/common/page";
import { ErrorState, LoadingState } from "@/components/common/states";
import { queryKeys } from "@/lib/query-keys";

type FrozenVersion = {
  id: string;
  number: number;
  label: string;
  acts: Array<{ sourceId: string; title: string; scenes: Array<{ sourceId: string; title: string; lines: Array<{ sourceId: string; rendered: string }> }> }>;
  songs: Array<{ sourceId: string; title: string; description: string; singers: string[] }>;
};

export function VersionReader({ projectId, versionId }: { projectId: string; versionId: string }) {
  const version = useQuery({
    queryKey: queryKeys.labProjects.version(projectId, versionId),
    queryFn: async () => apiFetch<{ version: FrozenVersion }>(`/api/bff/lab-projects/${projectId}/versions/${versionId}`),
  });
  const current = version.data?.version;

  return (
    <PageContainer>
      <p className="text-sm">
        <Link className="underline underline-offset-4" href={`/app/lab-projects/${projectId}`}>
          Lab project
        </Link>
      </p>
      <PageHeader title={current ? `Version ${current.number}` : "Version"} />
      {version.isPending ? <LoadingState label="Loading version…" /> : null}
      {version.error ? <ErrorState error={version.error} retry={() => void version.refetch()} /> : null}
      {current ? (
        <p>Version {current.number} is a frozen snapshot of this project. It does not change when the working script changes.</p>
      ) : null}
      {current?.label ? <p className="text-sm">{current.label}</p> : null}
      {current?.acts.map((act) => (
        <section key={act.sourceId} aria-label={act.title} className="flex flex-col gap-3">
          <h2 className="text-xl font-medium">{act.title}</h2>
          {act.scenes.map((scene) => (
            <article key={scene.sourceId} className="flex flex-col gap-2 rounded-lg border border-border p-4">
              <h3 className="text-base font-medium">{scene.title}</h3>
              {scene.lines.length === 0 ? <p className="text-sm">No lines yet.</p> : null}
              <ol className="flex flex-col gap-1">
                {scene.lines.map((line) => (
                  <li key={line.sourceId}>{line.rendered}</li>
                ))}
              </ol>
            </article>
          ))}
        </section>
      ))}
      {current && current.songs.length > 0 ? (
        <section aria-label="Songs" className="flex flex-col gap-2">
          <h2 className="text-base font-medium">Songs</h2>
          {current.songs.map((song) => (
            <p key={song.sourceId}>
              {song.title}
              {song.singers.length > 0 ? ` · ${song.singers.join(", ")}` : ""}
            </p>
          ))}
        </section>
      ) : null}
    </PageContainer>
  );
}
