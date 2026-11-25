"use client";

import { useQuery } from "@tanstack/react-query";
import { readJson } from "@/lib/api";

type Proposal = { id: string; status: string; description: string; guardianStatus: string };

export function ApplicationsView() {
  const applications = useQuery({
    queryKey: ["applications"],
    queryFn: async () => readJson<{ applications: Proposal[] }>(await fetch("/api/bff/proposals")),
  });
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Applications</h1>
      {applications.isError ? <p role="alert">{applications.error.message}</p> : null}
      {applications.data?.applications.length === 0 ? <p className="text-sm text-muted-foreground">You have not applied yet.</p> : null}
      <ul className="flex flex-col gap-2">
        {applications.data?.applications.map((proposal) => (
          <li key={proposal.id} className="rounded-lg border border-border p-3 text-sm">
            <p className="font-medium">{proposal.status}</p>
            <p>{proposal.description}</p>
            <p className="text-muted-foreground">Guardian: {proposal.guardianStatus}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
