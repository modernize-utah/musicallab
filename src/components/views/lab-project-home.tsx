"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { catalogLabel, roleLabels, workflowLabel, type InviteRole } from "@/lib/lab-project";
import { formatCents } from "@/lib/plan";
import { ScriptSections } from "@/components/views/script-sections";
import { VersionActions } from "@/components/views/version-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { NativeSelect } from "@/components/common/native-select";
import { FormError, FormStatus } from "@/components/common/form-field";
import { ErrorState, LoadingState } from "@/components/common/states";
import { UnsavedDraftProvider, useUnsavedField } from "@/components/common/unsaved-draft";
import { queryKeys } from "@/lib/query-keys";
import { useLabPlan, useLabProject } from "@/hooks/use-lab-project";

type CreatedInvite = { email: string; role: InviteRole; path: string };

export function LabProjectHome({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const plan = useLabPlan(projectId);
  const project = useLabProject(projectId);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InviteRole>("collaborator");
  const [created, setCreated] = useState<CreatedInvite | null>(null);
  const [copied, setCopied] = useState(false);
  const invite = useMutation({
    mutationFn: async () =>
      apiFetch<{ invite: CreatedInvite }>(`/api/bff/lab-projects/${projectId}/invites`, { method: "POST", body: { email, role } }),
    onSuccess: (result) => {
      setCreated(result.invite);
      setCopied(false);
      setEmail("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.labProjects.detail(projectId) });
    },
  });
  const current = project.data;

  return (
    <PageContainer>
      <UnsavedDraftProvider>
      <InviteDraft dirty={Boolean(current?.canInvite) && Boolean(email.trim() || role !== "collaborator")} />
      <PageHeader
        title={current?.title ?? "Lab project"}
        description={current ? `${workflowLabel(current.workflowPhase)} · ${catalogLabel(current.catalogStatus)}` : undefined}
      />
      {project.isPending ? <LoadingState label="Loading lab project…" /> : null}
      <FormError error={project.error} />
      {current ? (
        <>
          <PageSection title="Plan" description="Estimate and cash to raise come from the saved plan.">
            {plan.isPending ? <LoadingState label="Loading plan…" /> : null}
            {plan.error ? <ErrorState error={plan.error} retry={() => void plan.refetch()} /> : null}
            {plan.data ? (
              <>
                <p>Estimate {formatCents(plan.data.estimateCents)}</p>
                <p>Cash to raise {formatCents(plan.data.cashGoalCents)}</p>
                <Link className="underline underline-offset-4" href={`/app/lab-projects/${projectId}/plan`}>
                  Open plan
                </Link>
              </>
            ) : null}
          </PageSection>
          <PageSection title="People" description={`${current.roles.length} ${current.roles.length === 1 ? "person" : "people"} on this project.`}>
            <ul className="flex flex-col gap-2">
              {current.roles.map((person) => (
                <li key={`${person.userId}-${person.role}`}>
                  {person.email} {roleLabels[person.role]}
                </li>
              ))}
            </ul>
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
                  <NativeSelect id="invite-role" value={role} onChange={(event) => setRole(event.target.value as InviteRole)}>
                    <option value="collaborator">Collaborator</option>
                    <option value="voter">Voter</option>
                    <option value="commenter">Commenter</option>
                  </NativeSelect>
                </div>
                <Button type="submit" disabled={invite.isPending || !email.trim()}>
                  {invite.isPending ? "Inviting…" : "Invite"}
                </Button>
                <FormError error={invite.error} />
                {created ? <InviteResult invite={created} copied={copied} onCopied={() => setCopied(true)} /> : null}
              </form>
            ) : null}
          </PageSection>
          <VersionActions projectId={projectId} />
          <ScriptSections projectId={projectId} canWrite={current.canWrite} />
        </>
      ) : null}
      </UnsavedDraftProvider>
    </PageContainer>
  );
}

function InviteDraft({ dirty }: { dirty: boolean }) {
  useUnsavedField("invite", dirty);
  return null;
}

function InviteResult({ invite, copied, onCopied }: { invite: CreatedInvite; copied: boolean; onCopied: () => void }) {
  const role = roleLabels[invite.role] ?? invite.role;
  const path = invite.path.trim();
  return (
    <div className="flex flex-col items-start gap-2">
      <FormStatus message={path ? `Invited ${invite.email} as ${role}.` : `Invited ${invite.email} as ${role}. No invite link was returned.`} />
      {path ? (
        <>
          <Link className="underline underline-offset-4" href={path}>
            Open invite link
          </Link>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const absolute = new URL(path, window.location.origin).toString();
              void navigator.clipboard.writeText(absolute).then(onCopied);
            }}
          >
            Copy invite link
          </Button>
          {copied ? <FormStatus message="Invite link copied." /> : null}
        </>
      ) : null}
    </div>
  );
}
