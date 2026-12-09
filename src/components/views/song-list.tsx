"use client";

import { useQuery } from "@tanstack/react-query";
import { SongRevisions } from "@/components/views/revision-compare";
import { readJson } from "@/lib/api";

type ListedSong = {
  id: string;
  title: string;
  description: string;
  actTitle: string;
  sceneTitle: string;
  characters: Array<{ id: string; name: string }>;
  ensembles: Array<{ id: string; name: string }>;
};

export function SongList({ projectId }: { projectId: string }) {
  const songs = useQuery({
    queryKey: ["songs", projectId],
    queryFn: async () => readJson<{ songs: ListedSong[] }>(await fetch(`/api/bff/lab-projects/${projectId}/songs`)),
  });
  const rows = songs.data?.songs ?? [];

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-semibold">Songs</h1>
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
    </div>
  );
}
