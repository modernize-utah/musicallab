-- Public ratings belong to the platform tenant. A draft pitch exposes no scores.

ALTER TABLE "tenants" ADD COLUMN "pitch_min_ratings" INTEGER NOT NULL DEFAULT 100;
ALTER TABLE "tenants" ADD COLUMN "pitch_min_average" INTEGER NOT NULL DEFAULT 4;

CREATE TABLE "pitch_ratings" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "pitch_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "score" INTEGER NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "pitch_ratings_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "pitch_ratings_pitch_id_user_id_key" ON "pitch_ratings"("pitch_id", "user_id");
CREATE INDEX "pitch_ratings_tenant_id_idx" ON "pitch_ratings"("tenant_id");

ALTER TABLE "pitch_ratings" ADD CONSTRAINT "pitch_ratings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "pitch_ratings" ADD CONSTRAINT "pitch_ratings_pitch_id_fkey" FOREIGN KEY ("pitch_id") REFERENCES "pitches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "pitch_ratings" ADD CONSTRAINT "pitch_ratings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "pitch_ratings" ADD CONSTRAINT "pitch_ratings_score_check" CHECK ("score" >= 1 AND "score" <= 5);

ALTER TABLE "pitch_ratings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pitch_ratings" FORCE ROW LEVEL SECURITY;

CREATE POLICY "pitch_ratings_isolation" ON "pitch_ratings"
  FOR ALL
  USING (
    "tenant_id" = current_setting('app.tenant_id', true)
    AND current_setting('app.tenant_id', true) <> ''
  )
  WITH CHECK (
    "tenant_id" = current_setting('app.tenant_id', true)
    AND current_setting('app.tenant_id', true) <> ''
  );

CREATE POLICY "pitch_ratings_public" ON "pitch_ratings"
  FOR SELECT
  USING (
    current_setting('app.public_pitch', true) = '1'
    AND EXISTS (
      SELECT 1 FROM "pitches" p
      WHERE p.id = "pitch_ratings"."pitch_id"
        AND p.status = 'published'
    )
  );
