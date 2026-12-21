"use client";

import { FormEvent, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { PageContainer, PageHeader } from "@/components/common/page";
import { ErrorState, LoadingState } from "@/components/common/states";
import { queryKeys } from "@/lib/query-keys";

type Audition = {
  audition: {
    title: string;
    videoAllowed: boolean;
    questions: Array<{ id: string; prompt: string; required: boolean }>;
  };
};

export function ApplyForm({ auditionId }: { auditionId: string }) {
  const audition = useQuery({
    queryKey: queryKeys.productions.audition(auditionId),
    queryFn: async () => apiFetch<Audition>(`/api/bff/auditions/${auditionId}`),
  });
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [video, setVideo] = useState<File | null>(null);
  const submit = useMutation({
    mutationFn: async () => {
      const questions = audition.data?.audition.questions ?? [];
      const body = new FormData();
      body.set("answers", JSON.stringify(questions.map((question) => ({ questionId: question.id, body: answers[question.id] ?? "" }))));
      if (video) body.set("video", video);
      return apiFetch(`/api/bff/auditions/${auditionId}/applications`, { method: "POST", body: body });
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    submit.mutate();
  }

  if (audition.isPending) return <LoadingState label="Loading audition…" />;
  if (audition.isError || !audition.data) {
    return <ErrorState error={audition.error ?? new Error("Audition could not be loaded")} retry={() => void audition.refetch()} />;
  }
  return (
    <PageContainer size="narrow">
      <PageHeader title={audition.data.audition.title} />
      <form className="flex flex-col gap-3" onSubmit={onSubmit}>
        {audition.data.audition.questions.map((question) => (
          <FormField key={question.id} label={question.prompt}>
            {(field) => (
              <Input
                {...field}
                value={answers[question.id] ?? ""}
                onChange={(event) => setAnswers({ ...answers, [question.id]: event.target.value })}
              />
            )}
          </FormField>
        ))}
        {audition.data.audition.videoAllowed ? (
          <FormField label="Video">
            {(field) => <Input {...field} type="file" accept="video/*" onChange={(event) => setVideo(event.target.files?.[0] ?? null)} />}
          </FormField>
        ) : null}
        <Button type="submit" disabled={submit.isPending}>
          {submit.isPending ? "Submitting…" : "Submit application"}
        </Button>
        <FormError error={submit.error} />
        <FormStatus message={submit.isSuccess ? "Application submitted." : null} />
      </form>
    </PageContainer>
  );
}
