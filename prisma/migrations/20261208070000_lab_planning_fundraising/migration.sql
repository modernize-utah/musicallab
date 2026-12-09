-- CreateTable
CREATE TABLE "lab_skill_profiles" (
    "user_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "skills" TEXT[],
    "availability" TEXT NOT NULL DEFAULT '',
    "hourly_rate_cents" INTEGER,

    CONSTRAINT "lab_skill_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "lab_plans" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "summary" TEXT NOT NULL DEFAULT '',
    "cash_goal_cents" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lab_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_needs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "fulfillment" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "unit" TEXT NOT NULL DEFAULT '',
    "rate_cents" INTEGER NOT NULL DEFAULT 0,
    "counts_as_cash" BOOLEAN NOT NULL DEFAULT false,
    "provider_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_needs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_milestones" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "target_on" DATE,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_campaigns" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "goal_cents" INTEGER NOT NULL DEFAULT 0,
    "story" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'draft',
    "providers_confirmed" BOOLEAN NOT NULL DEFAULT false,
    "published_at" TIMESTAMP(3),

    CONSTRAINT "lab_campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_packages" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "campaign_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price_cents" INTEGER NOT NULL,
    "inventory" INTEGER NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "lab_packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_package_perks" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "package_id" TEXT NOT NULL,
    "perk_type" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "lab_package_perks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_contributions" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "campaign_id" TEXT NOT NULL,
    "package_id" TEXT NOT NULL,
    "user_id" TEXT,
    "amount_cents" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pledged',
    "zeffy_reference" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_contributions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lab_skill_profiles_tenant_id_idx" ON "lab_skill_profiles"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "lab_plans_project_id_key" ON "lab_plans"("project_id");

-- CreateIndex
CREATE INDEX "lab_plans_tenant_id_idx" ON "lab_plans"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_needs_tenant_id_idx" ON "lab_needs"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_needs_project_id_idx" ON "lab_needs"("project_id");

-- CreateIndex
CREATE INDEX "lab_milestones_tenant_id_idx" ON "lab_milestones"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_milestones_project_id_idx" ON "lab_milestones"("project_id");

-- CreateIndex
CREATE UNIQUE INDEX "lab_campaigns_project_id_key" ON "lab_campaigns"("project_id");

-- CreateIndex
CREATE INDEX "lab_campaigns_tenant_id_idx" ON "lab_campaigns"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_packages_tenant_id_idx" ON "lab_packages"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_packages_campaign_id_idx" ON "lab_packages"("campaign_id");

-- CreateIndex
CREATE INDEX "lab_package_perks_tenant_id_idx" ON "lab_package_perks"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "lab_package_perks_package_id_perk_type_key" ON "lab_package_perks"("package_id", "perk_type");

-- CreateIndex
CREATE INDEX "lab_contributions_tenant_id_idx" ON "lab_contributions"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_contributions_campaign_id_idx" ON "lab_contributions"("campaign_id");

-- AddForeignKey
ALTER TABLE "lab_skill_profiles" ADD CONSTRAINT "lab_skill_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_skill_profiles" ADD CONSTRAINT "lab_skill_profiles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_plans" ADD CONSTRAINT "lab_plans_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_plans" ADD CONSTRAINT "lab_plans_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_needs" ADD CONSTRAINT "lab_needs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_needs" ADD CONSTRAINT "lab_needs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_needs" ADD CONSTRAINT "lab_needs_provider_user_id_fkey" FOREIGN KEY ("provider_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_milestones" ADD CONSTRAINT "lab_milestones_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_milestones" ADD CONSTRAINT "lab_milestones_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_campaigns" ADD CONSTRAINT "lab_campaigns_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_campaigns" ADD CONSTRAINT "lab_campaigns_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_packages" ADD CONSTRAINT "lab_packages_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_packages" ADD CONSTRAINT "lab_packages_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "lab_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_package_perks" ADD CONSTRAINT "lab_package_perks_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_package_perks" ADD CONSTRAINT "lab_package_perks_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "lab_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_contributions" ADD CONSTRAINT "lab_contributions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_contributions" ADD CONSTRAINT "lab_contributions_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "lab_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_contributions" ADD CONSTRAINT "lab_contributions_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "lab_packages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_contributions" ADD CONSTRAINT "lab_contributions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "lab_skill_profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_skill_profiles" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_skill_profiles_isolation" ON "lab_skill_profiles"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_plans" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_plans" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_plans_isolation" ON "lab_plans"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_needs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_needs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_needs_isolation" ON "lab_needs"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_milestones" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_milestones" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_milestones_isolation" ON "lab_milestones"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_campaigns" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_campaigns" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_campaigns_isolation" ON "lab_campaigns"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_packages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_packages" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_packages_isolation" ON "lab_packages"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_package_perks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_package_perks" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_package_perks_isolation" ON "lab_package_perks"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


ALTER TABLE "lab_contributions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_contributions" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_contributions_isolation" ON "lab_contributions"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');


CREATE POLICY "lab_campaigns_public_published" ON "lab_campaigns"
  FOR SELECT
  USING (
    "status" = 'published'
    AND current_setting('app.public_campaign', true) = '1'
  );

CREATE POLICY "lab_packages_public_published" ON "lab_packages"
  FOR SELECT
  USING (
    current_setting('app.public_campaign', true) = '1'
    AND EXISTS (
      SELECT 1 FROM "lab_campaigns" c
      WHERE c.id = "lab_packages"."campaign_id"
        AND c.status = 'published'
    )
  );

CREATE POLICY "lab_package_perks_public_published" ON "lab_package_perks"
  FOR SELECT
  USING (
    current_setting('app.public_campaign', true) = '1'
    AND EXISTS (
      SELECT 1 FROM "lab_packages" p
      JOIN "lab_campaigns" c ON c.id = p.campaign_id
      WHERE p.id = "lab_package_perks"."package_id"
        AND c.status = 'published'
    )
  );

CREATE POLICY "lab_contributions_paid_totals" ON "lab_contributions"
  FOR SELECT
  USING (
    current_setting('app.public_campaign', true) = '1'
    AND "status" = 'paid'
    AND EXISTS (
      SELECT 1 FROM "lab_campaigns" c
      WHERE c.id = "lab_contributions"."campaign_id"
        AND c.status = 'published'
    )
  );
