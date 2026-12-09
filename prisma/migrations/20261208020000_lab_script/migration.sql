-- CreateEnum
CREATE TYPE "LabCreditKind" AS ENUM ('book', 'lyrics', 'music', 'arrangement', 'other');

-- CreateTable
CREATE TABLE "lab_credits" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "kind" "LabCreditKind" NOT NULL,
    "name" TEXT NOT NULL,
    "user_id" TEXT,
    "detail" TEXT NOT NULL DEFAULT '',
    "position" INTEGER NOT NULL,

    CONSTRAINT "lab_credits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_characters" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lab_characters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_ensembles" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lab_ensembles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_locations" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lab_locations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lab_credits_tenant_id_idx" ON "lab_credits"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_credits_project_id_position_idx" ON "lab_credits"("project_id", "position");

-- CreateIndex
CREATE INDEX "lab_characters_tenant_id_idx" ON "lab_characters"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_characters_project_id_idx" ON "lab_characters"("project_id");

-- CreateIndex
CREATE INDEX "lab_ensembles_tenant_id_idx" ON "lab_ensembles"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_ensembles_project_id_idx" ON "lab_ensembles"("project_id");

-- CreateIndex
CREATE INDEX "lab_locations_tenant_id_idx" ON "lab_locations"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_locations_project_id_idx" ON "lab_locations"("project_id");

-- AddForeignKey
ALTER TABLE "lab_credits" ADD CONSTRAINT "lab_credits_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_credits" ADD CONSTRAINT "lab_credits_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_credits" ADD CONSTRAINT "lab_credits_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_characters" ADD CONSTRAINT "lab_characters_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_characters" ADD CONSTRAINT "lab_characters_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_ensembles" ADD CONSTRAINT "lab_ensembles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_ensembles" ADD CONSTRAINT "lab_ensembles_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_locations" ADD CONSTRAINT "lab_locations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_locations" ADD CONSTRAINT "lab_locations_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX "lab_characters_project_lower_name_key" ON "lab_characters" ("project_id", lower("name"));
CREATE UNIQUE INDEX "lab_ensembles_project_lower_name_key" ON "lab_ensembles" ("project_id", lower("name"));
CREATE UNIQUE INDEX "lab_locations_project_lower_name_key" ON "lab_locations" ("project_id", lower("name"));

ALTER TABLE "lab_credits" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_credits" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_credits_isolation" ON "lab_credits"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "lab_characters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_characters" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_characters_isolation" ON "lab_characters"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "lab_ensembles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_ensembles" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_ensembles_isolation" ON "lab_ensembles"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "lab_locations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_locations" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_locations_isolation" ON "lab_locations"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
