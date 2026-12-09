"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { readJson } from "@/lib/api";
import { catalogLabel, roleLabels, workflowLabel, type LabRole } from "@/lib/lab-project";
import { formatCents } from "@/lib/plan";
import { ScriptSections } from "@/components/views/script-sections";
import { VersionActions } from "@/components/views/version-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Project = {
  id: string;
  title: string;
  workflowPhase: string;
  catalogStatus: string;
  canInvite: boolean;
  canWrite: boolean;
  roles: Array<{ userId: string; name: string; email: string; role: LabRole }>;
};

export function LabProjectHome({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const plan = useQuery({
    queryKey: ["lab-plan", projectId],
    queryFn: async () =>
      readJson<{ plan: { cashGoalCents: number; estimateCents: number } }>(await fetch(`/api/bff/lab-projects/${projectId}/plan`)),
  });
  const project = useQuery({
    queryKey: ["lab-project", projectId],
    queryFn: async () => readJson<{ project: Project }>(await fetch(`/api/bff/lab-projects/${projectId}`)),
  });
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("collaborator");
  const [path, setPath] = useState("");
  const invite = useMutation({
    mutationFn: async () =>
      readJson<{ invite: { path: string } }>(
        await fetch(`/api/bff/lab-projects/${projectId}/invites`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, role }),
        }),
      ),
    onSuccess: (result) => {
      setPath(result.invite.path);
      setEmail("");
      void queryClient.invalidateQueries({ queryKey: ["lab-project", projectId] });
    },
  });
  const current = project.data?.project;
  const error = project.error ?? invite.error;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{current?.title ?? "Lab project"}</h1>
        <p className="text-sm">
          <Link className="underline underline-offset-4" href="/app/lab-projects">
            Lab projects
          </Link>
        </p>
      </div>
      {project.isPending ? <p className="text-sm text-muted-foreground">Loading lab project…</p> : null}
      {error ? <p role="alert">{error.message}</p> : null}
      {current ? (
        <>
          <p className="text-sm">{workflowLabel(current.workflowPhase)}</p>
          <p className="text-sm">{catalogLabel(current.catalogStatus)}</p>
          {plan.data ? (
            <>
              <p>Estimate {formatCents(plan.data.plan.estimateCents)}</p>
              <p>Cash to raise {formatCents(plan.data.plan.cashGoalCents)}</p>
            </>
          ) : null}
          <section aria-label="People" className="space-y-2">
            <h2 className="text-base font-medium">People</h2>
            <ul className="flex flex-col gap-2">
              {current.roles.map((person) => (
                <li key={`${person.userId}-${person.role}`}>
                  {person.email} {roleLabels[person.role]}
                </li>
              ))}
            </ul>
          </section>
          {current.canInvite ? (
            <form
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                invite.mutate();
              }}
            >
              <div className="flex flex-col gap-2">
                <Label htmlFor="invite-email">Email</Label>
                <Input id="invite-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="invite-role">Role</Label>
                <select
                  id="invite-role"
                  className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                >
                  <option value="collaborator">Collaborator</option>
                  <option value="voter">Voter</option>
                  <option value="commenter">Commenter</option>
                </select>
              </div>
              <Button type="submit" disabled={invite.isPending || !email.trim()}>
                Invite
              </Button>
            </form>
          ) : null}
          <p className="text-sm">
            <Link className="underline underline-offset-4" href={`/app/lab-projects/${projectId}/script`}>
              Working script
            </Link>
            {" · "}
            <Link className="underline underline-offset-4" href={`/app/lab-projects/${projectId}/songs`}>
              Songs
            </Link>
            {" · "}
            <Link className="underline underline-offset-4" href={`/app/lab-projects/${projectId}/assets`}>
              Assets
            </Link>
            {" · "}
            <Link className="underline underline-offset-4" href={`/app/lab-projects/${projectId}/plan`}>
              Plan
            </Link>
            {" · "}
            <Link className="underline underline-offset-4" href={`/app/lab-projects/${projectId}/campaign`}>
              Campaign
            </Link>
            {" · "}
            <Link className="underline underline-offset-4" href={`/app/lab-projects/${projectId}/demo`}>
              Demo
            </Link>
            {" · "}
            <Link className="underline underline-offset-4" href={`/app/lab-projects/${projectId}/vetting`}>
              Vetting
            </Link>
            {" · "}
            <Link className="underline underline-offset-4" href={`/app/lab-projects/${projectId}/beta`}>
              Beta materials
            </Link>
            {" · "}
            <Link className="underline underline-offset-4" href={`/app/lab-projects/${projectId}/terms`}>
              Terms
            </Link>
            {" · "}
            <Link className="underline underline-offset-4" href="/catalog">
              Catalog
            </Link>
          </p>
          <VersionActions projectId={projectId} />
          <ScriptSections projectId={projectId} canWrite={current.canWrite} />
          {path ? (
            <p className="text-sm">
              <Link className="underline underline-offset-4" href={path}>
                {path}
              </Link>
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
