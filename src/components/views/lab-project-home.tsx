"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { catalogLabel, roleLabels, workflowLabel } from "@/lib/lab-project";
import { formatCents } from "@/lib/plan";
import { ScriptSections } from "@/components/views/script-sections";
import { VersionActions } from "@/components/views/version-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageContainer, PageHeader } from "@/components/common/page";
import { NativeSelect } from "@/components/common/native-select";
import { FormError } from "@/components/common/form-field";
import { LoadingState } from "@/components/common/states";
import { queryKeys } from "@/lib/query-keys";
import { useLabPlan, useLabProject } from "@/hooks/use-lab-project";

export function LabProjectHome({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const plan = useLabPlan(projectId);
  const project = useLabProject(projectId);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("collaborator");
  const [path, setPath] = useState("");
  const invite = useMutation({
    mutationFn: async () =>
      apiFetch<{ invite: { path: string } }>(`/api/bff/lab-projects/${projectId}/invites`, { method: "POST", body: { email, role } }),
    onSuccess: (result) => {
      setPath(result.invite.path);
      setEmail("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.labProjects.detail(projectId) });
    },
  });
  const current = project.data;
  const error = project.error ?? invite.error;

  return (
    <PageContainer>
      <PageHeader
        title={current?.title ?? "Lab project"}
        description={current ? `${workflowLabel(current.workflowPhase)} · ${catalogLabel(current.catalogStatus)}` : undefined}
      />
      {project.isPending ? <LoadingState label="Loading lab project…" /> : null}
      <FormError error={error} />
      {current ? (
        <>
          {plan.data ? (
            <>
              <p>Estimate {formatCents(plan.data.estimateCents)}</p>
              <p>Cash to raise {formatCents(plan.data.cashGoalCents)}</p>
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
                <NativeSelect
                  id="invite-role"
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                >
                  <option value="collaborator">Collaborator</option>
                  <option value="voter">Voter</option>
                  <option value="commenter">Commenter</option>
                </NativeSelect>
              </div>
              <Button type="submit" disabled={invite.isPending || !email.trim()}>
                Invite
              </Button>
            </form>
          ) : null}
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
    </PageContainer>
  );
}
