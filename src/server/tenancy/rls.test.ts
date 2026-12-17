import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { AUTH_TABLES, TENANT_TABLES, USER_TABLES } from "@/server/tenancy/tables";

const migrationsDir = path.join(process.cwd(), "prisma/migrations");
const sql = readdirSync(migrationsDir)
  .filter((entry) => !entry.endsWith(".toml"))
  .map((entry) => readFileSync(path.join(migrationsDir, entry, "migration.sql"), "utf8"))
  .join("\n");

describe("row level security migration", () => {
  it.each(TENANT_TABLES)("forces row level security on %s", (table) => {
    expect(sql).toContain(`ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY`);
    expect(sql).toContain(`ALTER TABLE "${table}" FORCE ROW LEVEL SECURITY`);
  });

  it("allows API key lookup only by hash", () => {
    expect(sql).toContain('CREATE POLICY "api_keys_lookup"');
    expect(sql).toContain("app.api_key_hash");
  });

  it("allows public brand lookup only by slug", () => {
    expect(sql).toContain("app.tenant_slug");
  });

  it.each(USER_TABLES)("forces row level security on user table %s", (table) => {
    expect(sql).toContain(`ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY`);
    expect(sql).toContain(`ALTER TABLE "${table}" FORCE ROW LEVEL SECURITY`);
  });

  it.each(AUTH_TABLES)("leaves the Auth.js table %s without row level security", (table) => {
    expect(sql).not.toContain(`ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY`);
  });

  it("publishes a pitch only when its status is published", () => {
    expect(sql).toContain('CREATE POLICY "pitches_public_published"');
    expect(sql).toContain('CREATE POLICY "pitch_materials_public"');
    expect(sql).toContain('CREATE POLICY "pitch_ratings_public"');
    expect(sql).not.toContain('CREATE POLICY "staff_decisions_public"');
    expect(sql).not.toContain('CREATE POLICY "staff_decision_events_public"');
    expect(sql).not.toContain('CREATE POLICY "lab_projects_public"');
    expect(sql).not.toContain('CREATE POLICY "lab_project_roles_public"');
    expect(sql).not.toContain('CREATE POLICY "lab_project_invites_public"');
    expect(sql).not.toContain('CREATE POLICY "lab_characters_public"');
    expect(sql).not.toContain('CREATE POLICY "lab_credits_public"');
    expect(sql).not.toContain('CREATE POLICY "lab_contents_public"');
    expect(sql).not.toContain('CREATE POLICY "lab_acts_public"');
    expect(sql).not.toContain('CREATE POLICY "lab_songs_public"');
    expect(sql).not.toContain('CREATE POLICY "lab_notes_public"');
    expect(sql).not.toContain('CREATE POLICY "lab_assets_public"');
    expect(sql).not.toContain('CREATE POLICY "lab_project_versions_public"');
    expect(sql).not.toContain('CREATE POLICY "lab_snap_acts_public"');
    expect(sql).not.toContain('CREATE POLICY "lab_needs_public"');
    expect(sql).not.toContain('CREATE POLICY "lab_plans_public"');
    expect(sql).not.toContain('CREATE POLICY "lab_milestones_public"');
    expect(sql).not.toContain('CREATE POLICY "lab_skill_profiles_public"');
    expect(sql).not.toContain('CREATE POLICY "lab_contributions_public"');
    expect(sql).not.toContain('CREATE POLICY "lab_demo_packages_public"');
    expect(sql).not.toContain('CREATE POLICY "lab_beta_packages_public"');
    expect(sql).toContain('CREATE POLICY "lab_terms_public_confirmed"');
    expect(sql).toContain('CREATE POLICY "lab_projects_public_catalog"');
    expect(sql).toContain('CREATE POLICY "pitches_public_catalog"');
    expect(sql).not.toContain('CREATE POLICY "lab_vetting_reviews_public"');
    expect(sql).toContain('CREATE POLICY "lab_campaigns_public_published"');
    expect(sql).toContain('CREATE POLICY "lab_packages_public_published"');
    expect(sql).toContain('CREATE POLICY "lab_package_perks_public_published"');
    expect(sql).toContain('CREATE POLICY "lab_contributions_paid_totals"');
  });

  it("publishes listed projects and unlisted projects by token", () => {
    expect(sql).toContain('CREATE POLICY "projects_public_listed"');
    expect(sql).toContain("app.public_token");
    expect(sql).toContain("app.user_id");
  });

  it("drops the legacy community tables and keeps them out of the tenant list", () => {
    const legacy = [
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
      "community_invites",
      "guardian_links",
    ];
    for (const table of legacy) {
      expect(TENANT_TABLES as readonly string[]).not.toContain(table);
      expect(USER_TABLES as readonly string[]).not.toContain(table);
      expect(sql).toContain(`DROP TABLE IF EXISTS "${table}"`);
    }
  });
});
