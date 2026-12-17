"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { catalogLabel, workflowLabel } from "@/lib/lab-project";
import { PageContainer, PageHeader } from "@/components/common/page";
import { queryKeys } from "@/lib/query-keys";

type ProjectRow = {
  id: string;
  title: string;
  workflowPhase: string;
  catalogStatus: string;
};

export function LabProjectList() {
  const projects = useQuery({
    queryKey: queryKeys.labProjects.list,
    queryFn: async () => apiFetch<{ projects: ProjectRow[] }>("/api/bff/lab-projects"),
  });

  return (
    <PageContainer>
      <div className="space-y-1">
        <PageHeader title="Lab projects" />
      </div>
      {projects.isPending ? <p className="text-sm text-muted-foreground">Loading lab projects…</p> : null}
      {projects.error ? <p role="alert">{projects.error.message}</p> : null}
      {projects.data?.projects.length === 0 ? <p className="text-sm">You have no lab projects.</p> : null}
      {projects.data && projects.data.projects.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {projects.data.projects.map((project) => (
            <li key={project.id} className="rounded-lg border border-border p-4">
              <Link className="font-medium underline underline-offset-4" href={`/app/lab-projects/${project.id}`}>
                {project.title}
              </Link>
              <p className="mt-2 text-sm">{workflowLabel(project.workflowPhase)}</p>
              <p className="text-sm">{catalogLabel(project.catalogStatus)}</p>
            </li>
          ))}
        </ul>
      ) : null}
    </PageContainer>
  );
}
