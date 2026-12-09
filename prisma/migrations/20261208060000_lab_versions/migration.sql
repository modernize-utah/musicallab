-- CreateTable
CREATE TABLE "lab_project_versions" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "created_by" TEXT NOT NULL,
    "scene_revision_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "song_revision_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_project_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_scene_revisions" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "scene_id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "content_json" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_scene_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_song_revisions" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "song_id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "singer_json" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_song_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_snap_acts" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "source_act_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "lab_snap_acts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_snap_scenes" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "source_scene_id" TEXT NOT NULL,
    "source_act_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "lab_snap_scenes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_snap_contents" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "source_content_id" TEXT NOT NULL,
    "source_scene_id" TEXT NOT NULL,
    "kind" "LabContentKind" NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "position" INTEGER NOT NULL,
    "source_song_id" TEXT,

    CONSTRAINT "lab_snap_contents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_snap_songs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "source_song_id" TEXT NOT NULL,
    "source_scene_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "lab_snap_songs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_snap_characters" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "source_character_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "lab_snap_characters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_snap_ensembles" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "source_ensemble_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "lab_snap_ensembles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_snap_locations" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "source_location_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "lab_snap_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_snap_credits" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "source_credit_id" TEXT NOT NULL,
    "kind" "LabCreditKind" NOT NULL,
    "name" TEXT NOT NULL,
    "user_id" TEXT,
    "detail" TEXT NOT NULL DEFAULT '',
    "position" INTEGER NOT NULL,

    CONSTRAINT "lab_snap_credits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_snap_notes" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "source_note_id" TEXT NOT NULL,
    "target_type" "LabNoteTarget" NOT NULL,
    "target_id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "author_user_id" TEXT NOT NULL,

    CONSTRAINT "lab_snap_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_snap_assets" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "source_asset_id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "pathname" TEXT NOT NULL,
    "content_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "authorship" "LabAssetAuthorship" NOT NULL,
    "uploaded_by" TEXT NOT NULL,

    CONSTRAINT "lab_snap_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_snap_scene_characters" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "source_scene_id" TEXT NOT NULL,
    "source_character_id" TEXT NOT NULL,

    CONSTRAINT "lab_snap_scene_characters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_snap_scene_ensembles" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "source_scene_id" TEXT NOT NULL,
    "source_ensemble_id" TEXT NOT NULL,

    CONSTRAINT "lab_snap_scene_ensembles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_snap_scene_locations" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "source_scene_id" TEXT NOT NULL,
    "source_location_id" TEXT NOT NULL,

    CONSTRAINT "lab_snap_scene_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_snap_song_characters" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "source_song_id" TEXT NOT NULL,
    "source_character_id" TEXT NOT NULL,

    CONSTRAINT "lab_snap_song_characters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_snap_song_ensembles" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "source_song_id" TEXT NOT NULL,
    "source_ensemble_id" TEXT NOT NULL,

    CONSTRAINT "lab_snap_song_ensembles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lab_project_versions_tenant_id_idx" ON "lab_project_versions"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "lab_project_versions_project_id_number_key" ON "lab_project_versions"("project_id", "number");

-- CreateIndex
CREATE INDEX "lab_scene_revisions_tenant_id_idx" ON "lab_scene_revisions"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "lab_scene_revisions_scene_id_number_key" ON "lab_scene_revisions"("scene_id", "number");

-- CreateIndex
CREATE INDEX "lab_song_revisions_tenant_id_idx" ON "lab_song_revisions"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "lab_song_revisions_song_id_number_key" ON "lab_song_revisions"("song_id", "number");

-- CreateIndex
CREATE INDEX "lab_snap_acts_tenant_id_idx" ON "lab_snap_acts"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_snap_acts_version_id_idx" ON "lab_snap_acts"("version_id");

-- CreateIndex
CREATE INDEX "lab_snap_scenes_tenant_id_idx" ON "lab_snap_scenes"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_snap_scenes_version_id_idx" ON "lab_snap_scenes"("version_id");

-- CreateIndex
CREATE INDEX "lab_snap_contents_tenant_id_idx" ON "lab_snap_contents"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_snap_contents_version_id_idx" ON "lab_snap_contents"("version_id");

-- CreateIndex
CREATE INDEX "lab_snap_songs_tenant_id_idx" ON "lab_snap_songs"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_snap_songs_version_id_idx" ON "lab_snap_songs"("version_id");

-- CreateIndex
CREATE INDEX "lab_snap_characters_tenant_id_idx" ON "lab_snap_characters"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_snap_characters_version_id_idx" ON "lab_snap_characters"("version_id");

-- CreateIndex
CREATE INDEX "lab_snap_ensembles_tenant_id_idx" ON "lab_snap_ensembles"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_snap_ensembles_version_id_idx" ON "lab_snap_ensembles"("version_id");

-- CreateIndex
CREATE INDEX "lab_snap_locations_tenant_id_idx" ON "lab_snap_locations"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_snap_locations_version_id_idx" ON "lab_snap_locations"("version_id");

-- CreateIndex
CREATE INDEX "lab_snap_credits_tenant_id_idx" ON "lab_snap_credits"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_snap_credits_version_id_idx" ON "lab_snap_credits"("version_id");

-- CreateIndex
CREATE INDEX "lab_snap_notes_tenant_id_idx" ON "lab_snap_notes"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_snap_notes_version_id_idx" ON "lab_snap_notes"("version_id");

-- CreateIndex
CREATE INDEX "lab_snap_assets_tenant_id_idx" ON "lab_snap_assets"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_snap_assets_version_id_idx" ON "lab_snap_assets"("version_id");

-- CreateIndex
CREATE INDEX "lab_snap_assets_pathname_idx" ON "lab_snap_assets"("pathname");

-- CreateIndex
CREATE INDEX "lab_snap_scene_characters_tenant_id_idx" ON "lab_snap_scene_characters"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_snap_scene_characters_version_id_idx" ON "lab_snap_scene_characters"("version_id");

-- CreateIndex
CREATE INDEX "lab_snap_scene_ensembles_tenant_id_idx" ON "lab_snap_scene_ensembles"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_snap_scene_ensembles_version_id_idx" ON "lab_snap_scene_ensembles"("version_id");

-- CreateIndex
CREATE INDEX "lab_snap_scene_locations_tenant_id_idx" ON "lab_snap_scene_locations"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_snap_scene_locations_version_id_idx" ON "lab_snap_scene_locations"("version_id");

-- CreateIndex
CREATE INDEX "lab_snap_song_characters_tenant_id_idx" ON "lab_snap_song_characters"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_snap_song_characters_version_id_idx" ON "lab_snap_song_characters"("version_id");

-- CreateIndex
CREATE INDEX "lab_snap_song_ensembles_tenant_id_idx" ON "lab_snap_song_ensembles"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_snap_song_ensembles_version_id_idx" ON "lab_snap_song_ensembles"("version_id");

-- AddForeignKey
ALTER TABLE "lab_project_versions" ADD CONSTRAINT "lab_project_versions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_project_versions" ADD CONSTRAINT "lab_project_versions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_project_versions" ADD CONSTRAINT "lab_project_versions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_scene_revisions" ADD CONSTRAINT "lab_scene_revisions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_scene_revisions" ADD CONSTRAINT "lab_scene_revisions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_scene_revisions" ADD CONSTRAINT "lab_scene_revisions_scene_id_fkey" FOREIGN KEY ("scene_id") REFERENCES "lab_scenes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_song_revisions" ADD CONSTRAINT "lab_song_revisions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_song_revisions" ADD CONSTRAINT "lab_song_revisions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_song_revisions" ADD CONSTRAINT "lab_song_revisions_song_id_fkey" FOREIGN KEY ("song_id") REFERENCES "lab_songs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_acts" ADD CONSTRAINT "lab_snap_acts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_acts" ADD CONSTRAINT "lab_snap_acts_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "lab_project_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_scenes" ADD CONSTRAINT "lab_snap_scenes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_scenes" ADD CONSTRAINT "lab_snap_scenes_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "lab_project_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_contents" ADD CONSTRAINT "lab_snap_contents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_contents" ADD CONSTRAINT "lab_snap_contents_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "lab_project_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_songs" ADD CONSTRAINT "lab_snap_songs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_songs" ADD CONSTRAINT "lab_snap_songs_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "lab_project_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_characters" ADD CONSTRAINT "lab_snap_characters_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_characters" ADD CONSTRAINT "lab_snap_characters_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "lab_project_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_ensembles" ADD CONSTRAINT "lab_snap_ensembles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_ensembles" ADD CONSTRAINT "lab_snap_ensembles_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "lab_project_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_locations" ADD CONSTRAINT "lab_snap_locations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_locations" ADD CONSTRAINT "lab_snap_locations_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "lab_project_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_credits" ADD CONSTRAINT "lab_snap_credits_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_credits" ADD CONSTRAINT "lab_snap_credits_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "lab_project_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_notes" ADD CONSTRAINT "lab_snap_notes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_notes" ADD CONSTRAINT "lab_snap_notes_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "lab_project_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_assets" ADD CONSTRAINT "lab_snap_assets_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_assets" ADD CONSTRAINT "lab_snap_assets_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "lab_project_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_scene_characters" ADD CONSTRAINT "lab_snap_scene_characters_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_scene_characters" ADD CONSTRAINT "lab_snap_scene_characters_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "lab_project_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_scene_ensembles" ADD CONSTRAINT "lab_snap_scene_ensembles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_scene_ensembles" ADD CONSTRAINT "lab_snap_scene_ensembles_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "lab_project_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_scene_locations" ADD CONSTRAINT "lab_snap_scene_locations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_scene_locations" ADD CONSTRAINT "lab_snap_scene_locations_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "lab_project_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_song_characters" ADD CONSTRAINT "lab_snap_song_characters_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_song_characters" ADD CONSTRAINT "lab_snap_song_characters_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "lab_project_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_song_ensembles" ADD CONSTRAINT "lab_snap_song_ensembles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_snap_song_ensembles" ADD CONSTRAINT "lab_snap_song_ensembles_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "lab_project_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "lab_project_versions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_project_versions" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_project_versions_isolation" ON "lab_project_versions"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_scene_revisions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_scene_revisions" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_scene_revisions_isolation" ON "lab_scene_revisions"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_song_revisions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_song_revisions" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_song_revisions_isolation" ON "lab_song_revisions"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_snap_acts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_snap_acts" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_snap_acts_isolation" ON "lab_snap_acts"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_snap_scenes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_snap_scenes" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_snap_scenes_isolation" ON "lab_snap_scenes"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_snap_contents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_snap_contents" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_snap_contents_isolation" ON "lab_snap_contents"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_snap_songs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_snap_songs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_snap_songs_isolation" ON "lab_snap_songs"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_snap_characters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_snap_characters" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_snap_characters_isolation" ON "lab_snap_characters"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_snap_ensembles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_snap_ensembles" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_snap_ensembles_isolation" ON "lab_snap_ensembles"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_snap_locations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_snap_locations" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_snap_locations_isolation" ON "lab_snap_locations"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_snap_credits" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_snap_credits" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_snap_credits_isolation" ON "lab_snap_credits"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_snap_notes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_snap_notes" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_snap_notes_isolation" ON "lab_snap_notes"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_snap_assets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_snap_assets" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_snap_assets_isolation" ON "lab_snap_assets"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_snap_scene_characters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_snap_scene_characters" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_snap_scene_characters_isolation" ON "lab_snap_scene_characters"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_snap_scene_ensembles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_snap_scene_ensembles" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_snap_scene_ensembles_isolation" ON "lab_snap_scene_ensembles"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_snap_scene_locations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_snap_scene_locations" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_snap_scene_locations_isolation" ON "lab_snap_scene_locations"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_snap_song_characters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_snap_song_characters" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_snap_song_characters_isolation" ON "lab_snap_song_characters"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_snap_song_ensembles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_snap_song_ensembles" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_snap_song_ensembles_isolation" ON "lab_snap_song_ensembles"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
