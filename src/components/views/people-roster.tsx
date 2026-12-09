"use client";

import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { readJson } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Roster = {
  assignments: Array<{ userId: string; position: string }>;
  relationships: Array<{ kind: string; fromUserId: string; toUserId: string }>;
  invites: Array<{ email: string; positions: string[]; acceptedAt: string | null }>;
  canManage: boolean;
};

const positions = ["staff", "cast", "volunteer", "parent", "crew"] as const;

export function PeopleRoster({ licenseId }: { licenseId: string }) {
  const client = useQueryClient();
  const roster = useQuery({
    queryKey: ["production-people", licenseId],
    queryFn: async () => readJson<Roster>(await fetch(`/api/bff/productions/${licenseId}/people`)),
  });
  const [email, setEmail] = useState("");
  const [invitePosition, setInvitePosition] = useState<(typeof positions)[number]>("crew");
  const [acceptPath, setAcceptPath] = useState<string | null>(null);
  const [personId, setPersonId] = useState("");
  const [position, setPosition] = useState<(typeof positions)[number]>("cast");
  const [kind, setKind] = useState<"parent" | "guardian" | "sibling">("guardian");
  const [fromUserId, setFromUserId] = useState("");
  const [toUserId, setToUserId] = useState("");

  const invite = useMutation({
    mutationFn: async () => {
      const body = await readJson<{ invite: { acceptPath?: string } }>(
        await fetch(`/api/bff/productions/${licenseId}/invites`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, positions: [invitePosition] }),
        }),
      );
      return body.invite.acceptPath ?? null;
    },
    onSuccess: async (path) => {
      setAcceptPath(path);
      await client.invalidateQueries({ queryKey: ["production-people", licenseId] });
    },
  });
  const assign = useMutation({
    mutationFn: async () =>
      readJson(
        await fetch(`/api/bff/productions/${licenseId}/assignments`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ userId: personId, position }),
        }),
      ),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["production-people", licenseId] });
    },
  });
  const link = useMutation({
    mutationFn: async () =>
      readJson(
        await fetch(`/api/bff/productions/${licenseId}/relationships`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ kind, fromUserId, toUserId }),
        }),
      ),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["production-people", licenseId] });
    },
  });

  function submit(event: FormEvent, run: () => void) {
    event.preventDefault();
    run();
  }

  if (!roster.data) {
    return <p>{roster.isError ? roster.error.message : "Loading people…"}</p>;
  }

  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6">
      <h1 className="text-3xl font-semibold">People</h1>
      <ul>
        {roster.data.assignments.map((assignment) => (
          <li key={`${assignment.userId}-${assignment.position}`}>
            {assignment.userId} · {assignment.position}
          </li>
        ))}
      </ul>
      <ul>
        {roster.data.invites.map((inviteRow) => (
          <li key={`${inviteRow.email}-${inviteRow.positions.join("-")}`}>
            {inviteRow.email} · {inviteRow.positions.join(", ")}{inviteRow.acceptedAt ? " · accepted" : " · invited"}
          </li>
        ))}
      </ul>
      <ul>
        {roster.data.relationships.map((relationship) => (
          <li key={`${relationship.kind}-${relationship.fromUserId}-${relationship.toUserId}`}>
            {relationship.kind}: {relationship.fromUserId} → {relationship.toUserId}
          </li>
        ))}
      </ul>
      {roster.data.canManage ? (
        <>
          <form className="flex flex-col gap-3" onSubmit={(event) => submit(event, () => invite.mutate())}>
            <h2 className="text-xl font-semibold">Invite</h2>
            <Label htmlFor="invite-email">Email</Label>
            <Input id="invite-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
            <Label htmlFor="invite-position">Position</Label>
            <select id="invite-position" value={invitePosition} onChange={(event) => setInvitePosition(event.target.value as (typeof positions)[number])}>
              {positions.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
            <Button type="submit">Invite</Button>
            {invite.isError ? <p role="alert">{invite.error.message}</p> : null}
            {acceptPath ? <a href={acceptPath}>Join with this invite</a> : null}
          </form>
          <form className="flex flex-col gap-3" onSubmit={(event) => submit(event, () => assign.mutate())}>
            <h2 className="text-xl font-semibold">Assign</h2>
            <Label htmlFor="person-id">Person</Label>
            <Input id="person-id" value={personId} onChange={(event) => setPersonId(event.target.value)} />
            <Label htmlFor="assign-position">Assignment</Label>
            <select id="assign-position" value={position} onChange={(event) => setPosition(event.target.value as (typeof positions)[number])}>
              {positions.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
            <Button type="submit">Assign</Button>
            {assign.isError ? <p role="alert">{assign.error.message}</p> : null}
          </form>
          <form className="flex flex-col gap-3" onSubmit={(event) => submit(event, () => link.mutate())}>
            <h2 className="text-xl font-semibold">Relationship</h2>
            <Label htmlFor="relationship-kind">Kind</Label>
            <select id="relationship-kind" value={kind} onChange={(event) => setKind(event.target.value as "parent" | "guardian" | "sibling")}>
              <option value="guardian">guardian</option>
              <option value="parent">parent</option>
              <option value="sibling">sibling</option>
            </select>
            <Label htmlFor="from-user">Adult</Label>
            <Input id="from-user" value={fromUserId} onChange={(event) => setFromUserId(event.target.value)} />
            <Label htmlFor="to-user">Youth</Label>
            <Input id="to-user" value={toUserId} onChange={(event) => setToUserId(event.target.value)} />
            <Button type="submit">Link relationship</Button>
            {link.isError ? <p role="alert">{link.error.message}</p> : null}
          </form>
        </>
      ) : null}
    </main>
  );
}
