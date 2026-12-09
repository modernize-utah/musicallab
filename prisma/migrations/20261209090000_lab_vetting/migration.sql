-- CreateTable
CREATE TABLE "lab_vetting_rounds" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version_id" TEXT,
    "audience" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_vetting_rounds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_vetting_rules" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "round_id" TEXT NOT NULL,
    "target_type" TEXT NOT NULL,
    "song_id" TEXT,
    "min_reviews" INTEGER NOT NULL,
    "min_score" INTEGER,
    "require_comment" BOOLEAN NOT NULL,

    CONSTRAINT "lab_vetting_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_vetting_reviews" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "round_id" TEXT NOT NULL,
    "target_type" TEXT NOT NULL,
    "song_id" TEXT,
    "user_id" TEXT NOT NULL,
    "score" INTEGER,
    "body" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_vetting_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_vetting_approvals" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "round_id" TEXT NOT NULL,
    "target_type" TEXT NOT NULL,
    "song_id" TEXT,
    "owner_approved" BOOLEAN NOT NULL DEFAULT false,
    "pm_approved" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "lab_vetting_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lab_vetting_rounds_tenant_id_idx" ON "lab_vetting_rounds"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_vetting_rounds_project_id_idx" ON "lab_vetting_rounds"("project_id");

-- CreateIndex
CREATE INDEX "lab_vetting_rules_tenant_id_idx" ON "lab_vetting_rules"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_vetting_rules_round_id_idx" ON "lab_vetting_rules"("round_id");

-- CreateIndex
CREATE INDEX "lab_vetting_reviews_tenant_id_idx" ON "lab_vetting_reviews"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_vetting_reviews_round_id_idx" ON "lab_vetting_reviews"("round_id");

-- CreateIndex
CREATE INDEX "lab_vetting_approvals_tenant_id_idx" ON "lab_vetting_approvals"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_vetting_approvals_round_id_idx" ON "lab_vetting_approvals"("round_id");

-- AddForeignKey
ALTER TABLE "lab_vetting_rounds" ADD CONSTRAINT "lab_vetting_rounds_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_vetting_rounds" ADD CONSTRAINT "lab_vetting_rounds_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_vetting_rounds" ADD CONSTRAINT "lab_vetting_rounds_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "lab_project_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_vetting_rules" ADD CONSTRAINT "lab_vetting_rules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_vetting_rules" ADD CONSTRAINT "lab_vetting_rules_round_id_fkey" FOREIGN KEY ("round_id") REFERENCES "lab_vetting_rounds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_vetting_reviews" ADD CONSTRAINT "lab_vetting_reviews_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_vetting_reviews" ADD CONSTRAINT "lab_vetting_reviews_round_id_fkey" FOREIGN KEY ("round_id") REFERENCES "lab_vetting_rounds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_vetting_reviews" ADD CONSTRAINT "lab_vetting_reviews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_vetting_approvals" ADD CONSTRAINT "lab_vetting_approvals_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_vetting_approvals" ADD CONSTRAINT "lab_vetting_approvals_round_id_fkey" FOREIGN KEY ("round_id") REFERENCES "lab_vetting_rounds"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "lab_vetting_rounds" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_vetting_rounds" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_vetting_rounds_tenant" ON "lab_vetting_rounds"
  USING (tenant_id = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_vetting_rules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_vetting_rules" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_vetting_rules_tenant" ON "lab_vetting_rules"
  USING (tenant_id = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_vetting_reviews" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_vetting_reviews" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_vetting_reviews_tenant" ON "lab_vetting_reviews"
  USING (tenant_id = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_vetting_approvals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_vetting_approvals" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_vetting_approvals_tenant" ON "lab_vetting_approvals"
  USING (tenant_id = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

CREATE UNIQUE INDEX "lab_vetting_rounds_one_open" ON "lab_vetting_rounds" ("project_id") WHERE "status" = 'open';
CREATE UNIQUE INDEX "lab_vetting_rules_target" ON "lab_vetting_rules" ("round_id", "target_type", COALESCE("song_id", ''));
CREATE UNIQUE INDEX "lab_vetting_reviews_target_user" ON "lab_vetting_reviews" ("round_id", "target_type", COALESCE("song_id", ''), "user_id");
CREATE UNIQUE INDEX "lab_vetting_approvals_target" ON "lab_vetting_approvals" ("round_id", "target_type", COALESCE("song_id", ''));
