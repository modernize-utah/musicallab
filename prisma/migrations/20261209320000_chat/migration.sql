ALTER TABLE "user_profiles" ADD COLUMN "chat_opt_in" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "prod_channels" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prod_channels_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_channel_members" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "channel_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prod_channel_members_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_chat_messages" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "channel_id" TEXT NOT NULL,
    "author_user_id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prod_chat_messages_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "prod_channels_tenant_id_idx" ON "prod_channels"("tenant_id");
CREATE INDEX "prod_channels_license_id_idx" ON "prod_channels"("license_id");
CREATE UNIQUE INDEX "prod_channel_members_channel_id_user_id_key" ON "prod_channel_members"("channel_id", "user_id");
CREATE INDEX "prod_channel_members_tenant_id_idx" ON "prod_channel_members"("tenant_id");
CREATE INDEX "prod_chat_messages_tenant_id_idx" ON "prod_chat_messages"("tenant_id");
CREATE INDEX "prod_chat_messages_channel_id_created_at_idx" ON "prod_chat_messages"("channel_id", "created_at");

ALTER TABLE "prod_channels" ADD CONSTRAINT "prod_channels_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_channels" ADD CONSTRAINT "prod_channels_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_channel_members" ADD CONSTRAINT "prod_channel_members_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_channel_members" ADD CONSTRAINT "prod_channel_members_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "prod_channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_chat_messages" ADD CONSTRAINT "prod_chat_messages_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_chat_messages" ADD CONSTRAINT "prod_chat_messages_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "prod_channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "prod_channels" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_channels" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_channels_isolation" ON "prod_channels" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "prod_channel_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_channel_members" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_channel_members_isolation" ON "prod_channel_members" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "prod_chat_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_chat_messages" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_chat_messages_isolation" ON "prod_chat_messages" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
