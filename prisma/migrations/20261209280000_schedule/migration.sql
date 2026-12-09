CREATE TABLE "prod_events" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "location" TEXT NOT NULL DEFAULT '',
    "scene_id" TEXT,
    "song_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prod_events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_calendar_tokens" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prod_calendar_tokens_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "prod_events_tenant_id_idx" ON "prod_events"("tenant_id");
CREATE INDEX "prod_events_license_id_idx" ON "prod_events"("license_id");
CREATE UNIQUE INDEX "prod_calendar_tokens_license_id_key" ON "prod_calendar_tokens"("license_id");
CREATE UNIQUE INDEX "prod_calendar_tokens_token_hash_key" ON "prod_calendar_tokens"("token_hash");
CREATE INDEX "prod_calendar_tokens_tenant_id_idx" ON "prod_calendar_tokens"("tenant_id");

ALTER TABLE "prod_events" ADD CONSTRAINT "prod_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_events" ADD CONSTRAINT "prod_events_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_events" ADD CONSTRAINT "prod_events_scene_id_fkey" FOREIGN KEY ("scene_id") REFERENCES "prod_scenes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "prod_events" ADD CONSTRAINT "prod_events_song_id_fkey" FOREIGN KEY ("song_id") REFERENCES "prod_songs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "prod_calendar_tokens" ADD CONSTRAINT "prod_calendar_tokens_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_calendar_tokens" ADD CONSTRAINT "prod_calendar_tokens_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "prod_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_events" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_events_isolation" ON "prod_events" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "prod_calendar_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_calendar_tokens" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_calendar_tokens_isolation" ON "prod_calendar_tokens" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
CREATE POLICY "prod_calendar_tokens_lookup" ON "prod_calendar_tokens" FOR SELECT USING ("token_hash" = current_setting('app.calendar_token_hash', true) AND current_setting('app.calendar_token_hash', true) <> '');
