CREATE TABLE "prod_auditions" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "opens_at" TIMESTAMP(3) NOT NULL,
    "closes_at" TIMESTAMP(3) NOT NULL,
    "video_allowed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prod_auditions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_audition_questions" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "audition_id" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "prod_audition_questions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_applications" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "audition_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'submitted',
    "video_pathname" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prod_applications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_application_answers" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "question_id" TEXT NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "prod_application_answers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_audition_notes" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "author_user_id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prod_audition_notes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_casts" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "prod_casts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_placements" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "cast_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "character_id" TEXT NOT NULL,
    "understudy" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prod_placements_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "prod_auditions_tenant_id_idx" ON "prod_auditions"("tenant_id");
CREATE INDEX "prod_auditions_license_id_idx" ON "prod_auditions"("license_id");
CREATE INDEX "prod_audition_questions_tenant_id_idx" ON "prod_audition_questions"("tenant_id");
CREATE INDEX "prod_audition_questions_audition_id_idx" ON "prod_audition_questions"("audition_id");
CREATE UNIQUE INDEX "prod_applications_audition_id_user_id_key" ON "prod_applications"("audition_id", "user_id");
CREATE INDEX "prod_applications_tenant_id_idx" ON "prod_applications"("tenant_id");
CREATE INDEX "prod_application_answers_tenant_id_idx" ON "prod_application_answers"("tenant_id");
CREATE INDEX "prod_application_answers_application_id_idx" ON "prod_application_answers"("application_id");
CREATE INDEX "prod_audition_notes_tenant_id_idx" ON "prod_audition_notes"("tenant_id");
CREATE INDEX "prod_audition_notes_application_id_idx" ON "prod_audition_notes"("application_id");
CREATE INDEX "prod_casts_tenant_id_idx" ON "prod_casts"("tenant_id");
CREATE INDEX "prod_casts_license_id_idx" ON "prod_casts"("license_id");
CREATE UNIQUE INDEX "prod_placements_cast_id_user_id_character_id_understudy_key" ON "prod_placements"("cast_id", "user_id", "character_id", "understudy");
CREATE INDEX "prod_placements_tenant_id_idx" ON "prod_placements"("tenant_id");

ALTER TABLE "prod_auditions" ADD CONSTRAINT "prod_auditions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_auditions" ADD CONSTRAINT "prod_auditions_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_audition_questions" ADD CONSTRAINT "prod_audition_questions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_audition_questions" ADD CONSTRAINT "prod_audition_questions_audition_id_fkey" FOREIGN KEY ("audition_id") REFERENCES "prod_auditions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_applications" ADD CONSTRAINT "prod_applications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_applications" ADD CONSTRAINT "prod_applications_audition_id_fkey" FOREIGN KEY ("audition_id") REFERENCES "prod_auditions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_application_answers" ADD CONSTRAINT "prod_application_answers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_application_answers" ADD CONSTRAINT "prod_application_answers_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "prod_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_application_answers" ADD CONSTRAINT "prod_application_answers_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "prod_audition_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_audition_notes" ADD CONSTRAINT "prod_audition_notes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_audition_notes" ADD CONSTRAINT "prod_audition_notes_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "prod_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_casts" ADD CONSTRAINT "prod_casts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_casts" ADD CONSTRAINT "prod_casts_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_placements" ADD CONSTRAINT "prod_placements_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_placements" ADD CONSTRAINT "prod_placements_cast_id_fkey" FOREIGN KEY ("cast_id") REFERENCES "prod_casts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_placements" ADD CONSTRAINT "prod_placements_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "prod_characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "prod_auditions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_auditions" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_auditions_isolation" ON "prod_auditions" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "prod_audition_questions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_audition_questions" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_audition_questions_isolation" ON "prod_audition_questions" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "prod_applications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_applications" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_applications_isolation" ON "prod_applications" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "prod_application_answers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_application_answers" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_application_answers_isolation" ON "prod_application_answers" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "prod_audition_notes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_audition_notes" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_audition_notes_staff" ON "prod_audition_notes" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '' AND current_setting('app.production_staff', true) = '1') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '' AND current_setting('app.production_staff', true) = '1');

ALTER TABLE "prod_casts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_casts" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_casts_isolation" ON "prod_casts" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "prod_placements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_placements" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_placements_isolation" ON "prod_placements" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
