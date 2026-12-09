"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { readJson } from "@/lib/api";

type FrozenVersion = {
  id: string;
  number: number;
  label: string;
  acts: Array<{ sourceId: string; title: string; scenes: Array<{ sourceId: string; title: string; lines: Array<{ sourceId: string; rendered: string }> }> }>;
  songs: Array<{ sourceId: string; title: string; description: string; singers: string[] }>;
};

export function VersionReader({ projectId, versionId }: { projectId: string; versionId: string }) {
  const version = useQuery({
    queryKey: ["version", projectId, versionId],
    queryFn: async () => readJson<{ version: FrozenVersion }>(await fetch(`/api/bff/lab-projects/${projectId}/versions/${versionId}`)),
  });
  const current = version.data?.version;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <p className="text-sm">
        <Link className="underline underline-offset-4" href={`/app/lab-projects/${projectId}`}>
          Lab project
        </Link>
      </p>
      <h1 className="text-2xl font-semibold">{current ? `Version ${current.number}` : "Version"}</h1>
      {version.isPending ? <p className="text-sm text-muted-foreground">Loading version…</p> : null}
      {version.error ? <p role="alert">{version.error.message}</p> : null}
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
    </div>
  );
}
