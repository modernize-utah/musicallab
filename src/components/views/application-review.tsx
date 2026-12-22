"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { FormError, FormField } from "@/components/common/form-field";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { ErrorState, LoadingState } from "@/components/common/states";
import { humanize } from "@/components/common/status-badge";
import { personLabel } from "@/hooks/use-production-people";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { UnsavedDraftNotice } from "@/components/common/unsaved-draft";

type Review = {
  application: {
    id: string;
    userId: string;
    videoPathname: string;
    profile: {
      name: string;
      email: string;
      vocalRange: string;
      training: string;
      interests: string;
      media: Array<{ kind: string; pathname: string }>;
    };
    answers: Array<{ prompt: string; body: string }>;
    notes?: Array<{ id: string; body: string }>;
  };
};

export function ApplicationReview({ auditionId, applicationId }: { auditionId: string; applicationId: string }) {
  const client = useQueryClient();
  const queryKey = queryKeys.productions.application(applicationId);
  const review = useQuery({
    queryKey,
    queryFn: async () => {
      const payload = await apiFetch<Review>(`/api/bff/auditions/${auditionId}/applications/${applicationId}`);
      await client.invalidateQueries({ queryKey: queryKeys.productions.auditionApplications(auditionId) });
      return payload;
    },
  });
  const [body, setBody] = useState("");
  const save = useMutation({
    mutationFn: () => apiFetch(`/api/bff/applications/${applicationId}/notes`, { body: { body } }),
    onSuccess: async () => {
      setBody("");
      await client.invalidateQueries({ queryKey });
      toast.success("Note saved");
    },
  });

  if (review.isPending) return <LoadingState label="Loading application…" />;
  if (!review.data) return <ErrorState error={review.error} retry={() => void review.refetch()} />;
  const { application } = review.data;
  const { profile } = application;

  return (
    <PageContainer>
      <PageHeader title={personLabel({ userId: application.userId, ...profile }, "Applicant")} description="Opening this application marks it seen." />
      <UnsavedDraftNotice dirty={Boolean(application.notes) && body.trim() !== ""} />
      <PageSection title="Performer profile">
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
          <dt className="text-muted-foreground">Vocal range</dt>
          <dd>{profile.vocalRange || "not set"}</dd>
          <dt className="text-muted-foreground">Training</dt>
          <dd>{profile.training || "not set"}</dd>
          <dt className="text-muted-foreground">Interests</dt>
          <dd>{profile.interests || "not set"}</dd>
          {profile.media.length ? (
            <>
              <dt className="text-muted-foreground">Media</dt>
              <dd>
                {profile.media.map((item) => (
                  <a key={item.pathname} className="mr-3 underline underline-offset-4" href={item.pathname.startsWith("http") ? item.pathname : `/api/bff/applications/${application.id}/video`}>
                    {humanize(item.kind)}
                  </a>
                ))}
              </dd>
            </>
          ) : null}
        </dl>
      </PageSection>
      {application.answers.length ? (
        <PageSection title="Answers">
          <dl className="flex flex-col gap-3 text-sm">
            {application.answers.map((answer) => (
              <div key={answer.prompt} className="flex flex-col gap-1">
                <dt className="font-medium">{answer.prompt}</dt>
                <dd className="text-muted-foreground">{answer.body || "No answer"}</dd>
              </div>
            ))}
          </dl>
        </PageSection>
      ) : null}
      {application.videoPathname ? (
        <a className="w-fit text-sm font-medium underline underline-offset-4" href={`/api/bff/applications/${application.id}/video`}>
          Audition video
        </a>
      ) : null}
      {application.notes ? (
        <PageSection title="Staff notes" description="Only production staff see these.">
          {application.notes.length ? (
            <ul className="flex flex-col gap-2 text-sm">
              {application.notes.map((note) => (
                <li key={note.id} className="rounded-md bg-muted px-3 py-2">
                  {note.body}
                </li>
              ))}
            </ul>
          ) : null}
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              save.mutate();
            }}
          >
            <FormField label="Note">
              {(field) => <Textarea {...field} required value={body} onChange={(event) => setBody(event.target.value)} />}
            </FormField>
            <FormError error={save.error} />
            <Button type="submit" className="w-fit" disabled={save.isPending}>
              Save note
            </Button>
          </form>
        </PageSection>
      ) : null}
    </PageContainer>
  );
}
