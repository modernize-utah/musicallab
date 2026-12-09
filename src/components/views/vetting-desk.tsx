"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { readJson } from "@/lib/api";
import { catalogLabel, workflowLabel } from "@/lib/lab-project";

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
    queryKey: ["vetting", projectId],
    queryFn: async () => {
      const body = await readJson<{ vetting: Vetting }>(await fetch(`/api/bff/lab-projects/${projectId}/vetting`));
      return body.vetting;
    },
  });
  function refresh() {
    return queryClient.invalidateQueries({ queryKey: ["vetting", projectId] });
  }
  const start = useMutation({
    mutationFn: async () => readJson(await fetch(`/api/bff/lab-projects/${projectId}/vetting/rounds`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ audience }) })),
    onSuccess: () => refresh(),
  });
  const enter = useMutation({
    mutationFn: async () => readJson(await fetch(`/api/bff/lab-projects/${projectId}/vetting/enter-beta-prep`, { method: "POST" })),
    onSuccess: () => refresh(),
  });

  if (vetting.isLoading) return <p className="text-sm text-muted">Loading vetting…</p>;
  if (!vetting.data) return <p className="text-sm text-danger">This vetting round is unavailable.</p>;
  const data = vetting.data;
  const ready = data.targets.length > 0 && data.targets.every((target) => target.ownerApproved && target.pmApproved);

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-3xl font-semibold">Vetting</h1>
        <p className="mt-2 text-sm text-muted">
          {workflowLabel(data.workflowPhase)} · {catalogLabel(data.catalogStatus)}
        </p>
      </div>
      {data.lines.length > 0 ? (
        <section className="grid gap-2">
          <h2 className="text-xl font-semibold">Scene text</h2>
          {data.lines.map((line, index) => (
            <p key={`${index}-${line}`}>{line}</p>
          ))}
        </section>
      ) : null}
      {data.canManage && data.workflowPhase === "demo_vetting" ? (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            start.mutate();
          }}
        >
          <label className="grid gap-1 text-sm">
            Audience
            <select className="rounded-md border border-line px-3 py-2" value={audience} onChange={(event) => setAudience(event.target.value)}>
              <option value="public">Public</option>
              <option value="project">Project</option>
            </select>
          </label>
          <Button type="submit" disabled={start.isPending}>
            Start round
          </Button>
        </form>
      ) : null}
      {start.error ? <p className="text-sm text-danger">{start.error.message}</p> : null}
      {data.targets.map((target) => (
        <TargetRule key={`${target.targetType}-${target.songId ?? "book"}`} projectId={projectId} target={target} canManage={data.canManage && data.workflowPhase === "demo_vetting"} onSaved={refresh} />
      ))}
      {data.canManage && data.workflowPhase === "demo_vetting" ? (
        <Button type="button" disabled={!ready || enter.isPending} onClick={() => enter.mutate()}>
          Enter Beta prep
        </Button>
      ) : null}
      {enter.error ? <p className="text-sm text-danger">{enter.error.message}</p> : null}
    </div>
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
    mutationFn: async () =>
      readJson(
        await fetch(`/api/bff/lab-projects/${projectId}/vetting/rules`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            targetType: target.targetType,
            songId: target.songId,
            minReviews: Number(minReviews),
            minScore: minScore === "" ? null : Number(minScore),
            requireComment,
          }),
        }),
      ),
    onSuccess: () => onSaved(),
  });
  const approve = useMutation({
    mutationFn: async () =>
      readJson(
        await fetch(`/api/bff/lab-projects/${projectId}/vetting/approvals`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ targetType: target.targetType, songId: target.songId }),
        }),
      ),
    onSuccess: () => onSaved(),
  });
  return (
    <section className="grid gap-3 rounded-lg border border-line p-4">
      <h2 className="text-xl font-semibold">{target.title}</h2>
      <p className="text-sm text-muted">
        {target.count} qualifying {target.met ? "· rule met" : "· rule not met"} · Owner {target.ownerApproved ? "approved" : "has not approved"} · Project manager {target.pmApproved ? "approved" : "has not approved"}
      </p>
      {canManage ? (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <label className="grid gap-1 text-sm">
            Min reviews
            <input className="rounded-md border border-line px-3 py-2" value={minReviews} onChange={(event) => setMinReviews(event.target.value)} />
          </label>
          <label className="grid gap-1 text-sm">
            Minimum score
            <input className="rounded-md border border-line px-3 py-2" value={minScore} onChange={(event) => setMinScore(event.target.value)} placeholder="Any score" />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={requireComment} onChange={(event) => setRequireComment(event.target.checked)} />
            Require a comment
          </label>
          <Button type="submit" size="sm" disabled={save.isPending}>
            Save rule
          </Button>
        </form>
      ) : null}
      {canManage ? (
        <Button type="button" variant="outline" size="sm" disabled={!target.met || approve.isPending} onClick={() => approve.mutate()}>
          Approve {target.title}
        </Button>
      ) : null}
      {save.error ? <p className="text-sm text-danger">{save.error.message}</p> : null}
      {approve.error ? <p className="text-sm text-danger">{approve.error.message}</p> : null}
    </section>
  );
}
