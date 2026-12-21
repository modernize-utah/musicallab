"use client";

import { useState } from "react";
import { useCreateNote, useNotes } from "@/hooks/use-notes";
import { useTenantDraftDirty } from "@/hooks/use-tenant-draft-dirty";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PageContainer, PageHeader } from "@/components/common/page";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";

export function NotesView() {
  const notes = useNotes();
  const createNote = useCreateNote();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  useTenantDraftDirty(title.trim().length > 0 || body.trim().length > 0);

  if (notes.isPending) return <LoadingState label="Loading notes…" />;
  if (notes.isError) {
    return (
      <PageContainer>
        <PageHeader title="Notes" description="Notes are stored only for the active tenant." />
        <ErrorState error={notes.error} retry={() => void notes.refetch()} />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader title="Notes" description="Notes are stored only for the active tenant." />

      <Card>
        <CardHeader>
          <CardTitle>New note</CardTitle>
          <CardDescription>Saved through the backend-for-frontend.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              createNote.mutate(
                { title, body },
                {
                  onSuccess: () => {
                    setTitle("");
                    setBody("");
                  },
                },
              );
            }}
          >
            <FormField label="Title">
              {(field) => (
                <Input {...field} name="title" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={160} />
              )}
            </FormField>
            <FormField label="Body">
              {(field) => <Textarea {...field} name="body" value={body} onChange={(event) => setBody(event.target.value)} rows={4} />}
            </FormField>
            <FormError error={createNote.error} />
            <FormStatus message={createNote.isSuccess ? "Note saved." : null} />
            <Button type="submit" disabled={createNote.isPending}>
              {createNote.isPending ? "Saving" : "Save note"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {notes.data?.notes.length ? (
        <ul className="flex flex-col gap-3">
          {notes.data.notes.map((note) => (
            <li key={note.id}>
              <Card>
                <CardHeader>
                  <CardTitle>{note.title}</CardTitle>
                  <CardDescription>
                    <time dateTime={note.createdAt}>{new Date(note.createdAt).toLocaleString()}</time>
                  </CardDescription>
                </CardHeader>
                {note.body ? (
                  <CardContent>
                    <p className="text-sm whitespace-pre-wrap">{note.body}</p>
                  </CardContent>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No notes yet" description="Create the first note for this tenant." />
      )}
    </PageContainer>
  );
}
