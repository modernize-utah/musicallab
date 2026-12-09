-- AlterTable
ALTER TABLE "tenants" ADD COLUMN "state" TEXT;
ALTER TABLE "user_profiles" ADD COLUMN "vocal_range" TEXT NOT NULL DEFAULT '';
ALTER TABLE "user_profiles" ADD COLUMN "training" TEXT NOT NULL DEFAULT '';
ALTER TABLE "user_profiles" ADD COLUMN "interests" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "prod_assignments" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "position" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prod_assignments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_invites" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "positions" TEXT[],
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "accepted_at" TIMESTAMP(3),
    CONSTRAINT "prod_invites_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_relationships" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "from_user_id" TEXT NOT NULL,
    "to_user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prod_relationships_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "minor_policies" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "guardian_required_under" INTEGER NOT NULL,
    "chat_limited" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "minor_policies_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "profile_media" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "url" TEXT NOT NULL DEFAULT '',
    "pathname" TEXT NOT NULL DEFAULT '',
    "content_type" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "profile_media_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "prod_assignments_license_id_user_id_position_key" ON "prod_assignments"("license_id", "user_id", "position");
CREATE INDEX "prod_assignments_tenant_id_idx" ON "prod_assignments"("tenant_id");
CREATE UNIQUE INDEX "prod_invites_token_hash_key" ON "prod_invites"("token_hash");
CREATE INDEX "prod_invites_tenant_id_idx" ON "prod_invites"("tenant_id");
CREATE UNIQUE INDEX "prod_relationships_kind_from_user_id_to_user_id_key" ON "prod_relationships"("kind", "from_user_id", "to_user_id");
CREATE INDEX "prod_relationships_tenant_id_idx" ON "prod_relationships"("tenant_id");
CREATE UNIQUE INDEX "minor_policies_state_key" ON "minor_policies"("state");
CREATE INDEX "minor_policies_tenant_id_idx" ON "minor_policies"("tenant_id");
CREATE INDEX "profile_media_user_id_idx" ON "profile_media"("user_id");

ALTER TABLE "prod_assignments" ADD CONSTRAINT "prod_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_assignments" ADD CONSTRAINT "prod_assignments_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_invites" ADD CONSTRAINT "prod_invites_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_invites" ADD CONSTRAINT "prod_invites_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_relationships" ADD CONSTRAINT "prod_relationships_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "minor_policies" ADD CONSTRAINT "minor_policies_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "profile_media" ADD CONSTRAINT "profile_media_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "minor_policies" ("id", "tenant_id", "state", "guardian_required_under", "chat_limited")
VALUES ('policy_default', 'tenant_musical_lab', 'default', 18, true);

ALTER TABLE "prod_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_assignments" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_assignments_isolation" ON "prod_assignments" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "prod_invites" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_invites" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_invites_isolation" ON "prod_invites" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
CREATE POLICY "prod_invites_token" ON "prod_invites" FOR SELECT USING ("token_hash" = current_setting('app.invite_hash', true) AND current_setting('app.invite_hash', true) <> '');

ALTER TABLE "prod_relationships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_relationships" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_relationships_isolation" ON "prod_relationships" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "minor_policies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "minor_policies" FORCE ROW LEVEL SECURITY;
CREATE POLICY "minor_policies_isolation" ON "minor_policies" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "profile_media" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "profile_media" FORCE ROW LEVEL SECURITY;
CREATE POLICY "profile_media_owner" ON "profile_media" FOR ALL USING ("user_id" = current_setting('app.user_id', true) AND current_setting('app.user_id', true) <> '') WITH CHECK ("user_id" = current_setting('app.user_id', true) AND current_setting('app.user_id', true) <> '');
