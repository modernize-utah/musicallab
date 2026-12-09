-- Pitches belong to the platform tenant. Forced row-level security stays on.

CREATE TABLE "pitches" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "owner_user_id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "premise" TEXT NOT NULL DEFAULT '',
  "outline" TEXT NOT NULL DEFAULT '',
  "storyline" TEXT NOT NULL DEFAULT '',
  "slug" TEXT,
  "status" TEXT NOT NULL DEFAULT 'draft',
  "published_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "pitches_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "pitch_materials" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "pitch_id" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "title" TEXT NOT NULL DEFAULT '',
  "body" TEXT NOT NULL DEFAULT '',
  "url" TEXT NOT NULL DEFAULT '',
  "pathname" TEXT NOT NULL DEFAULT '',
  "content_type" TEXT NOT NULL DEFAULT '',
  "position" INTEGER NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "pitch_materials_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "pitches_slug_key" ON "pitches"("slug");
CREATE INDEX "pitches_tenant_id_idx" ON "pitches"("tenant_id");
CREATE INDEX "pitches_owner_user_id_idx" ON "pitches"("owner_user_id");
CREATE INDEX "pitch_materials_tenant_id_idx" ON "pitch_materials"("tenant_id");
CREATE INDEX "pitch_materials_pitch_id_position_idx" ON "pitch_materials"("pitch_id", "position");

ALTER TABLE "pitches" ADD CONSTRAINT "pitches_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "pitches" ADD CONSTRAINT "pitches_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "pitch_materials" ADD CONSTRAINT "pitch_materials_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "pitch_materials" ADD CONSTRAINT "pitch_materials_pitch_id_fkey" FOREIGN KEY ("pitch_id") REFERENCES "pitches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "pitches" ADD CONSTRAINT "pitches_status_check" CHECK ("status" IN ('draft', 'published'));
ALTER TABLE "pitch_materials" ADD CONSTRAINT "pitch_materials_kind_check" CHECK (
  "kind" IN ('scene', 'song', 'character_sketch', 'artwork', 'theme', 'note', 'link', 'file')
);

ALTER TABLE "pitches" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pitches" FORCE ROW LEVEL SECURITY;
ALTER TABLE "pitch_materials" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pitch_materials" FORCE ROW LEVEL SECURITY;

CREATE POLICY "pitches_isolation" ON "pitches"
  FOR ALL
  USING (
    "tenant_id" = current_setting('app.tenant_id', true)
    AND current_setting('app.tenant_id', true) <> ''
  )
  WITH CHECK (
    "tenant_id" = current_setting('app.tenant_id', true)
    AND current_setting('app.tenant_id', true) <> ''
  );

CREATE POLICY "pitch_materials_isolation" ON "pitch_materials"
  FOR ALL
  USING (
    "tenant_id" = current_setting('app.tenant_id', true)
    AND current_setting('app.tenant_id', true) <> ''
  )
  WITH CHECK (
    "tenant_id" = current_setting('app.tenant_id', true)
    AND current_setting('app.tenant_id', true) <> ''
  );

CREATE POLICY "pitches_public_published" ON "pitches"
  FOR SELECT
  USING (
    "status" = 'published'
    AND current_setting('app.public_pitch', true) = '1'
  );

CREATE POLICY "pitch_materials_public" ON "pitch_materials"
  FOR SELECT
  USING (
    current_setting('app.public_pitch', true) = '1'
    AND EXISTS (
      SELECT 1 FROM "pitches" p
      WHERE p.id = "pitch_materials"."pitch_id"
        AND p.status = 'published'
    )
  );

CREATE POLICY "user_profiles_published_author" ON "user_profiles"
  FOR SELECT
  USING (
    current_setting('app.public_pitch', true) = '1'
    AND EXISTS (
      SELECT 1 FROM "pitches" p
      WHERE p.owner_user_id = "user_profiles"."user_id"
        AND p.status = 'published'
    )
  );
