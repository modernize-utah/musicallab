import pg from "pg";

/**
 * Proves row-level security against a real Postgres with the migrations applied. Runs only when
 * TEST_DATABASE_URL is set (`npm run test:db`). Every test runs in a transaction that is rolled
 * back, as a role without BYPASSRLS, so superuser credentials still exercise the policies.
 */
const url = process.env.TEST_DATABASE_URL;
const PROBE_ROLE = "musical_rls_probe";
const TENANT_A = "rls_tenant_alpha";
const TENANT_B = "rls_tenant_bravo";

const suite = url ? describe : describe.skip;

suite("row-level security (database)", () => {
  let pool: pg.Pool;

  beforeAll(async () => {
    pool = new pg.Pool({ connectionString: url, max: 2 });
    await pool.query(`DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${PROBE_ROLE}') THEN
        CREATE ROLE ${PROBE_ROLE} NOLOGIN NOBYPASSRLS;
      END IF;
    END $$;`);
    await pool.query(`GRANT USAGE ON SCHEMA public TO ${PROBE_ROLE}`);
    await pool.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON "tenants", "notes" TO ${PROBE_ROLE}`);
  });

  afterAll(async () => {
    await pool?.end();
  });

  /** Runs `body` as the probe role inside a transaction that is always rolled back. */
  async function inRollback(body: (client: pg.PoolClient) => Promise<void>) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(`SET LOCAL ROLE ${PROBE_ROLE}`);
      for (const tenantId of [TENANT_A, TENANT_B]) {
        await as(client, tenantId);
        await client.query(`INSERT INTO "tenants" (id, slug, name, updated_at) VALUES ($1, $2, $1, now())`, [tenantId, tenantId.replaceAll("_", "-")]);
        await client.query(`INSERT INTO "notes" (id, tenant_id, title, updated_at) VALUES ($1, $2, $3, now())`, [`${tenantId}_note`, tenantId, `Note for ${tenantId}`]);
      }
      await body(client);
    } finally {
      await client.query("ROLLBACK");
      client.release();
    }
  }

  async function as(client: pg.PoolClient, tenantId: string) {
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);
  }

  it("shows a tenant only its own notes", async () => {
    await inRollback(async (client) => {
      await as(client, TENANT_A);
      const { rows } = await client.query(`SELECT tenant_id FROM "notes" WHERE id LIKE 'rls_tenant_%'`);
      expect(rows).toEqual([{ tenant_id: TENANT_A }]);
    });
  });

  it("shows nothing when no tenant is set", async () => {
    await inRollback(async (client) => {
      await as(client, "");
      expect((await client.query(`SELECT 1 FROM "notes"`)).rowCount).toBe(0);
      expect((await client.query(`SELECT 1 FROM "tenants" WHERE id IN ($1, $2)`, [TENANT_A, TENANT_B])).rowCount).toBe(0);
    });
  });

  it("cannot update or delete another tenant's note", async () => {
    await inRollback(async (client) => {
      await as(client, TENANT_A);
      expect((await client.query(`UPDATE "notes" SET title = 'stolen' WHERE id = $1`, [`${TENANT_B}_note`])).rowCount).toBe(0);
      expect((await client.query(`DELETE FROM "notes" WHERE id = $1`, [`${TENANT_B}_note`])).rowCount).toBe(0);
    });
  });

  it("refuses to write a note into another tenant", async () => {
    await inRollback(async (client) => {
      await as(client, TENANT_A);
      await expect(
        client.query(`INSERT INTO "notes" (id, tenant_id, title, updated_at) VALUES ('rls_cross', $1, 'x', now())`, [TENANT_B]),
      ).rejects.toThrow(/row-level security/);
    });
  });
});
