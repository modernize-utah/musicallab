"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";
import { catalogLabel, workflowLabel } from "@/lib/lab-project";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { NativeSelect } from "@/components/common/native-select";
import { FormError, FormField } from "@/components/common/form-field";
import { Checkbox } from "@/components/common/checkbox";
import { ErrorState, LoadingState } from "@/components/common/states";
import { queryKeys } from "@/lib/query-keys";

type Target = {
  targetType: "book" | "song";
  songId: string | null;
  title: string;
  count: number;
  met: boolean;
  ownerApproved: boolean;
  pmApproved: boolean;
};

type Vetting = {
  workflowPhase: string;
  catalogStatus: string;
  canManage: boolean;
  round: { audience: "public" | "project" } | null;
  targets: Target[];
  lines: string[];
};

export function VettingDesk({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [audience, setAudience] = useState("public");
  const vetting = useQuery({
    queryKey: queryKeys.labProjects.vetting(projectId),
    queryFn: async () => (await apiFetch<{ vetting: Vetting }>(`/api/bff/lab-projects/${projectId}/vetting`)).vetting,
  });
  function refresh() {
    return queryClient.invalidateQueries({ queryKey: queryKeys.labProjects.vetting(projectId) });
  }
  const start = useMutation({
    mutationFn: () => apiFetch(`/api/bff/lab-projects/${projectId}/vetting/rounds`, { body: { audience } }),
    onSuccess: () => refresh(),
  });
  const enter = useMutation({
    mutationFn: () => apiFetch(`/api/bff/lab-projects/${projectId}/vetting/enter-beta-prep`, { method: "POST" }),
    onSuccess: () => refresh(),
  });

  if (vetting.isPending) {
    return (
      <PageContainer>
        <LoadingState label="Loading vetting…" />
      </PageContainer>
    );
  }
  if (!vetting.data) {
    return (
      <PageContainer>
        <ErrorState error={vetting.error} retry={() => void vetting.refetch()} />
      </PageContainer>
    );
  }
  const data = vetting.data;
  const managing = data.canManage && data.workflowPhase === "demo_vetting";
  const ready = data.targets.length > 0 && data.targets.every((target) => target.ownerApproved && target.pmApproved);

  return (
    <PageContainer>
      <PageHeader
        title="Vetting"
        description={`${workflowLabel(data.workflowPhase)} · ${catalogLabel(data.catalogStatus)}`}
        actions={
          managing ? (
            <Button type="button" disabled={!ready || enter.isPending} onClick={() => enter.mutate()}>
              Enter Beta prep
            </Button>
          ) : null
        }
      />
      <FormError error={enter.error} />
      {managing ? (
        <PageSection title="Round" description="Public rounds take reviews from anyone signed in. Project rounds stay inside the team.">
          <form
            className="flex flex-wrap items-end gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              start.mutate();
            }}
          >
            <FormField label="Audience">
              {(field) => (
                <NativeSelect {...field} value={audience} onChange={(event) => setAudience(event.target.value)}>
                  <option value="public">Public</option>
                  <option value="project">Project</option>
                </NativeSelect>
              )}
            </FormField>
            <Button type="submit" disabled={start.isPending}>
              Start round
            </Button>
          </form>
          <FormError error={start.error} />
        </PageSection>
      ) : null}
      {data.lines.length > 0 ? (
        <PageSection title="Scene text">
          <div className="flex flex-col gap-2 text-sm">
            {data.lines.map((line, index) => (
              <p key={`${index}-${line}`}>{line}</p>
            ))}
          </div>
        </PageSection>
      ) : null}
      {data.targets.map((target) => (
        <TargetRule key={`${target.targetType}-${target.songId ?? "book"}`} projectId={projectId} target={target} canManage={managing} onSaved={refresh} />
      ))}
    </PageContainer>
  );
}

function TargetRule({
  projectId,
  target,
  canManage,
  onSaved,
}: {
  projectId: string;
  target: Target;
  canManage: boolean;
  onSaved: () => Promise<void>;
}) {
  const [minReviews, setMinReviews] = useState("1");
  const [minScore, setMinScore] = useState("");
  const [requireComment, setRequireComment] = useState(true);
  const save = useMutation({
    mutationFn: () =>
      apiFetch(`/api/bff/lab-projects/${projectId}/vetting/rules`, {
        method: "PUT",
        body: {
          targetType: target.targetType,
          songId: target.songId,
          minReviews: Number(minReviews),
          minScore: minScore === "" ? null : Number(minScore),
          requireComment,
        },
      }),
    onSuccess: () => onSaved(),
  });
  const approve = useMutation({
    mutationFn: () => apiFetch(`/api/bff/lab-projects/${projectId}/vetting/approvals`, { body: { targetType: target.targetType, songId: target.songId } }),
    onSuccess: () => onSaved(),
  });
  return (
    <PageSection
      title={target.title}
      className="rounded-xl border border-border p-4"
      description={`${target.count} qualifying · ${target.met ? "rule met" : "rule not met"} · Owner ${target.ownerApproved ? "approved" : "has not approved"} · Project manager ${target.pmApproved ? "approved" : "has not approved"}`}
      actions={
        canManage ? (
          <Button type="button" variant="outline" size="sm" disabled={!target.met || approve.isPending} onClick={() => approve.mutate()}>
            Approve {target.title}
          </Button>
        ) : null
      }
    >
      {canManage ? (
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Minimum reviews">
              {(field) => (
                <Input {...field} type="number" min={1} step={1} required value={minReviews} onChange={(event) => setMinReviews(event.target.value)} />
              )}
            </FormField>
            <FormField label="Minimum score" description="From 1 to 5. Leave blank for any score.">
              {(field) => (
                <Input {...field} type="number" min={1} max={5} step={1} value={minScore} onChange={(event) => setMinScore(event.target.value)} />
              )}
            </FormField>
          </div>
          <Checkbox label="Require a comment" checked={requireComment} onChange={(event) => setRequireComment(event.target.checked)} />
          <FormError error={save.error} />
          <Button type="submit" size="sm" variant="outline" className="w-fit" disabled={save.isPending}>
            Save rule
          </Button>
        </form>
      ) : null}
      <FormError error={approve.error} />
    </PageSection>
  );
}
