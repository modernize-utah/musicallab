export const TENANT_TABLES = [
  "tenants",
  "memberships",
  "api_keys",
  "notes",
  "file_assets",
  "organizations",
  "role_assignments",
  "community_invites",
  "projects",
  "project_memberships",
  "project_links",
  "project_pages",
  "project_events",
  "project_needs",
  "need_events",
  "page_needs",
  "volunteer_proposals",
  "proposal_availability",
  "project_messages",
  "message_recipients",
] as const;

export const USER_TABLES = ["user_profiles", "guardian_links"] as const;

export const AUTH_TABLES = ["users", "accounts", "sessions", "verification_tokens"] as const;
