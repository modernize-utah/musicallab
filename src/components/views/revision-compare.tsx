"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/common/native-select";
import { queryKeys } from "@/lib/query-keys";

type SceneRevision = {
  id: string;
  number: number;
  title: string;
  content: { lines: Array<{ id: string; rendered: string }> };
};

type SongRevision = {
  id: string;
  number: number;
  title: string;
  description: string;
  singers: Array<{ name: string }>;
};

export function SceneRevisions({ projectId, sceneId }: { projectId: string; sceneId: string }) {
  const revisions = useQuery({
    queryKey: queryKeys.labProjects.sceneRevisions(projectId, sceneId),
    queryFn: async () =>
      apiFetch<{ revisions: SceneRevision[] }>(`/api/bff/lab-projects/${projectId}/scenes/${sceneId}/revisions`),
  });
  const rows = revisions.data?.revisions ?? [];
  const earlier = rows.slice(0, -1);
  const [selected, setSelected] = useState("");
  const current = earlier.find((row) => row.id === selected);
  if (revisions.isPending || earlier.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={`revision-${sceneId}`}>Previous revision</Label>
      <NativeSelect
        id={`revision-${sceneId}`}
        value={selected}
        onChange={(event) => setSelected(event.target.value)}
      >
        <option value="">Current only</option>
        {earlier.map((row) => (
          <option key={row.id} value={row.id}>
            Revision {row.number}
          </option>
        ))}
      </NativeSelect>
      {current ? (
        <section aria-label={`Previous revision ${current.number}`} className="rounded-md border border-border p-3">
          <h4 className="text-sm font-medium">Previous · {current.title}</h4>
          <p className="text-sm text-muted-foreground">Current is the working scene above this revision.</p>
          {current.content.lines.length === 0 ? <p className="text-sm">No lines yet.</p> : null}
          <ol className="flex flex-col gap-1">
            {current.content.lines.map((line) => (
              <li key={line.id}>{line.rendered}</li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}

export function SongRevisions({ projectId, songId }: { projectId: string; songId: string }) {
  const revisions = useQuery({
    queryKey: queryKeys.labProjects.songRevisions(projectId, songId),
    queryFn: async () => apiFetch<{ revisions: SongRevision[] }>(`/api/bff/lab-projects/${projectId}/songs/${songId}/revisions`),
  });
  const rows = revisions.data?.revisions ?? [];
  const earlier = rows.slice(0, -1);
  const [selected, setSelected] = useState("");
  const current = earlier.find((row) => row.id === selected);
  if (revisions.isPending || earlier.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={`song-revision-${songId}`}>Previous revision</Label>
      <NativeSelect
        id={`song-revision-${songId}`}
        value={selected}
        onChange={(event) => setSelected(event.target.value)}
      >
        <option value="">Current only</option>
        {earlier.map((row) => (
          <option key={row.id} value={row.id}>
            Revision {row.number}
          </option>
        ))}
      </NativeSelect>
      {current ? (
        <section aria-label={`Previous revision ${current.number}`} className="rounded-md border border-border p-3">
          <h4 className="text-sm font-medium">Previous · {current.title}</h4>
          <p className="text-sm text-muted-foreground">Current is the working song above this revision.</p>
          <p className="text-sm">{current.singers.map((singer) => singer.name).join(", ") || "No singers yet."}</p>
          {current.description ? <p className="text-sm">{current.description}</p> : null}
        </section>
      ) : null}
    </div>
  );
}
