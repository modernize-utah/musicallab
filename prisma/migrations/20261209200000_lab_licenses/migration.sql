-- CreateTable
CREATE TABLE "lab_licenses" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "producer_tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "terms_id" TEXT NOT NULL,
    "accepted_by" TEXT NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_licenses_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_acts" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    CONSTRAINT "prod_acts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_scenes" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "act_source_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    CONSTRAINT "prod_scenes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_contents" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "scene_source_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "position" INTEGER NOT NULL,
    "song_source_id" TEXT,
    CONSTRAINT "prod_contents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_songs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "scene_source_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "prod_songs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_characters" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "prod_characters_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_ensembles" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "prod_ensembles_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_locations" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "prod_locations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_credits" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "user_id" TEXT,
    "detail" TEXT NOT NULL DEFAULT '',
    "position" INTEGER NOT NULL,
    CONSTRAINT "prod_credits_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_notes" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "target_type" TEXT NOT NULL,
    "target_id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "author_user_id" TEXT NOT NULL,
    CONSTRAINT "prod_notes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_assets" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "pathname" TEXT NOT NULL,
    "content_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "authorship" TEXT NOT NULL,
    "uploaded_by" TEXT NOT NULL,
    CONSTRAINT "prod_assets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_scene_characters" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "scene_source_id" TEXT NOT NULL,
    "character_source_id" TEXT NOT NULL,
    CONSTRAINT "prod_scene_characters_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_scene_ensembles" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "scene_source_id" TEXT NOT NULL,
    "ensemble_source_id" TEXT NOT NULL,
    CONSTRAINT "prod_scene_ensembles_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_scene_locations" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "scene_source_id" TEXT NOT NULL,
    "location_source_id" TEXT NOT NULL,
    CONSTRAINT "prod_scene_locations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_song_characters" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "song_source_id" TEXT NOT NULL,
    "character_source_id" TEXT NOT NULL,
    CONSTRAINT "prod_song_characters_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_song_ensembles" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "song_source_id" TEXT NOT NULL,
    "ensemble_source_id" TEXT NOT NULL,
    CONSTRAINT "prod_song_ensembles_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "lab_licenses_tenant_id_idx" ON "lab_licenses"("tenant_id");
CREATE INDEX "lab_licenses_producer_tenant_id_idx" ON "lab_licenses"("producer_tenant_id");
CREATE INDEX "lab_licenses_version_id_idx" ON "lab_licenses"("version_id");
CREATE INDEX "prod_acts_tenant_id_idx" ON "prod_acts"("tenant_id");
CREATE INDEX "prod_acts_license_id_idx" ON "prod_acts"("license_id");
CREATE INDEX "prod_scenes_tenant_id_idx" ON "prod_scenes"("tenant_id");
CREATE INDEX "prod_scenes_license_id_idx" ON "prod_scenes"("license_id");
CREATE INDEX "prod_contents_tenant_id_idx" ON "prod_contents"("tenant_id");
CREATE INDEX "prod_contents_license_id_idx" ON "prod_contents"("license_id");
CREATE INDEX "prod_songs_tenant_id_idx" ON "prod_songs"("tenant_id");
CREATE INDEX "prod_songs_license_id_idx" ON "prod_songs"("license_id");
CREATE INDEX "prod_characters_tenant_id_idx" ON "prod_characters"("tenant_id");
CREATE INDEX "prod_characters_license_id_idx" ON "prod_characters"("license_id");
CREATE INDEX "prod_ensembles_tenant_id_idx" ON "prod_ensembles"("tenant_id");
CREATE INDEX "prod_ensembles_license_id_idx" ON "prod_ensembles"("license_id");
CREATE INDEX "prod_locations_tenant_id_idx" ON "prod_locations"("tenant_id");
CREATE INDEX "prod_locations_license_id_idx" ON "prod_locations"("license_id");
CREATE INDEX "prod_credits_tenant_id_idx" ON "prod_credits"("tenant_id");
CREATE INDEX "prod_credits_license_id_idx" ON "prod_credits"("license_id");
CREATE INDEX "prod_notes_tenant_id_idx" ON "prod_notes"("tenant_id");
CREATE INDEX "prod_notes_license_id_idx" ON "prod_notes"("license_id");
CREATE INDEX "prod_assets_tenant_id_idx" ON "prod_assets"("tenant_id");
CREATE INDEX "prod_assets_license_id_idx" ON "prod_assets"("license_id");
CREATE INDEX "prod_assets_pathname_idx" ON "prod_assets"("pathname");
CREATE INDEX "prod_scene_characters_tenant_id_idx" ON "prod_scene_characters"("tenant_id");
CREATE INDEX "prod_scene_characters_license_id_idx" ON "prod_scene_characters"("license_id");
CREATE INDEX "prod_scene_ensembles_tenant_id_idx" ON "prod_scene_ensembles"("tenant_id");
CREATE INDEX "prod_scene_ensembles_license_id_idx" ON "prod_scene_ensembles"("license_id");
CREATE INDEX "prod_scene_locations_tenant_id_idx" ON "prod_scene_locations"("tenant_id");
CREATE INDEX "prod_scene_locations_license_id_idx" ON "prod_scene_locations"("license_id");
CREATE INDEX "prod_song_characters_tenant_id_idx" ON "prod_song_characters"("tenant_id");
CREATE INDEX "prod_song_characters_license_id_idx" ON "prod_song_characters"("license_id");
CREATE INDEX "prod_song_ensembles_tenant_id_idx" ON "prod_song_ensembles"("tenant_id");
CREATE INDEX "prod_song_ensembles_license_id_idx" ON "prod_song_ensembles"("license_id");

ALTER TABLE "lab_licenses" ADD CONSTRAINT "lab_licenses_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lab_licenses" ADD CONSTRAINT "lab_licenses_producer_tenant_id_fkey" FOREIGN KEY ("producer_tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lab_licenses" ADD CONSTRAINT "lab_licenses_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lab_licenses" ADD CONSTRAINT "lab_licenses_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "lab_project_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lab_licenses" ADD CONSTRAINT "lab_licenses_terms_id_fkey" FOREIGN KEY ("terms_id") REFERENCES "lab_terms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_acts" ADD CONSTRAINT "prod_acts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_acts" ADD CONSTRAINT "prod_acts_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_scenes" ADD CONSTRAINT "prod_scenes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_scenes" ADD CONSTRAINT "prod_scenes_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_contents" ADD CONSTRAINT "prod_contents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_contents" ADD CONSTRAINT "prod_contents_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_songs" ADD CONSTRAINT "prod_songs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_songs" ADD CONSTRAINT "prod_songs_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_characters" ADD CONSTRAINT "prod_characters_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_characters" ADD CONSTRAINT "prod_characters_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_ensembles" ADD CONSTRAINT "prod_ensembles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_ensembles" ADD CONSTRAINT "prod_ensembles_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_locations" ADD CONSTRAINT "prod_locations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_locations" ADD CONSTRAINT "prod_locations_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_credits" ADD CONSTRAINT "prod_credits_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_credits" ADD CONSTRAINT "prod_credits_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_notes" ADD CONSTRAINT "prod_notes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_notes" ADD CONSTRAINT "prod_notes_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_assets" ADD CONSTRAINT "prod_assets_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_assets" ADD CONSTRAINT "prod_assets_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_scene_characters" ADD CONSTRAINT "prod_scene_characters_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_scene_characters" ADD CONSTRAINT "prod_scene_characters_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_scene_ensembles" ADD CONSTRAINT "prod_scene_ensembles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_scene_ensembles" ADD CONSTRAINT "prod_scene_ensembles_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_scene_locations" ADD CONSTRAINT "prod_scene_locations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_scene_locations" ADD CONSTRAINT "prod_scene_locations_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_song_characters" ADD CONSTRAINT "prod_song_characters_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_song_characters" ADD CONSTRAINT "prod_song_characters_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_song_ensembles" ADD CONSTRAINT "prod_song_ensembles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_song_ensembles" ADD CONSTRAINT "prod_song_ensembles_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "lab_licenses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_licenses" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_licenses_isolation" ON "lab_licenses" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_acts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_acts" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_acts_isolation" ON "prod_acts" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_scenes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_scenes" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_scenes_isolation" ON "prod_scenes" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_contents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_contents" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_contents_isolation" ON "prod_contents" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_songs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_songs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_songs_isolation" ON "prod_songs" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_characters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_characters" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_characters_isolation" ON "prod_characters" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_ensembles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_ensembles" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_ensembles_isolation" ON "prod_ensembles" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_locations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_locations" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_locations_isolation" ON "prod_locations" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_credits" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_credits" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_credits_isolation" ON "prod_credits" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_notes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_notes" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_notes_isolation" ON "prod_notes" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_assets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_assets" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_assets_isolation" ON "prod_assets" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_scene_characters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_scene_characters" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_scene_characters_isolation" ON "prod_scene_characters" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_scene_ensembles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_scene_ensembles" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_scene_ensembles_isolation" ON "prod_scene_ensembles" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_scene_locations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_scene_locations" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_scene_locations_isolation" ON "prod_scene_locations" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_song_characters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_song_characters" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_song_characters_isolation" ON "prod_song_characters" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_song_ensembles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_song_ensembles" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_song_ensembles_isolation" ON "prod_song_ensembles" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
