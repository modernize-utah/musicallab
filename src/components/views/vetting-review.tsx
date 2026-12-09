"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { readJson } from "@/lib/api";

type Target = { targetType: "book" | "song"; songId: string | null; title: string };

export function VettingReview({ slug, targets }: { slug: string; targets: Target[] }) {
  return (
    <div className="grid gap-4">
      {targets.map((target) => (
        <ReviewForm key={`${target.targetType}-${target.songId ?? "book"}`} slug={slug} target={target} />
      ))}
    </div>
  );
}

function ReviewForm({ slug, target }: { slug: string; target: Target }) {
  const router = useRouter();
  const [score, setScore] = useState("");
  const [body, setBody] = useState("");
  const [saved, setSaved] = useState(false);
  const submit = useMutation({
    mutationFn: async () =>
      readJson(
        await fetch(`/api/bff/vetting/${slug}/reviews`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            targetType: target.targetType,
            songId: target.songId,
            score: score === "" ? null : Number(score),
            body,
          }),
        }),
      ),
    onSuccess: () => {
      setSaved(true);
      router.refresh();
    },
  });
  return (
    <form
      className="grid gap-3 rounded-lg border border-line p-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit.mutate();
      }}
    >
      <h2 className="text-xl font-semibold">{target.title}</h2>
      <label className="grid gap-1 text-sm">
        Score
        <select className="rounded-md border border-line px-3 py-2" value={score} onChange={(event) => setScore(event.target.value)}>
          <option value="">No score</option>
          <option value="1">1</option>
          <option value="2">2</option>
          <option value="3">3</option>
          <option value="4">4</option>
          <option value="5">5</option>
        </select>
      </label>
      <label className="grid gap-1 text-sm">
        Comment
        <textarea className="min-h-24 rounded-md border border-line px-3 py-2" value={body} onChange={(event) => setBody(event.target.value)} />
      </label>
      <Button type="submit" disabled={submit.isPending}>
        Submit review
      </Button>
      {saved ? <p className="text-sm">Review saved.</p> : null}
      {submit.error ? <p className="text-sm text-danger">{submit.error.message}</p> : null}
    </form>
  );
}
