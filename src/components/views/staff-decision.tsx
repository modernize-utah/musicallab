"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { PitchStanding, StaffDecisionName } from "@/lib/pitch-standing";
import { PitchStandingView } from "@/components/views/pitch-standing";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { NativeSelect } from "@/components/common/native-select";
import { ConfirmButton } from "@/components/common/confirm-button";
import { Checkbox } from "@/components/common/checkbox";
import { FormError, FormField } from "@/components/common/form-field";
import { QueryState } from "@/components/common/states";

type Decision = { score: number; decision: StaffDecisionName; tosCompliant: boolean; comment: string };

type StaffPitch = {
  id: string;
  title: string;
  summary: PitchStanding;
  decision: Decision | null;
  eligible: boolean;
};

type StaffPitchPayload = { pitch: StaffPitch; labProjectId: string | null };

export function StaffDecisionForm({ pitchId }: { pitchId: string }) {
  const pitch = useQuery({
    queryKey: queryKeys.pitches.staffDetail(pitchId),
    queryFn: () => apiFetch<StaffPitchPayload>(`/api/bff/staff/pitches/${pitchId}`),
  });

  return (
    <PageContainer>
      <PageHeader title={pitch.data?.pitch.title ?? "Pitch decision"} back={{ href: "/app/staff/pitches", label: "Pitch queue" }} />
      <QueryState query={pitch}>
        {({ pitch: current, labProjectId }) => (
          <>
            <PitchStandingView standing={current.summary} />
            <DecisionForm pitchId={pitchId} saved={current.decision} />
            {labProjectId ? (
              <Button variant="outline" className="w-fit" asChild>
                <Link href={`/app/lab-projects/${labProjectId}`}>Open lab project</Link>
              </Button>
            ) : current.eligible ? (
              <SponsorPanel pitchId={pitchId} />
            ) : null}
          </>
        )}
      </QueryState>
    </PageContainer>
  );
}

function DecisionForm({ pitchId, saved }: { pitchId: string; saved: Decision | null }) {
  const queryClient = useQueryClient();
  const [score, setScore] = useState(String(saved?.score ?? 5));
  const [decision, setDecision] = useState<StaffDecisionName>(saved?.decision ?? "greenlit");
  const [tosCompliant, setTosCompliant] = useState(saved?.tosCompliant ?? false);
  const [comment, setComment] = useState(saved?.comment ?? "");

  const save = useMutation({
    mutationFn: () =>
      apiFetch<{ pitch: StaffPitch }>(`/api/bff/staff/pitches/${pitchId}/decision`, {
        method: "PUT",
        body: { score: Number(score), decision, tosCompliant, comment },
      }),
    onSuccess: (result) => {
      queryClient.setQueryData<StaffPitchPayload>(queryKeys.pitches.staffDetail(pitchId), (previous) =>
        previous ? { ...previous, pitch: result.pitch } : previous,
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.pitches.staffQueue });
    },
  });

  return (
    <PageSection title="Decision">
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Staff score" description="From 1 to 5.">
            {(field) => (
              <Input {...field} type="number" min={1} max={5} step={1} required value={score} onChange={(event) => setScore(event.target.value)} />
            )}
          </FormField>
          <FormField label="Decision">
            {(field) => (
              <NativeSelect {...field} value={decision} onChange={(event) => setDecision(event.target.value as StaffDecisionName)}>
                <option value="greenlit">Greenlit</option>
                <option value="rejected">Rejected</option>
              </NativeSelect>
            )}
          </FormField>
        </div>
        <Checkbox label="Terms of service" checked={tosCompliant} onChange={(event) => setTosCompliant(event.target.checked)} />
        <FormField label="Comment">
          {(field) => <Textarea {...field} value={comment} onChange={(event) => setComment(event.target.value)} />}
        </FormField>
        <FormError error={save.error} />
        <Button type="submit" className="w-fit" disabled={save.isPending}>
          Save decision
        </Button>
      </form>
    </PageSection>
  );
}

function SponsorPanel({ pitchId }: { pitchId: string }) {
  const router = useRouter();
  const people = useQuery({
    queryKey: queryKeys.staffPeople,
    queryFn: () => apiFetch<{ people: Array<{ userId: string; email: string }> }>("/api/bff/staff/people"),
  });
  const [chosen, setChosen] = useState("");
  const managerId = chosen || people.data?.people[0]?.userId || "";
  const sponsor = useMutation({
    mutationFn: () =>
      apiFetch<{ project: { id: string } }>(`/api/bff/staff/pitches/${pitchId}/sponsor`, { body: { projectManagerUserId: managerId } }),
    onSuccess: (result) => router.push(`/app/lab-projects/${result.project.id}`),
  });

  return (
    <PageSection title="Sponsorship" description="Sponsoring creates a lab project and names its project manager.">
      <FormField label="Project manager">
        {(field) => (
          <NativeSelect {...field} value={managerId} onChange={(event) => setChosen(event.target.value)}>
            {(people.data?.people ?? []).map((person) => (
              <option key={person.userId} value={person.userId}>
                {person.email}
              </option>
            ))}
          </NativeSelect>
        )}
      </FormField>
      <FormError error={people.error ?? sponsor.error} />
      <ConfirmButton
        className="w-fit"
        title="Sponsor this pitch?"
        description="Sponsoring creates a lab project for the pitch and makes the selected person its project manager."
        confirmLabel="Sponsor"
        disabled={sponsor.isPending || !managerId}
        onConfirm={() => sponsor.mutate()}
      >
        Sponsor
      </ConfirmButton>
    </PageSection>
  );
}
