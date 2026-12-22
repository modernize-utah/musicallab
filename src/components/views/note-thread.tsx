"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmButton } from "@/components/common/confirm-button";
import { FormError } from "@/components/common/form-field";
import { ErrorState, LoadingState } from "@/components/common/states";
import { useUnsavedField } from "@/components/common/unsaved-draft";
import { queryKeys } from "@/lib/query-keys";

function noteName(body: string) {
  const trimmed = body.trim();
  return trimmed.length > 40 ? `${trimmed.slice(0, 40)}…` : trimmed;
}

type Note = { id: string; body: string };

function NoteRow({
  note,
  canWrite,
  onSave,
  onDelete,
}: {
  note: Note;
  canWrite: boolean;
  onSave: (body: string) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(note.body);
  useUnsavedField(useId(), canWrite && editing && body !== note.body);
  if (!editing) {
    return (
      <li className="flex flex-col gap-1 text-sm text-muted-foreground">
        <span>{note.body}</span>
        {canWrite ? (
          <span className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
              Edit note
            </Button>
            <ConfirmButton
              variant="outline"
              size="sm"
              destructive
              title={`Delete “${noteName(note.body)}”?`}
              description={`${noteName(note.body)} is removed from this part of the script.`}
              confirmLabel={`Delete ${noteName(note.body)}`}
              onConfirm={onDelete}
            >
              Delete {noteName(note.body)}
            </ConfirmButton>
          </span>
        ) : null}
      </li>
    );
  }
  return (
    <li>
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          onSave(body);
          setEditing(false);
        }}
      >
        <Textarea value={body} onChange={(event) => setBody(event.target.value)} aria-label="Edit note" />
        <Button type="submit" variant="outline" size="sm" className="w-fit">
          Save note
        </Button>
      </form>
    </li>
  );
}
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
    queryKey: queryKeys.labProjects.notes(projectId, targetType, targetId),
    queryFn: async () =>
      apiFetch<NoteList>(`/api/bff/lab-projects/${projectId}/notes?targetType=${encodeURIComponent(targetType)}&targetId=${encodeURIComponent(targetId)}`),
  });
  const [body, setBody] = useState("");
  useUnsavedField(useId(), Boolean(notes.data?.canWrite) && body.trim() !== "");
  const add = useMutation({
    mutationFn: async () =>
      apiFetch(`/api/bff/lab-projects/${projectId}/notes`, { method: "POST", body: { targetType, targetId, body } }),
    onSuccess: () => {
      setBody("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.labProjects.notes(projectId, targetType, targetId) });
    },
  });
  const update = useMutation({
    mutationFn: (note: Note) =>
      apiFetch(`/api/bff/lab-projects/${projectId}/notes/${note.id}`, { method: "PATCH", body: { body: note.body } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.labProjects.notes(projectId, targetType, targetId) });
    },
  });
  const remove = useMutation({
    mutationFn: (noteId: string) => apiFetch(`/api/bff/lab-projects/${projectId}/notes/${noteId}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.labProjects.notes(projectId, targetType, targetId) });
    },
  });
  const rows = notes.isSuccess ? notes.data.notes : [];
  const fieldId = `note-${targetType}-${targetId}`;

  return (
    <div className="flex flex-col gap-2">
      {notes.isPending ? <LoadingState label="Loading notes…" rows={2} /> : null}
      {notes.isError ? <ErrorState error={notes.error} retry={() => void notes.refetch()} /> : null}
      {notes.isError ? null : notes.isSuccess && rows.length === 0 ? <p className="text-sm text-muted-foreground">No notes yet.</p> : null}
      <FormError error={add.error ?? update.error ?? remove.error} />
      {rows.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {rows.map((note) => (
            <NoteRow key={note.id} note={note} canWrite={Boolean(notes.data?.canWrite)} onSave={(body) => update.mutate({ ...note, body })} onDelete={() => remove.mutate(note.id)} />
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
