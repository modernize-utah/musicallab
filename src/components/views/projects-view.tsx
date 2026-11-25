"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { readJson } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Project = { id: string; title: string; summary: string; status: string; visibility: string; slug: string };

export function ProjectsView() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const projects = useQuery({
    queryKey: ["projects"],
    queryFn: async () => readJson<{ projects: Project[] }>(await fetch("/api/bff/projects")),
  });
  const create = useMutation({
    mutationFn: async () =>
      readJson<{ project: Project }>(await fetch("/api/bff/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title }),
      })),
    onSuccess: async () => {
      setTitle("");
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
        <p className="text-sm text-muted-foreground">Draft a musical, then publish it as listed or link-only.</p>
      </div>
      {projects.isError ? <p role="alert">Select a community before creating a project.</p> : null}
      <div className="grid gap-3">
        {projects.data?.projects.map((project) => (
          <Card key={project.id}>
            <CardHeader>
              <CardTitle>
                <Link href={`/app/projects/${project.id}`}>{project.title}</Link>
              </CardTitle>
              <CardDescription>
                {project.status} · {project.visibility}
              </CardDescription>
            </CardHeader>
          </Card>
        ))}
        {projects.data && projects.data.projects.length === 0 ? (
          <p className="text-sm text-muted-foreground">No projects yet.</p>
        ) : null}
      </div>
      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <Label htmlFor="project-title">New project</Label>
        <Input id="project-title" value={title} onChange={(event) => setTitle(event.target.value)} required />
        <Button type="submit">Create draft</Button>
        {create.isError ? <p role="alert">{create.error.message}</p> : null}
      </form>
    </div>
  );
}
