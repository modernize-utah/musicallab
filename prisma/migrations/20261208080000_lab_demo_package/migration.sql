-- AlterEnum
ALTER TYPE "LabAssetAuthorship" ADD VALUE 'ai_demo';

-- AlterTable
ALTER TABLE "lab_assets" ADD COLUMN     "slot" TEXT,
ADD COLUMN     "song_id" TEXT;

-- CreateTable
CREATE TABLE "lab_demo_packages" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "owner_accepted" BOOLEAN NOT NULL DEFAULT false,
    "pm_accepted" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lab_demo_packages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "lab_demo_packages_project_id_key" ON "lab_demo_packages"("project_id");

-- CreateIndex
CREATE INDEX "lab_demo_packages_tenant_id_idx" ON "lab_demo_packages"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_assets_song_id_idx" ON "lab_assets"("song_id");

-- AddForeignKey
ALTER TABLE "lab_demo_packages" ADD CONSTRAINT "lab_demo_packages_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_demo_packages" ADD CONSTRAINT "lab_demo_packages_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "lab_demo_packages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_demo_packages" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_demo_packages_tenant" ON "lab_demo_packages"
  USING (tenant_id = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
CREATE UNIQUE INDEX "lab_assets_book_slot" ON "lab_assets" ("project_id") WHERE "slot" = 'book';
CREATE UNIQUE INDEX "lab_assets_song_required_slot" ON "lab_assets" ("song_id", "slot") WHERE "slot" IN ('melody_sheet', 'demo_audio', 'backing_track');
