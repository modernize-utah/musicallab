"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageContainer, PageHeader } from "@/components/common/page";
import { queryKeys } from "@/lib/query-keys";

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
    queryKey: queryKeys.pitches.mine,
    queryFn: async () => apiFetch<{ pitches: PitchSummary[] }>("/api/bff/pitches"),
  });
  const create = useMutation({
    mutationFn: async (nextTitle: string) =>
      apiFetch<{ pitch: { id: string } }>("/api/bff/pitches", { method: "POST", body: { title: nextTitle } }),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.pitches.mine });
      router.push(`/app/pitches/${result.pitch.id}`);
    },
  });

  return (
    <PageContainer>
      <div className="space-y-1">
        <PageHeader title="Pitches" />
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
    </PageContainer>
  );
}
