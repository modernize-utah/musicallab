"use client";

import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { readJson } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

type Review = {
  application: {
    id: string;
    userId: string;
    videoPathname: string;
    profile: { vocalRange: string; training: string; interests: string; media: Array<{ kind: string; pathname: string }> };
    answers: Array<{ prompt: string; body: string }>;
    notes?: Array<{ id: string; body: string }>;
  };
};

export function ApplicationReview({ auditionId, applicationId }: { auditionId: string; applicationId: string }) {
  const client = useQueryClient();
  const review = useQuery({
    queryKey: ["application", applicationId],
    queryFn: async () => readJson<Review>(await fetch(`/api/bff/auditions/${auditionId}/applications/${applicationId}`)),
  });
  const [body, setBody] = useState("");
  const save = useMutation({
    mutationFn: async () =>
      readJson(
        await fetch(`/api/bff/applications/${applicationId}/notes`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ body }),
        }),
      ),
    onSuccess: async () => {
      setBody("");
      await client.invalidateQueries({ queryKey: ["application", applicationId] });
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  const application = review.data?.application;
  if (!application) return <p>{review.isError ? review.error.message : "Loading application…"}</p>;
  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
      <h1 className="text-3xl font-semibold">{application.userId}</h1>
      <p>Vocal range {application.profile.vocalRange || "not set"}</p>
      <p>Training {application.profile.training || "not set"}</p>
      <p>Interests {application.profile.interests || "not set"}</p>
      {application.profile.media.map((item) => (
        <p key={item.pathname}>{item.kind}</p>
      ))}
      {application.answers.map((answer) => (
        <p key={answer.prompt}>
          {answer.prompt} {answer.body}
        </p>
      ))}
      {application.videoPathname ? <a href={`/api/bff/applications/${application.id}/video`}>Audition video</a> : null}
      <ul>
        {application.notes?.map((note) => (
          <li key={note.id}>{note.body}</li>
        ))}
      </ul>
      {application.notes ? (
        <form className="flex flex-col gap-3" onSubmit={onSubmit}>
          <Label htmlFor="staff-note">Note</Label>
          <textarea id="staff-note" className="min-h-24 rounded-lg border px-3 py-2" value={body} onChange={(event) => setBody(event.target.value)} />
          <Button type="submit">Save note</Button>
          {save.isError ? <p role="alert">{save.error.message}</p> : null}
        </form>
      ) : null}
    </main>
  );
}
