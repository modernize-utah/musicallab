"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { ErrorState, LoadingState } from "@/components/common/states";
import { UnsavedDraftNotice } from "@/components/common/unsaved-draft";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

type Comments = { scenes: Record<string, string>; songs: Record<string, string> };

type Feedback = {
  instructions: string;
  overall: string;
  comments: Comments;
  scenes: Array<{ id: string; title: string }>;
  songs: Array<{ id: string; title: string }>;
  locked: boolean;
};

export function FeedbackForm({ licenseId }: { licenseId: string }) {
  const form = useQuery({
    queryKey: queryKeys.productions.feedback(licenseId),
    queryFn: async () => (await apiFetch<{ feedback: Feedback }>(`/api/bff/productions/${licenseId}/feedback`)).feedback,
  });
  if (form.isPending) return <LoadingState label="Loading feedback…" />;
  if (!form.data) return <ErrorState error={form.error} retry={() => void form.refetch()} />;
  return <FeedbackEditor licenseId={licenseId} feedback={form.data} />;
}

function FeedbackEditor({ licenseId, feedback }: { licenseId: string; feedback: Feedback }) {
  const client = useQueryClient();
  const [overall, setOverall] = useState(feedback.overall);
  const [comments, setComments] = useState<Comments>(feedback.comments);
  const submit = useMutation({
    mutationFn: () => apiFetch(`/api/bff/productions/${licenseId}/feedback`, { body: { overall, comments } }),
    onSuccess: async () => {
      toast.success("Feedback sent");
      await client.invalidateQueries({ queryKey: queryKeys.productions.feedback(licenseId) });
    },
  });
  const locked = feedback.locked;
  const changed = (kind: "scenes" | "songs") =>
    [...new Set([...Object.keys(comments[kind]), ...Object.keys(feedback.comments[kind])])].some(
      (id) => (comments[kind][id] ?? "") !== (feedback.comments[kind][id] ?? ""),
    );
  const draftDirty = !locked && (overall !== feedback.overall || changed("scenes") || changed("songs"));

  return (
    <PageContainer>
      <PageHeader title="Feedback" description={feedback.instructions || "Tell the writers how the show played."} />
      <UnsavedDraftNotice dirty={draftDirty} />
      <form
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          submit.mutate();
        }}
      >
        <FormField label="Overall">
          {(field) => <Textarea {...field} rows={5} value={overall} disabled={locked} onChange={(event) => setOverall(event.target.value)} />}
        </FormField>
        {feedback.scenes.length ? (
          <PageSection title="Scenes">
            {feedback.scenes.map((scene) => (
              <FormField key={scene.id} label={scene.title}>
                {(field) => (
                  <Textarea
                    {...field}
                    value={comments.scenes[scene.id] ?? ""}
                    disabled={locked}
                    onChange={(event) => setComments((current) => ({ ...current, scenes: { ...current.scenes, [scene.id]: event.target.value } }))}
                  />
                )}
              </FormField>
            ))}
          </PageSection>
        ) : null}
        {feedback.songs.length ? (
          <PageSection title="Songs">
            {feedback.songs.map((song) => (
              <FormField key={song.id} label={song.title}>
                {(field) => (
                  <Textarea
                    {...field}
                    value={comments.songs[song.id] ?? ""}
                    disabled={locked}
                    onChange={(event) => setComments((current) => ({ ...current, songs: { ...current.songs, [song.id]: event.target.value } }))}
                  />
                )}
              </FormField>
            ))}
          </PageSection>
        ) : null}
        <FormError error={submit.error} />
        <FormStatus message={submit.isSuccess ? "Feedback sent." : locked ? "Feedback is closed." : null} />
        <Button type="submit" className="w-fit" disabled={locked || submit.isPending}>
          Submit feedback
        </Button>
      </form>
    </PageContainer>
  );
}
