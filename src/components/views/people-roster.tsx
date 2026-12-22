"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError, FormField } from "@/components/common/form-field";
import { NativeSelect } from "@/components/common/native-select";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { UnsavedDraftNotice } from "@/components/common/unsaved-draft";
import { humanize } from "@/components/common/status-badge";
import { PersonEmailInput } from "@/components/productions/person-email-input";
import { personLabel, useProductionPeople } from "@/hooks/use-production-people";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

const positions = ["staff", "cast", "volunteer", "parent", "crew"] as const;
type Position = (typeof positions)[number];
const kinds = ["guardian", "parent", "sibling"] as const;
type Kind = (typeof kinds)[number];

function PositionOptions() {
  return positions.map((item) => (
    <option key={item} value={item}>
      {humanize(item)}
    </option>
  ));
}

function resolvedLabel(people: Array<{ userId: string; name: string; email: string }>, email: string) {
  const wanted = email.trim().toLowerCase();
  if (!wanted) return null;
  const match = people.find((person) => person.email.toLowerCase() === wanted);
  return match ? personLabel(match) : null;
}

export function PeopleRoster({ licenseId }: { licenseId: string }) {
  const client = useQueryClient();
  const { roster, people, nameOf, resolve } = useProductionPeople(licenseId);
  const refresh = () => client.invalidateQueries({ queryKey: queryKeys.productions.people(licenseId) });

  const [panel, setPanel] = useState<"invite" | "assign" | "link" | null>(null);
  const [email, setEmail] = useState("");
  const [invitePosition, setInvitePosition] = useState<Position>("crew");
  const [acceptPath, setAcceptPath] = useState<string | null>(null);
  const [personEmail, setPersonEmail] = useState("");
  const [position, setPosition] = useState<Position>("cast");
  const [kind, setKind] = useState<Kind>("guardian");
  const [adultEmail, setAdultEmail] = useState("");
  const [youthEmail, setYouthEmail] = useState("");
  // Emails stay in the assign and link forms after a save, so only a change from the last save is a draft.
  const [saved, setSaved] = useState({ personEmail: "", adultEmail: "", youthEmail: "" });

  const invite = useMutation({
    mutationFn: () =>
      apiFetch<{ invite: { acceptPath?: string } }>(`/api/bff/productions/${licenseId}/invites`, {
        body: { email, positions: [invitePosition] },
      }),
    onSuccess: async (body) => {
      setAcceptPath(body.invite.acceptPath ?? null);
      setEmail("");
      await refresh();
      toast.success(body.invite.acceptPath ? "Invite created" : "Invite sent");
    },
  });
  const assign = useMutation({
    mutationFn: async () =>
      apiFetch(`/api/bff/productions/${licenseId}/assignments`, {
        body: { userId: await resolve(personEmail), position },
      }),
    onSuccess: async () => {
      setSaved((current) => ({ ...current, personEmail }));
      await refresh();
      toast.success("Assignment saved");
    },
  });
  const link = useMutation({
    mutationFn: async () =>
      apiFetch(`/api/bff/productions/${licenseId}/relationships`, {
        body: { kind, fromUserId: await resolve(adultEmail), toUserId: await resolve(youthEmail) },
      }),
    onSuccess: async () => {
      setSaved((current) => ({ ...current, adultEmail, youthEmail }));
      await refresh();
      toast.success("Relationship saved");
    },
  });

  if (roster.isPending) return <LoadingState label="Loading people…" />;
  if (!roster.data) return <ErrorState error={roster.error} retry={() => void roster.refetch()} />;
  const data = roster.data;
  const assignError = assign.error instanceof Error ? assign.error.message : null;
  const assignPreview = resolvedLabel(people, personEmail);
  const adultPreview = resolvedLabel(people, adultEmail);
  const youthPreview = resolvedLabel(people, youthEmail);

  const draftDirty = data.canManage && Boolean(
    email.trim() || personEmail !== saved.personEmail || adultEmail !== saved.adultEmail || youthEmail !== saved.youthEmail,
  );

  return (
    <PageContainer>
      <UnsavedDraftNotice dirty={draftDirty} />
      <PageHeader
        title="People"
        description="Assignments and open invites belong to this production. Relationships are stored for the whole producer company."
      />

      <PageSection title="Assignments">
        {data.assignments.length ? (
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
            {data.assignments.map((assignment) => (
              <li key={`${assignment.userId}-${assignment.position}`} className="flex flex-col gap-2 px-4 py-2 text-sm sm:flex-row sm:items-center sm:justify-between">
                <span className="min-w-0 break-words">
                  {nameOf(assignment.userId)} · {humanize(assignment.position)}
                </span>
                <Link
                  className="min-w-0 break-words text-sm underline underline-offset-4"
                  href={`/app/productions/${licenseId}/chat?with=${assignment.userId}`}
                >
                  Message {nameOf(assignment.userId)}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No one is assigned yet" />
        )}
      </PageSection>

      {data.invites.length ? (
        <PageSection title="Invites">
          <ul className="flex flex-col gap-1 text-sm">
            {data.invites.map((row) => (
              <li key={`${row.email}-${row.positions.join("-")}`}>
                {row.email} · {row.positions.map(humanize).join(", ")} · {row.acceptedAt ? "accepted" : "invited"}
              </li>
            ))}
          </ul>
        </PageSection>
      ) : null}

      {data.relationships.length ? (
        <PageSection title="Relationships" description="These links apply across this producer company, not only this production.">
          <ul className="flex flex-col gap-1 text-sm">
            {data.relationships.map((relationship) => (
              <li key={`${relationship.kind}-${relationship.fromUserId}-${relationship.toUserId}`}>
                {humanize(relationship.kind)}: {nameOf(relationship.fromUserId)} → {nameOf(relationship.toUserId)}
              </li>
            ))}
          </ul>
        </PageSection>
      ) : null}

      {data.canManage ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => setPanel("invite")}>
              Add an invite
            </Button>
            <Button type="button" variant="outline" onClick={() => setPanel("assign")}>
              Assign someone
            </Button>
            <Button type="button" variant="outline" onClick={() => setPanel("link")}>
              Link a relationship
            </Button>
          </div>

          {panel === "invite" ? (
            <PageSection title="Invite" description="We email a link. Without email set up, the link shows here.">
              <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  invite.mutate();
                }}
              >
                <FormField label="Email">
                  {(field) => <Input {...field} type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />}
                </FormField>
                <FormField label="Position">
                  {(field) => (
                    <NativeSelect {...field} value={invitePosition} onChange={(event) => setInvitePosition(event.target.value as Position)}>
                      <PositionOptions />
                    </NativeSelect>
                  )}
                </FormField>
                {email.trim() ? (
                  <p className="text-sm">This invite goes to {email.trim()} as {humanize(invitePosition)}.</p>
                ) : null}
                <FormError error={invite.error} />
                <Button type="submit" className="w-fit" disabled={invite.isPending}>
                  Invite
                </Button>
                {acceptPath ? (
                  <Link className="text-sm underline underline-offset-4" href={acceptPath}>
                    Join with this invite
                  </Link>
                ) : null}
              </form>
            </PageSection>
          ) : null}

          {panel === "assign" ? (
            <PageSection title="Assign" description="Add someone with an account to a position.">
              <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  assign.mutate();
                }}
              >
                <FormField label="Person" description="Their email address.">
                  {(field) => (
                    <PersonEmailInput {...field} people={people} required value={personEmail} onChange={(event) => setPersonEmail(event.target.value)} />
                  )}
                </FormField>
                <FormField label="Assignment" error={assignError}>
                  {(field) => (
                    <NativeSelect {...field} value={position} onChange={(event) => setPosition(event.target.value as Position)}>
                      <PositionOptions />
                    </NativeSelect>
                  )}
                </FormField>
                {assignPreview ? <p className="text-sm">Assigning {assignPreview}.</p> : personEmail.trim() ? <p className="text-sm">No one in this company matches that email yet. Assign will look the account up.</p> : null}
                {assignError ? null : <FormError error={assign.error} />}
                <Button type="submit" className="w-fit" disabled={assign.isPending}>
                  Assign
                </Button>
              </form>
            </PageSection>
          ) : null}

          {panel === "link" ? (
            <PageSection title="Relationship" description="Link a youth to the adult responsible for them. The link is stored for the whole company.">
              <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  link.mutate();
                }}
              >
                <FormField label="Kind">
                  {(field) => (
                    <NativeSelect {...field} value={kind} onChange={(event) => setKind(event.target.value as Kind)}>
                      {kinds.map((item) => (
                        <option key={item} value={item}>
                          {humanize(item)}
                        </option>
                      ))}
                    </NativeSelect>
                  )}
                </FormField>
                <FormField label="Adult" description="Their email address.">
                  {(field) => (
                    <PersonEmailInput {...field} people={people} required value={adultEmail} onChange={(event) => setAdultEmail(event.target.value)} />
                  )}
                </FormField>
                <FormField label="Youth" description="Their email address.">
                  {(field) => (
                    <PersonEmailInput {...field} people={people} required value={youthEmail} onChange={(event) => setYouthEmail(event.target.value)} />
                  )}
                </FormField>
                {adultPreview || youthPreview ? (
                  <p className="text-sm">
                    Linking {adultPreview ?? "the adult account"} to {youthPreview ?? "the youth account"}.
                  </p>
                ) : null}
                <FormError error={link.error} />
                <Button type="submit" className="w-fit" disabled={link.isPending}>
                  Link relationship
                </Button>
              </form>
            </PageSection>
          ) : null}
        </div>
      ) : null}
    </PageContainer>
  );
}
