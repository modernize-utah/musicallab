"use client";

import { SongRevisions } from "@/components/views/revision-compare";
import { PageContainer, PageHeader } from "@/components/common/page";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { useProjectSongs } from "@/hooks/use-script";

export function SongList({ projectId }: { projectId: string }) {
  const songs = useProjectSongs(projectId);
  const rows = songs.data ?? [];

  return (
    <PageContainer>
      <PageHeader title="Songs" description="Each song names its act, scene, and singers." />
      {songs.isPending ? <LoadingState label="Loading songs…" /> : null}
      {songs.error ? <ErrorState error={songs.error} retry={() => void songs.refetch()} /> : null}
      {songs.data && rows.length === 0 ? (
        <EmptyState title="No songs yet." description="Add a song from the working script." />
      ) : null}
      {songs.data && rows.length > 0 ? (
        <ul className="flex flex-col gap-4">
          {rows.map((song) => {
            const singers = [...song.characters.map((row) => row.name), ...song.ensembles.map((row) => row.name)];
            return (
              <li key={song.id}>
                <h2 className="text-base font-medium">{song.title}</h2>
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
