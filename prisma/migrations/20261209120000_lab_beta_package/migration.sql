-- CreateTable
CREATE TABLE "lab_beta_packages" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "owner_accepted" BOOLEAN NOT NULL DEFAULT false,
    "pm_accepted" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lab_beta_packages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "lab_beta_packages_project_id_key" ON "lab_beta_packages"("project_id");

-- CreateIndex
CREATE INDEX "lab_beta_packages_tenant_id_idx" ON "lab_beta_packages"("tenant_id");

-- AddForeignKey
ALTER TABLE "lab_beta_packages" ADD CONSTRAINT "lab_beta_packages_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_beta_packages" ADD CONSTRAINT "lab_beta_packages_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "lab_beta_packages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_beta_packages" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_beta_packages_tenant" ON "lab_beta_packages"
  USING (tenant_id = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
CREATE UNIQUE INDEX "lab_assets_beta_book_slot" ON "lab_assets" ("project_id") WHERE "slot" = 'beta_book';
CREATE UNIQUE INDEX "lab_assets_beta_song_slot" ON "lab_assets" ("song_id", "slot") WHERE "slot" IN ('arrangement', 'rehearsal_score', 'example_track', 'beta_backing_track');
