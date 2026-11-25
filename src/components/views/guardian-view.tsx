"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { readJson } from "@/lib/api";
import { Button } from "@/components/ui/button";

type Proposal = { id: string; description: string; guardianStatus: string };

export function GuardianView() {
  const queryClient = useQueryClient();
  const queue = useQuery({
    queryKey: ["guardian"],
    queryFn: async () => readJson<{ guardian: Proposal[] }>(await fetch("/api/bff/proposals")),
  });
  const decide = useMutation({
    mutationFn: async (input: { proposalId: string; decision: "approved" | "declined" }) =>
      readJson(await fetch("/api/bff/proposals", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input),
      })),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ["guardian"] }),
  });
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Guardian approvals</h1>
      <p className="text-sm text-muted-foreground">Staff cannot accept a proposal from someone under 18 until you approve it.</p>
      {queue.data?.guardian.length === 0 ? <p className="text-sm text-muted-foreground">Nothing is waiting on you.</p> : null}
      {queue.data?.guardian.map((proposal) => (
        <article key={proposal.id} className="rounded-lg border border-border p-3 text-sm">
          <p>{proposal.description}</p>
          <div className="mt-2 flex gap-2">
            <Button type="button" onClick={() => decide.mutate({ proposalId: proposal.id, decision: "approved" })}>Approve</Button>
            <Button type="button" variant="outline" onClick={() => decide.mutate({ proposalId: proposal.id, decision: "declined" })}>Decline</Button>
          </div>
        </article>
      ))}
      {decide.isError ? <p role="alert">{decide.error.message}</p> : null}
    </div>
  );
}
