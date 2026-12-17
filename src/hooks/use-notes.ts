"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

export type Note = {
  id: string;
  tenantId: string;
  title: string;
  body: string;
  createdAt: string;
};

export function useNotes() {
  return useQuery({
    queryKey: queryKeys.tenantNotes,
    queryFn: () => apiFetch<{ notes: Note[] }>("/api/bff/notes"),
  });
}

export function useCreateNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { title: string; body: string }) =>
      apiFetch<{ note: Note }>("/api/bff/notes", { body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.tenantNotes }),
  });
}
