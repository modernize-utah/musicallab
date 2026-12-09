-- CreateEnum
CREATE TYPE "LabContentKind" AS ENUM ('dialog', 'song');

-- CreateTable
CREATE TABLE "lab_acts" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lab_acts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_scenes" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "act_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lab_scenes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_contents" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "scene_id" TEXT NOT NULL,
    "kind" "LabContentKind" NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "position" INTEGER NOT NULL,
    "song_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lab_contents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_scene_locations" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "scene_id" TEXT NOT NULL,
    "location_id" TEXT NOT NULL,

    CONSTRAINT "lab_scene_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_scene_characters" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "scene_id" TEXT NOT NULL,
    "character_id" TEXT NOT NULL,

    CONSTRAINT "lab_scene_characters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_scene_ensembles" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "scene_id" TEXT NOT NULL,
    "ensemble_id" TEXT NOT NULL,

    CONSTRAINT "lab_scene_ensembles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lab_acts_tenant_id_idx" ON "lab_acts"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_acts_project_id_position_idx" ON "lab_acts"("project_id", "position");

-- CreateIndex
CREATE INDEX "lab_scenes_tenant_id_idx" ON "lab_scenes"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_scenes_project_id_idx" ON "lab_scenes"("project_id");

-- CreateIndex
CREATE INDEX "lab_scenes_act_id_position_idx" ON "lab_scenes"("act_id", "position");

-- CreateIndex
CREATE INDEX "lab_contents_tenant_id_idx" ON "lab_contents"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_contents_project_id_idx" ON "lab_contents"("project_id");

-- CreateIndex
CREATE INDEX "lab_contents_scene_id_position_idx" ON "lab_contents"("scene_id", "position");

-- CreateIndex
CREATE INDEX "lab_scene_locations_tenant_id_idx" ON "lab_scene_locations"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "lab_scene_locations_scene_id_location_id_key" ON "lab_scene_locations"("scene_id", "location_id");

-- CreateIndex
CREATE INDEX "lab_scene_characters_tenant_id_idx" ON "lab_scene_characters"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "lab_scene_characters_scene_id_character_id_key" ON "lab_scene_characters"("scene_id", "character_id");

-- CreateIndex
CREATE INDEX "lab_scene_ensembles_tenant_id_idx" ON "lab_scene_ensembles"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "lab_scene_ensembles_scene_id_ensemble_id_key" ON "lab_scene_ensembles"("scene_id", "ensemble_id");

-- AddForeignKey
ALTER TABLE "lab_acts" ADD CONSTRAINT "lab_acts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_acts" ADD CONSTRAINT "lab_acts_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_scenes" ADD CONSTRAINT "lab_scenes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_scenes" ADD CONSTRAINT "lab_scenes_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_scenes" ADD CONSTRAINT "lab_scenes_act_id_fkey" FOREIGN KEY ("act_id") REFERENCES "lab_acts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_contents" ADD CONSTRAINT "lab_contents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_contents" ADD CONSTRAINT "lab_contents_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_contents" ADD CONSTRAINT "lab_contents_scene_id_fkey" FOREIGN KEY ("scene_id") REFERENCES "lab_scenes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_scene_locations" ADD CONSTRAINT "lab_scene_locations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_scene_locations" ADD CONSTRAINT "lab_scene_locations_scene_id_fkey" FOREIGN KEY ("scene_id") REFERENCES "lab_scenes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_scene_locations" ADD CONSTRAINT "lab_scene_locations_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "lab_locations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_scene_characters" ADD CONSTRAINT "lab_scene_characters_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_scene_characters" ADD CONSTRAINT "lab_scene_characters_scene_id_fkey" FOREIGN KEY ("scene_id") REFERENCES "lab_scenes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_scene_characters" ADD CONSTRAINT "lab_scene_characters_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "lab_characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_scene_ensembles" ADD CONSTRAINT "lab_scene_ensembles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_scene_ensembles" ADD CONSTRAINT "lab_scene_ensembles_scene_id_fkey" FOREIGN KEY ("scene_id") REFERENCES "lab_scenes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_scene_ensembles" ADD CONSTRAINT "lab_scene_ensembles_ensemble_id_fkey" FOREIGN KEY ("ensemble_id") REFERENCES "lab_ensembles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "lab_acts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_acts" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_acts_isolation" ON "lab_acts"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "lab_scenes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_scenes" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_scenes_isolation" ON "lab_scenes"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "lab_contents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_contents" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_contents_isolation" ON "lab_contents"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "lab_scene_locations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_scene_locations" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_scene_locations_isolation" ON "lab_scene_locations"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "lab_scene_characters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_scene_characters" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_scene_characters_isolation" ON "lab_scene_characters"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "lab_scene_ensembles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_scene_ensembles" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_scene_ensembles_isolation" ON "lab_scene_ensembles"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
