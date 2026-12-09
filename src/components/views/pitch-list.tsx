"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { readJson } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type PitchSummary = {
  id: string;
  title: string;
  slug: string | null;
  status: "draft" | "published";
  updatedAt: string;
};

export function PitchList() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const pitches = useQuery({
    queryKey: ["pitches"],
    queryFn: async () => readJson<{ pitches: PitchSummary[] }>(await fetch("/api/bff/pitches")),
  });
  const create = useMutation({
    mutationFn: async (nextTitle: string) =>
      readJson<{ pitch: { id: string } }>(
        await fetch("/api/bff/pitches", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ title: nextTitle }),
        }),
      ),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ["pitches"] });
      router.push(`/app/pitches/${result.pitch.id}`);
    },
  });

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Pitches</h1>
        <p className="text-sm text-muted-foreground">A pitch can be a premise or a full storyline. Drafts stay private.</p>
      </div>
      <form
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate(title);
        }}
      >
        <div className="flex flex-1 flex-col gap-2">
          <Label htmlFor="pitch-title">Title</Label>
          <Input
            id="pitch-title"
            value={title}
            maxLength={140}
            onChange={(event) => setTitle(event.target.value)}
            required
          />
        </div>
        <Button type="submit" disabled={create.isPending}>
          Create pitch
        </Button>
      </form>
      {create.isError ? <p role="alert">{create.error.message}</p> : null}
      {pitches.isError ? <p role="alert">{pitches.error.message}</p> : null}
      {pitches.data?.pitches.length === 0 ? <p className="text-sm text-muted-foreground">You have no pitches yet.</p> : null}
      <ul className="flex flex-col gap-2">
        {pitches.data?.pitches.map((pitch) => (
          <li key={pitch.id}>
            <Link href={`/app/pitches/${pitch.id}`} className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
              <span>{pitch.title || "Untitled"}</span>
              <span className="text-sm text-muted-foreground">{pitch.status === "published" ? "Published" : "Draft"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
