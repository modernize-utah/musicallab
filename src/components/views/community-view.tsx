"use client";

import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { readJson } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Organization = { id: string; name: string; slug: string };

export function CommunityView() {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("member");
  const organizations = useQuery({
    queryKey: ["organizations"],
    queryFn: async () => readJson<{ organizations: Organization[] }>(await fetch("/api/bff/organizations")),
  });
  const create = useMutation({
    mutationFn: async () =>
      readJson(await fetch("/api/bff/organizations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name }),
      })),
    onSuccess: async () => {
      setName("");
      await queryClient.invalidateQueries({ queryKey: ["organizations"] });
    },
  });
  const invite = useMutation({
    mutationFn: async () =>
      readJson(await fetch("/api/bff/invites", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, role }),
      })),
    onSuccess: () => setEmail(""),
  });

  function onCreate(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }
  function onInvite(event: FormEvent) {
    event.preventDefault();
    invite.mutate();
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Community</h1>
        <p className="text-sm text-muted-foreground">
          Organizations live inside this community. Invite people as members or admins.
        </p>
      </div>
      {organizations.isError ? <p role="alert">Select a community from the overview before managing it.</p> : null}
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Organizations</h2>
        {organizations.data?.organizations.length ? (
          <ul className="flex flex-col gap-2 text-sm">
            {organizations.data.organizations.map((organization) => (
              <li key={organization.id} className="rounded-lg border border-border px-3 py-2">
                {organization.name}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No organizations yet. A project can belong to the community alone.</p>
        )}
        <form onSubmit={onCreate} className="flex flex-col gap-3">
          <Label htmlFor="org-name">Organization name</Label>
          <Input id="org-name" value={name} onChange={(event) => setName(event.target.value)} required />
          <Button type="submit">Add organization</Button>
          {create.isError ? <p role="alert">{create.error.message}</p> : null}
        </form>
      </section>
      <form onSubmit={onInvite} className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Invite</h2>
        <Label htmlFor="invite-email">Email</Label>
        <Input id="invite-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        <Label htmlFor="invite-role">Role</Label>
        <select id="invite-role" className="h-8 rounded-lg border border-border bg-background px-2 text-sm" value={role} onChange={(event) => setRole(event.target.value)}>
          <option value="member">Member</option>
          <option value="admin">Admin</option>
        </select>
        <Button type="submit">Send invite</Button>
        {invite.isError ? <p role="alert">{invite.error.message}</p> : null}
        {invite.isSuccess ? <p>Invite sent.</p> : null}
      </form>
    </div>
  );
}
