"use client";

import { SongRevisions } from "@/components/views/revision-compare";
import { PageContainer, PageHeader } from "@/components/common/page";
import { useProjectSongs } from "@/hooks/use-script";

export function SongList({ projectId }: { projectId: string }) {
  const songs = useProjectSongs(projectId);
  const rows = songs.data ?? [];

  return (
    <PageContainer>
      <PageHeader title="Songs" />
      {songs.isPending ? <p className="text-sm text-muted-foreground">Loading songs…</p> : null}
      {songs.error ? <p role="alert">{songs.error.message}</p> : null}
      {songs.data && rows.length === 0 ? <p className="text-sm">No songs yet.</p> : null}
      {rows.length > 0 ? (
        <ul className="flex flex-col gap-4">
          {rows.map((song) => {
            const singers = [...song.characters.map((row) => row.name), ...song.ensembles.map((row) => row.name)];
            return (
              <li key={song.id}>
                <p className="font-medium">{song.title}</p>
                <p className="text-sm text-muted-foreground">
                  {song.actTitle} · {song.sceneTitle}
                </p>
                <p className="text-sm">{singers.length > 0 ? singers.join(", ") : "No singers yet."}</p>
                {song.description ? <p className="text-sm">{song.description}</p> : null}
                <SongRevisions projectId={projectId} songId={song.id} />
              </li>
            );
          })}
        </ul>
      ) : null}
    </PageContainer>
  );
}
