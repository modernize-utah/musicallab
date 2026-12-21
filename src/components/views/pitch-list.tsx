"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageActions, PageContainer, PageHeader } from "@/components/common/page";
import { EmptyState, LoadingState, QueryState } from "@/components/common/states";
import { FormError } from "@/components/common/form-field";
import { StatusBadge, toneFor } from "@/components/common/status-badge";
import { queryKeys } from "@/lib/query-keys";

type PitchSummary = {
  id: string;
  title: string;
  slug: string | null;
  status: "draft" | "published";
  updatedAt: string;
};

const updatedFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export function PitchList() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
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
      setOpen(false);
      setTitle("");
      router.push(`/app/pitches/${result.pitch.id}`);
    },
  });

  const newPitchButton = (
    <Button type="button" onClick={() => setOpen(true)}>
      New pitch
    </Button>
  );

  return (
    <PageContainer>
      <PageHeader
        title="Pitches"
        description="A pitch can be a premise or a full storyline. Drafts stay private."
        actions={<PageActions primary={newPitchButton} />}
      />

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            setTitle("");
            create.reset();
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New pitch</DialogTitle>
            <DialogDescription>Give the pitch a working title. You can edit everything after it is created.</DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              create.mutate(title);
            }}
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="pitch-title">Title</Label>
              <Input
                id="pitch-title"
                value={title}
                maxLength={140}
                onChange={(event) => setTitle(event.target.value)}
                required
                autoFocus
              />
            </div>
            <FormError error={create.error} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={create.isPending || !title.trim()}>
                Create pitch
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <QueryState
        query={pitches}
        loading={<LoadingState label="Loading pitches…" />}
        isEmpty={(data) => data.pitches.length === 0}
        empty={
          <EmptyState
            title="You have no pitches yet."
            description="Start with a title. You can add premise, materials, and publish when you are ready."
          />
        }
      >
        {({ pitches: rows }) => (
          <ul className="flex flex-col gap-2">
            {rows.map((pitch) => {
              const statusLabel = pitch.status === "published" ? "Published" : "Draft";
              return (
                <li key={pitch.id}>
                  <Link
                    href={`/app/pitches/${pitch.id}`}
                    className="flex flex-col gap-1 rounded-lg border border-border px-3 py-3 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className="font-medium">{pitch.title || "Untitled"}</span>
                    <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      <StatusBadge tone={toneFor(statusLabel)}>{statusLabel}</StatusBadge>
                      <time dateTime={pitch.updatedAt}>{updatedFormatter.format(new Date(pitch.updatedAt))}</time>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </QueryState>
    </PageContainer>
  );
}
