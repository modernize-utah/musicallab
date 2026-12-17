CREATE TABLE "prod_sponsors" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "level" TEXT NOT NULL DEFAULT '',
    "logo_pathname" TEXT NOT NULL DEFAULT '',
    "position" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "prod_sponsors_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_programs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "public_token" TEXT NOT NULL,
    "accent" TEXT NOT NULL DEFAULT '',
    "font" TEXT NOT NULL DEFAULT 'serif',
    "cover_pathname" TEXT NOT NULL DEFAULT '',
    "upload_pathname" TEXT NOT NULL DEFAULT '',
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "prod_programs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "prod_programs_license_id_key" ON "prod_programs"("license_id");
CREATE UNIQUE INDEX "prod_programs_public_token_key" ON "prod_programs"("public_token");
CREATE INDEX "prod_sponsors_tenant_id_idx" ON "prod_sponsors"("tenant_id");
CREATE INDEX "prod_sponsors_license_id_idx" ON "prod_sponsors"("license_id");
CREATE INDEX "prod_programs_tenant_id_idx" ON "prod_programs"("tenant_id");

ALTER TABLE "prod_sponsors" ADD CONSTRAINT "prod_sponsors_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_sponsors" ADD CONSTRAINT "prod_sponsors_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_programs" ADD CONSTRAINT "prod_programs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_programs" ADD CONSTRAINT "prod_programs_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "prod_sponsors" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_sponsors" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_sponsors_isolation" ON "prod_sponsors" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_programs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_programs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_programs_isolation" ON "prod_programs" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
CREATE POLICY "prod_programs_public_token" ON "prod_programs" FOR SELECT USING ("public_token" = current_setting('app.program_token', true) AND current_setting('app.program_token', true) <> '');
CREATE POLICY "prod_sponsors_public_token" ON "prod_sponsors" FOR SELECT USING ("license_id" IN (SELECT "license_id" FROM "prod_programs" WHERE "public_token" = current_setting('app.program_token', true) AND current_setting('app.program_token', true) <> ''));
