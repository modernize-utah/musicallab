-- Musical Lab is the one platform tenant. Other tenants stay producers.
-- Adding kind does not relax forced row-level security.

ALTER TABLE "tenants" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'producer';

CREATE UNIQUE INDEX "tenants_one_platform" ON "tenants" ("kind") WHERE "kind" = 'platform';

INSERT INTO "tenants" (
  "id",
  "slug",
  "name",
  "description",
  "kind",
  "created_at",
  "updated_at"
)
SELECT
  'tenant_musical_lab',
  'musical-lab',
  'Musical Lab',
  'A nonprofit subsidiary of Modernize Utah.',
  'platform',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "tenants" WHERE "kind" = 'platform');

ALTER TABLE "tenants" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tenants" FORCE ROW LEVEL SECURITY;
ALTER TABLE "memberships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "memberships" FORCE ROW LEVEL SECURITY;

CREATE POLICY "tenants_platform_public" ON "tenants"
  FOR SELECT
  USING (
    "kind" = 'platform'
    AND current_setting('app.public_platform', true) = '1'
  );
