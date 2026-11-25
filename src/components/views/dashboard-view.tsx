"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useState } from "react";
import { readJson } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Community = { id: string; name: string; slug: string; description: string; roles: string[] };

export function DashboardView() {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const communities = useQuery({
    queryKey: ["communities"],
    queryFn: async () => readJson<{ communities: Community[] }>(await fetch("/api/bff/communities")),
  });
  const create = useMutation({
    mutationFn: async () =>
      readJson(await fetch("/api/bff/communities", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name }),
      })),
    onSuccess: async () => {
      setName("");
      await queryClient.invalidateQueries({ queryKey: ["communities"] });
    },
  });
  const activate = useMutation({
    mutationFn: async (tenantId: string) =>
      readJson(await fetch("/api/bff/communities/active", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tenantId }),
      })),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        <p className="text-sm text-muted-foreground">
          Create a community, or open one you already belong to, before you publish a project.
        </p>
      </div>
      {communities.isError ? <p role="alert">{communities.error.message}</p> : null}
      {communities.data?.communities.length ? (
        <div className="grid gap-3">
          {communities.data.communities.map((community) => (
            <Card key={community.id}>
              <CardHeader>
                <CardTitle>{community.name}</CardTitle>
                <CardDescription>{community.roles.join(", ") || "Member"}</CardDescription>
              </CardHeader>
              <CardContent className="flex gap-2">
                <Button type="button" onClick={() => activate.mutate(community.id)}>
                  Use this community
                </Button>
                <Button variant="outline" asChild>
                  <Link href="/app/projects">Projects</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">You do not belong to a community yet.</p>
      )}
      <form onSubmit={onSubmit} className="flex flex-col gap-3 rounded-lg border border-border p-4">
        <Label htmlFor="community-name">New community</Label>
        <Input id="community-name" value={name} onChange={(event) => setName(event.target.value)} required />
        <Button type="submit" disabled={create.isPending}>
          Create community
        </Button>
        {create.isError ? <p role="alert">{create.error.message}</p> : null}
      </form>
    </div>
  );
}
