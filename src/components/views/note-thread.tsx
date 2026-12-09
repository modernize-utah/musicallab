"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { readJson } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type Note = { id: string; body: string };
type NoteList = { canWrite: boolean; notes: Note[] };

export function NoteThread({
  projectId,
  targetType,
  targetId,
  label,
}: {
  projectId: string;
  targetType: "act" | "scene" | "content" | "character" | "ensemble" | "song";
  targetId: string;
  label: string;
}) {
  const queryClient = useQueryClient();
  const notes = useQuery({
    queryKey: ["notes", projectId, targetType, targetId],
    queryFn: async () =>
      readJson<NoteList>(
        await fetch(`/api/bff/lab-projects/${projectId}/notes?targetType=${encodeURIComponent(targetType)}&targetId=${encodeURIComponent(targetId)}`),
      ),
  });
  const [body, setBody] = useState("");
  const add = useMutation({
    mutationFn: async () =>
      readJson(
        await fetch(`/api/bff/lab-projects/${projectId}/notes`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ targetType, targetId, body }),
        }),
      ),
    onSuccess: () => {
      setBody("");
      void queryClient.invalidateQueries({ queryKey: ["notes", projectId, targetType, targetId] });
    },
  });
  const rows = notes.data?.notes ?? [];
  const fieldId = `note-${targetType}-${targetId}`;

  return (
    <div className="flex flex-col gap-2">
      {notes.error || add.error ? <p role="alert">{(notes.error ?? add.error)?.message}</p> : null}
      {rows.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {rows.map((note) => (
            <li key={note.id} className="text-sm">
              {note.body}
            </li>
          ))}
        </ul>
      ) : null}
      {notes.data?.canWrite ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            add.mutate();
          }}
        >
          <Label htmlFor={fieldId}>{label}</Label>
          <Textarea id={fieldId} value={body} onChange={(event) => setBody(event.target.value)} />
          <Button type="submit" variant="outline" size="sm" disabled={add.isPending || !body.trim()}>
            Add note
          </Button>
        </form>
      ) : null}
    </div>
  );
}
