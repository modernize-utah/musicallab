export const LAB_ROLES = ["owner", "project_manager", "collaborator", "voter", "commenter", "service_provider"] as const;

export type LabRole = (typeof LAB_ROLES)[number];

export const INVITE_ROLES = ["collaborator", "voter", "commenter"] as const;

export type InviteRole = (typeof INVITE_ROLES)[number];

export const roleLabels: Record<LabRole, string> = {
  owner: "Owner",
  project_manager: "Project manager",
  collaborator: "Collaborator",
  voter: "Voter",
  commenter: "Commenter",
  service_provider: "Service provider",
};

export function workflowLabel(phase: string) {
  if (phase === "planning") return "Planning";
  if (phase === "demo_creation") return "Demo creation";
  if (phase === "demo_vetting") return "Demo vetting";
  if (phase === "beta_prep") return "Beta prep";
  if (phase === "beta_production") return "Beta production";
  if (phase === "polish") return "Polish";
  if (phase === "released") return "Released";
  return phase;
}

export function catalogLabel(status: string) {
  if (status === "in_development") return "In Development";
  if (status === "being_vetted") return "Being Vetted";
  if (status === "beta") return "Beta";
  if (status === "final") return "Final";
  return status;
}

/** Badge tone for a public catalog status. */
export function catalogTone(status: string): "neutral" | "success" | "warning" | "info" {
  if (status === "final") return "success";
  if (status === "beta") return "warning";
  if (status === "being_vetted") return "info";
  return "neutral";
}

export const CATALOG_FILTERS = [
  { id: "all", label: "All" },
  { id: "beta", label: "Beta" },
  { id: "final", label: "Final" },
  { id: "being_vetted", label: "Being Vetted" },
  { id: "in_development", label: "In Development" },
] as const;
