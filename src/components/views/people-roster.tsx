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
import { humanize } from "@/components/common/status-badge";
import { PersonEmailInput } from "@/components/productions/person-email-input";
import { useProductionPeople } from "@/hooks/use-production-people";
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

export function PeopleRoster({ licenseId }: { licenseId: string }) {
  const client = useQueryClient();
  const { roster, people, nameOf, resolve } = useProductionPeople(licenseId);
  const refresh = () => client.invalidateQueries({ queryKey: queryKeys.productions.people(licenseId) });

  const [email, setEmail] = useState("");
  const [invitePosition, setInvitePosition] = useState<Position>("crew");
  const [acceptPath, setAcceptPath] = useState<string | null>(null);
  const [personEmail, setPersonEmail] = useState("");
  const [position, setPosition] = useState<Position>("cast");
  const [kind, setKind] = useState<Kind>("guardian");
  const [adultEmail, setAdultEmail] = useState("");
  const [youthEmail, setYouthEmail] = useState("");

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
      await refresh();
      toast.success("Relationship saved");
    },
  });

  if (roster.isPending) return <LoadingState label="Loading people…" />;
  if (!roster.data) return <ErrorState error={roster.error} retry={() => void roster.refetch()} />;
  const data = roster.data;

  return (
    <PageContainer>
      <PageHeader title="People" description="Everyone working on this production, and the invites still open." />

      <PageSection title="Assignments">
        {data.assignments.length ? (
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
            {data.assignments.map((assignment) => (
              <li key={`${assignment.userId}-${assignment.position}`} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                <span>
                  {nameOf(assignment.userId)} · {humanize(assignment.position)}
                </span>
                <Link
                  className="text-sm underline underline-offset-4"
                  href={`/app/productions/${licenseId}/chat?with=${assignment.userId}`}
                >
                  Message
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
        <PageSection title="Relationships">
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
        <div className="grid gap-6 lg:grid-cols-2">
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
              <FormField label="Assignment">
                {(field) => (
                  <NativeSelect {...field} value={position} onChange={(event) => setPosition(event.target.value as Position)}>
                    <PositionOptions />
                  </NativeSelect>
                )}
              </FormField>
              <FormError error={assign.error} />
              <Button type="submit" className="w-fit" disabled={assign.isPending}>
                Assign
              </Button>
            </form>
          </PageSection>

          <PageSection title="Relationship" description="Link a youth to the adult responsible for them.">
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
              <FormError error={link.error} />
              <Button type="submit" className="w-fit" disabled={link.isPending}>
                Link relationship
              </Button>
            </form>
          </PageSection>
        </div>
      ) : null}
    </PageContainer>
  );
}
