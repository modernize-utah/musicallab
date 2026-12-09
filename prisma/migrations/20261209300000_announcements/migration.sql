CREATE TABLE "prod_announcements" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "author_user_id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "audience" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prod_announcements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_notices" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "announcement_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "read_at" TIMESTAMP(3),
    "body" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prod_notices_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_reminder_prefs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "remind_minutes" INTEGER,
    CONSTRAINT "prod_reminder_prefs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_reminder_sends" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prod_reminder_sends_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "prod_announcements_tenant_id_idx" ON "prod_announcements"("tenant_id");
CREATE INDEX "prod_announcements_license_id_idx" ON "prod_announcements"("license_id");
CREATE INDEX "prod_notices_tenant_id_idx" ON "prod_notices"("tenant_id");
CREATE INDEX "prod_notices_user_id_idx" ON "prod_notices"("user_id");
CREATE UNIQUE INDEX "prod_reminder_prefs_license_id_user_id_key" ON "prod_reminder_prefs"("license_id", "user_id");
CREATE INDEX "prod_reminder_prefs_tenant_id_idx" ON "prod_reminder_prefs"("tenant_id");
CREATE UNIQUE INDEX "prod_reminder_sends_event_id_user_id_key" ON "prod_reminder_sends"("event_id", "user_id");
CREATE INDEX "prod_reminder_sends_tenant_id_idx" ON "prod_reminder_sends"("tenant_id");

ALTER TABLE "prod_announcements" ADD CONSTRAINT "prod_announcements_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_announcements" ADD CONSTRAINT "prod_announcements_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_notices" ADD CONSTRAINT "prod_notices_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_notices" ADD CONSTRAINT "prod_notices_announcement_id_fkey" FOREIGN KEY ("announcement_id") REFERENCES "prod_announcements"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_reminder_prefs" ADD CONSTRAINT "prod_reminder_prefs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_reminder_prefs" ADD CONSTRAINT "prod_reminder_prefs_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_reminder_sends" ADD CONSTRAINT "prod_reminder_sends_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_reminder_sends" ADD CONSTRAINT "prod_reminder_sends_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "prod_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "prod_announcements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_announcements" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_announcements_isolation" ON "prod_announcements" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "prod_notices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_notices" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_notices_isolation" ON "prod_notices" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "prod_reminder_prefs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_reminder_prefs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_reminder_prefs_isolation" ON "prod_reminder_prefs" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "prod_reminder_sends" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_reminder_sends" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_reminder_sends_isolation" ON "prod_reminder_sends" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
