-- CreateTable
CREATE TABLE "lab_songs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "scene_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lab_songs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_song_characters" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "song_id" TEXT NOT NULL,
    "character_id" TEXT NOT NULL,

    CONSTRAINT "lab_song_characters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_song_ensembles" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "song_id" TEXT NOT NULL,
    "ensemble_id" TEXT NOT NULL,

    CONSTRAINT "lab_song_ensembles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lab_songs_tenant_id_idx" ON "lab_songs"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_songs_project_id_idx" ON "lab_songs"("project_id");

-- CreateIndex
CREATE INDEX "lab_songs_scene_id_idx" ON "lab_songs"("scene_id");

-- CreateIndex
CREATE INDEX "lab_song_characters_tenant_id_idx" ON "lab_song_characters"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "lab_song_characters_song_id_character_id_key" ON "lab_song_characters"("song_id", "character_id");

-- CreateIndex
CREATE INDEX "lab_song_ensembles_tenant_id_idx" ON "lab_song_ensembles"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "lab_song_ensembles_song_id_ensemble_id_key" ON "lab_song_ensembles"("song_id", "ensemble_id");

-- CreateIndex
CREATE UNIQUE INDEX "lab_contents_song_id_key" ON "lab_contents"("song_id");

-- AddForeignKey
ALTER TABLE "lab_contents" ADD CONSTRAINT "lab_contents_song_id_fkey" FOREIGN KEY ("song_id") REFERENCES "lab_songs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_songs" ADD CONSTRAINT "lab_songs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_songs" ADD CONSTRAINT "lab_songs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_songs" ADD CONSTRAINT "lab_songs_scene_id_fkey" FOREIGN KEY ("scene_id") REFERENCES "lab_scenes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_song_characters" ADD CONSTRAINT "lab_song_characters_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_song_characters" ADD CONSTRAINT "lab_song_characters_song_id_fkey" FOREIGN KEY ("song_id") REFERENCES "lab_songs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_song_characters" ADD CONSTRAINT "lab_song_characters_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "lab_characters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_song_ensembles" ADD CONSTRAINT "lab_song_ensembles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_song_ensembles" ADD CONSTRAINT "lab_song_ensembles_song_id_fkey" FOREIGN KEY ("song_id") REFERENCES "lab_songs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_song_ensembles" ADD CONSTRAINT "lab_song_ensembles_ensemble_id_fkey" FOREIGN KEY ("ensemble_id") REFERENCES "lab_ensembles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "lab_songs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_songs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_songs_isolation" ON "lab_songs"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "lab_song_characters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_song_characters" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_song_characters_isolation" ON "lab_song_characters"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "lab_song_ensembles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_song_ensembles" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_song_ensembles_isolation" ON "lab_song_ensembles"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
