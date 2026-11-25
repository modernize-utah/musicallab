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

  it("publishes listed projects and unlisted projects by token", () => {
    expect(sql).toContain('CREATE POLICY "projects_public_listed"');
    expect(sql).toContain("app.public_token");
    expect(sql).toContain("app.user_id");
  });
});
