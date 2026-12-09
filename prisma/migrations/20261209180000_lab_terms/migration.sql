-- CreateTable
CREATE TABLE "lab_terms" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "license_price_cents" INTEGER NOT NULL,
    "restrictions" TEXT NOT NULL DEFAULT '',
    "min_productions" INTEGER,
    "max_productions" INTEGER,
    "owner_confirmed" BOOLEAN NOT NULL DEFAULT false,
    "pm_confirmed" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lab_terms_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "lab_terms_version_id_key" ON "lab_terms"("version_id");

-- CreateIndex
CREATE INDEX "lab_terms_tenant_id_idx" ON "lab_terms"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_terms_project_id_idx" ON "lab_terms"("project_id");

-- AddForeignKey
ALTER TABLE "lab_terms" ADD CONSTRAINT "lab_terms_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_terms" ADD CONSTRAINT "lab_terms_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_terms" ADD CONSTRAINT "lab_terms_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "lab_project_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "lab_terms" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_terms" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_terms_isolation" ON "lab_terms"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

CREATE POLICY "lab_terms_public_confirmed" ON "lab_terms"
  FOR SELECT
  USING (
    current_setting('app.public_catalog', true) = '1'
    AND "owner_confirmed" = true
    AND "pm_confirmed" = true
    AND EXISTS (
      SELECT 1 FROM "lab_projects" p
      WHERE p.id = "lab_terms"."project_id"
        AND p.public_available = true
        AND p.catalog_status IN ('beta', 'final')
    )
  );

CREATE POLICY "lab_projects_public_catalog" ON "lab_projects"
  FOR SELECT
  USING (
    current_setting('app.public_catalog', true) = '1'
    AND "public_available" = true
    AND "catalog_status" IN ('beta', 'final')
  );

CREATE POLICY "lab_project_versions_public_catalog" ON "lab_project_versions"
  FOR SELECT
  USING (
    current_setting('app.public_catalog', true) = '1'
    AND EXISTS (
      SELECT 1 FROM "lab_projects" p
      WHERE p.id = "lab_project_versions"."project_id"
        AND p.public_available = true
        AND p.catalog_status IN ('beta', 'final')
    )
  );

CREATE POLICY "pitches_public_catalog" ON "pitches"
  FOR SELECT
  USING (
    current_setting('app.public_catalog', true) = '1'
    AND EXISTS (
      SELECT 1 FROM "lab_projects" p
      WHERE p.pitch_id = "pitches"."id"
        AND p.public_available = true
        AND p.catalog_status IN ('beta', 'final')
    )
  );
