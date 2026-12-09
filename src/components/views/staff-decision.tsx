"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { readJson } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { PitchStanding, StaffDecisionName } from "@/lib/pitch-standing";
import { PitchStandingView } from "@/components/views/pitch-standing";

type StaffPitch = {
  id: string;
  title: string;
  summary: PitchStanding;
  decision: {
    score: number;
    decision: StaffDecisionName;
    tosCompliant: boolean;
    comment: string;
  } | null;
  eligible: boolean;
};

export function StaffDecisionForm({ pitchId }: { pitchId: string }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pitch = useQuery({
    queryKey: ["staff-pitch", pitchId],
    queryFn: async () => readJson<{ pitch: StaffPitch; labProjectId: string | null }>(await fetch(`/api/bff/staff/pitches/${pitchId}`)),
  });
  const people = useQuery({
    queryKey: ["staff-people"],
    enabled: Boolean(pitch.data?.pitch.eligible && !pitch.data.labProjectId),
    queryFn: async () => readJson<{ people: Array<{ userId: string; email: string }> }>(await fetch("/api/bff/staff/people")),
  });
  const [managerId, setManagerId] = useState("");
  const [score, setScore] = useState("5");
  const [decision, setDecision] = useState<StaffDecisionName>("greenlit");
  const [tosCompliant, setTosCompliant] = useState(false);
  const [comment, setComment] = useState("");

  useEffect(() => {
    const current = pitch.data?.pitch.decision;
    if (!current) return;
    setScore(String(current.score));
    setDecision(current.decision);
    setTosCompliant(current.tosCompliant);
    setComment(current.comment);
  }, [pitch.data]);

  useEffect(() => {
    const first = people.data?.people[0]?.userId;
    if (!managerId && first) {
      setManagerId(first);
    }
  }, [managerId, people.data]);

  const sponsor = useMutation({
    mutationFn: async () =>
      readJson<{ project: { id: string } }>(
        await fetch(`/api/bff/staff/pitches/${pitchId}/sponsor`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ projectManagerUserId: managerId }),
        }),
      ),
    onSuccess: (result) => {
      router.push(`/app/lab-projects/${result.project.id}`);
    },
  });

  const save = useMutation({
    mutationFn: async () =>
      readJson<{ pitch: StaffPitch }>(
        await fetch(`/api/bff/staff/pitches/${pitchId}/decision`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            score: Number(score),
            decision,
            tosCompliant,
            comment,
          }),
        }),
      ),
    onSuccess: (result) => {
      queryClient.setQueryData(["staff-pitch", pitchId], result);
      void queryClient.invalidateQueries({ queryKey: ["staff-pitches"] });
    },
  });

  const current = pitch.data?.pitch;
  const error = pitch.error ?? save.error ?? sponsor.error ?? people.error;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{current?.title ?? "Pitch decision"}</h1>
        <p className="text-sm">
          <Link className="underline underline-offset-4" href="/app/staff/pitches">
            Back to the queue
          </Link>
        </p>
      </div>
      {pitch.isPending ? <p className="text-sm text-muted-foreground">Loading pitch…</p> : null}
      {error ? <p role="alert">{error.message}</p> : null}
      {current ? (
        <>
          <PitchStandingView standing={current.summary} />
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              save.mutate();
            }}
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="staff-score">Staff score</Label>
              <Input id="staff-score" type="number" min={1} max={5} step={1} value={score} onChange={(event) => setScore(event.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="decision">Decision</Label>
              <select
                id="decision"
                className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
                value={decision}
                onChange={(event) => setDecision(event.target.value as StaffDecisionName)}
              >
                <option value="greenlit">Greenlit</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm" htmlFor="terms">
              <input
                id="terms"
                type="checkbox"
                checked={tosCompliant}
                onChange={(event) => setTosCompliant(event.target.checked)}
              />
              Terms of service
            </label>
            <div className="flex flex-col gap-2">
              <Label htmlFor="comment">Comment</Label>
              <Textarea id="comment" value={comment} onChange={(event) => setComment(event.target.value)} />
            </div>
            <Button type="submit" disabled={save.isPending}>
              Save decision
            </Button>
          </form>
          {pitch.data?.labProjectId ? (
            <p className="text-sm">
              <Link className="underline underline-offset-4" href={`/app/lab-projects/${pitch.data.labProjectId}`}>
                Open lab project
              </Link>
            </p>
          ) : null}
          {current.eligible && !pitch.data?.labProjectId ? (
            <form
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                sponsor.mutate();
              }}
            >
              <div className="flex flex-col gap-2">
                <Label htmlFor="project-manager">Project manager</Label>
                <select
                  id="project-manager"
                  className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
                  value={managerId}
                  onChange={(event) => setManagerId(event.target.value)}
                >
                  {(people.data?.people ?? []).map((person) => (
                    <option key={person.userId} value={person.userId}>
                      {person.email}
                    </option>
                  ))}
                </select>
              </div>
              <Button type="submit" disabled={sponsor.isPending || !managerId}>
                Sponsor
              </Button>
            </form>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
