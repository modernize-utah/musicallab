"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { NativeSelect } from "@/components/common/native-select";
import { UnsavedDraftProvider, useUnsavedField } from "@/components/common/unsaved-draft";
import { UnsavedNavigationGuard } from "@/components/common/unsaved-navigation-guard";

type Target = { targetType: "book" | "song"; songId: string | null; title: string };

export function VettingReview({ slug, targets }: { slug: string; targets: Target[] }) {
  return (
    <UnsavedDraftProvider>
      <UnsavedNavigationGuard />
      <div className="grid gap-4">
        {targets.map((target) => (
          <ReviewForm key={`${target.targetType}-${target.songId ?? "book"}`} slug={slug} target={target} />
        ))}
      </div>
    </UnsavedDraftProvider>
  );
}

function ReviewForm({ slug, target }: { slug: string; target: Target }) {
  const router = useRouter();
  const [score, setScore] = useState("");
  const [body, setBody] = useState("");
  const [saved, setSaved] = useState(false);
  const [submitted, setSubmitted] = useState({ score: "", body: "" });
  useUnsavedField(`${target.targetType}-${target.songId ?? "book"}`, score !== submitted.score || body !== submitted.body);
  const submit = useMutation({
    mutationFn: async () =>
      apiFetch(`/api/bff/vetting/${slug}/reviews`, { method: "POST", body: {
            targetType: target.targetType,
            songId: target.songId,
            score: score === "" ? null : Number(score),
            body,
          } }),
    onSuccess: () => {
      setSubmitted({ score, body });
      setSaved(true);
      router.refresh();
    },
  });
  return (
    <form
      className="grid gap-3 rounded-lg border border-border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit.mutate();
      }}
    >
      <h2 className="text-xl font-semibold">{target.title}</h2>
      <label className="grid gap-1 text-sm">
        Score
        <NativeSelect value={score} onChange={(event) => setScore(event.target.value)}>
          <option value="">No score</option>
          <option value="1">1</option>
          <option value="2">2</option>
          <option value="3">3</option>
          <option value="4">4</option>
          <option value="5">5</option>
        </NativeSelect>
      </label>
      <label className="grid gap-1 text-sm">
        Comment
        <textarea className="min-h-24 rounded-md border border-border px-3 py-2" value={body} onChange={(event) => setBody(event.target.value)} />
      </label>
      <Button type="submit" disabled={submit.isPending}>
        Submit review
      </Button>
      {saved ? <p className="text-sm">Review saved.</p> : null}
      {submit.error ? <p className="text-sm text-destructive">{submit.error.message}</p> : null}
    </form>
  );
}
