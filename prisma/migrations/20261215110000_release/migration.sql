CREATE TABLE "lab_feedback_requirements" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "instructions" TEXT NOT NULL DEFAULT '',
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "lab_feedback_requirements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lab_feedback_packets" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "producer_tenant_id" TEXT NOT NULL,
    "overall" TEXT NOT NULL,
    "comments" JSONB NOT NULL DEFAULT '{}',
    "submitted_by" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "lab_feedback_packets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lab_change_marks" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "target_type" TEXT NOT NULL,
    "target_id" TEXT NOT NULL,
    "mark" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "lab_change_marks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lab_change_confirmations" (
    "project_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "owner_confirmed" BOOLEAN NOT NULL DEFAULT false,
    "pm_confirmed" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "lab_change_confirmations_pkey" PRIMARY KEY ("project_id")
);

CREATE UNIQUE INDEX "lab_feedback_requirements_project_id_key" ON "lab_feedback_requirements"("project_id");
CREATE UNIQUE INDEX "lab_feedback_packets_license_id_key" ON "lab_feedback_packets"("license_id");
CREATE UNIQUE INDEX "lab_change_marks_project_id_target_type_target_id_key" ON "lab_change_marks"("project_id", "target_type", "target_id");
CREATE INDEX "lab_feedback_requirements_tenant_id_idx" ON "lab_feedback_requirements"("tenant_id");
CREATE INDEX "lab_feedback_packets_tenant_id_idx" ON "lab_feedback_packets"("tenant_id");
CREATE INDEX "lab_feedback_packets_project_id_idx" ON "lab_feedback_packets"("project_id");
CREATE INDEX "lab_feedback_packets_producer_tenant_id_idx" ON "lab_feedback_packets"("producer_tenant_id");
CREATE INDEX "lab_change_marks_tenant_id_idx" ON "lab_change_marks"("tenant_id");
CREATE INDEX "lab_change_confirmations_tenant_id_idx" ON "lab_change_confirmations"("tenant_id");

ALTER TABLE "lab_feedback_requirements" ADD CONSTRAINT "lab_feedback_requirements_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lab_feedback_requirements" ADD CONSTRAINT "lab_feedback_requirements_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lab_feedback_packets" ADD CONSTRAINT "lab_feedback_packets_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lab_feedback_packets" ADD CONSTRAINT "lab_feedback_packets_producer_tenant_id_fkey" FOREIGN KEY ("producer_tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lab_feedback_packets" ADD CONSTRAINT "lab_feedback_packets_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lab_feedback_packets" ADD CONSTRAINT "lab_feedback_packets_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lab_change_marks" ADD CONSTRAINT "lab_change_marks_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lab_change_marks" ADD CONSTRAINT "lab_change_marks_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lab_change_confirmations" ADD CONSTRAINT "lab_change_confirmations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lab_change_confirmations" ADD CONSTRAINT "lab_change_confirmations_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "lab_feedback_requirements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_feedback_requirements" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_feedback_requirements_isolation" ON "lab_feedback_requirements" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "lab_feedback_packets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_feedback_packets" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_feedback_packets_isolation" ON "lab_feedback_packets" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "lab_change_marks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_change_marks" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_change_marks_isolation" ON "lab_change_marks" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "lab_change_confirmations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_change_confirmations" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_change_confirmations_isolation" ON "lab_change_confirmations" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
