-- CreateEnum
CREATE TYPE "LabNoteTarget" AS ENUM ('act', 'scene', 'content', 'character', 'ensemble', 'song');

-- CreateEnum
CREATE TYPE "LabAssetAuthorship" AS ENUM ('human');

-- CreateTable
CREATE TABLE "lab_notes" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "target_type" "LabNoteTarget" NOT NULL,
    "target_id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "author_user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lab_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_assets" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "pathname" TEXT NOT NULL,
    "content_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "authorship" "LabAssetAuthorship" NOT NULL,
    "uploaded_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_assets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lab_notes_tenant_id_idx" ON "lab_notes"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_notes_project_id_target_type_target_id_idx" ON "lab_notes"("project_id", "target_type", "target_id");

-- CreateIndex
CREATE INDEX "lab_assets_tenant_id_idx" ON "lab_assets"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_assets_project_id_idx" ON "lab_assets"("project_id");

-- AddForeignKey
ALTER TABLE "lab_notes" ADD CONSTRAINT "lab_notes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_notes" ADD CONSTRAINT "lab_notes_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_notes" ADD CONSTRAINT "lab_notes_author_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_assets" ADD CONSTRAINT "lab_assets_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_assets" ADD CONSTRAINT "lab_assets_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_assets" ADD CONSTRAINT "lab_assets_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "lab_notes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_notes" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_notes_isolation" ON "lab_notes"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "lab_assets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_assets" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_assets_isolation" ON "lab_assets"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
