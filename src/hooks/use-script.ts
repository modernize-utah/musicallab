"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

export type Named = { id: string; name: string };
export type ScriptLine = { id: string; kind: "dialog" | "song"; rendered: string; songId: string | null };
export type Presence = { characterIds: string[]; ensembleIds: string[]; locationIds: string[] };
export type ScriptScene = { id: string; title: string; presence: Presence; lines: ScriptLine[] };
export type ScriptAct = { id: string; title: string; scenes: ScriptScene[] };
export type WorkingScript = {
  canWrite: boolean;
  characters: Named[];
  ensembles: Named[];
  locations: Named[];
  acts: ScriptAct[];
};
export type ProjectSong = {
  id: string;
  sceneId: string;
  title: string;
  description: string;
  actTitle: string;
  sceneTitle: string;
  characters: Named[];
  ensembles: Named[];
};

export function useWorkingScript(projectId: string) {
  return useQuery({
    queryKey: queryKeys.labProjects.script(projectId),
    queryFn: async () => (await apiFetch<{ script: WorkingScript }>(`/api/bff/lab-projects/${projectId}/script`)).script,
  });
}

export function useProjectSongs(projectId: string) {
  return useQuery({
    queryKey: queryKeys.labProjects.songs(projectId),
    queryFn: async () => (await apiFetch<{ songs: ProjectSong[] }>(`/api/bff/lab-projects/${projectId}/songs`)).songs,
  });
}

/** Refetches the script and its songs after an edit. */
export function useRefreshScript(projectId: string) {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: queryKeys.labProjects.script(projectId) }),
      client.invalidateQueries({ queryKey: queryKeys.labProjects.songs(projectId) }),
    ]);
}
