"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { catalogLabel, workflowLabel } from "@/lib/lab-project";
import { PageContainer, PageHeader } from "@/components/common/page";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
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
      {projects.isPending ? <LoadingState label="Loading lab projects…" /> : null}
      {projects.error ? <ErrorState error={projects.error} retry={() => void projects.refetch()} /> : null}
      {projects.data?.projects.length === 0 ? <EmptyState title="You have no lab projects." /> : null}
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
