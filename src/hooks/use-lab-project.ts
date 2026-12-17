"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { LabRole } from "@/lib/lab-project";
import type { Fulfillment, NeedCategory } from "@/lib/plan";
import { queryKeys } from "@/lib/query-keys";

export type LabProject = {
  id: string;
  title: string;
  workflowPhase: string;
  catalogStatus: string;
  canInvite: boolean;
  canWrite: boolean;
  roles: Array<{ userId: string; name: string; email: string; role: LabRole }>;
};

export type PlanNeed = {
  id: string;
  title: string;
  category: NeedCategory;
  fulfillment: Fulfillment;
  quantity: number;
  rateCents: number;
  countsAsCash: boolean;
};

export type LabPlan = {
  canEdit: boolean;
  summary: string;
  cashGoalCents: number;
  estimateCents: number;
  needs: PlanNeed[];
  milestones: Array<{ id: string; title: string; kind: string; status: string }>;
};

export function useLabProject(projectId: string) {
  return useQuery({
    queryKey: queryKeys.labProjects.detail(projectId),
    queryFn: async () => (await apiFetch<{ project: LabProject }>(`/api/bff/lab-projects/${projectId}`)).project,
    retry: false,
  });
}

export function useLabPlan(projectId: string) {
  return useQuery({
    queryKey: queryKeys.labProjects.plan(projectId),
    queryFn: async () => (await apiFetch<{ plan: LabPlan }>(`/api/bff/lab-projects/${projectId}/plan`)).plan,
  });
}
