-- CreateEnum
CREATE TYPE "LabProjectRoleName" AS ENUM ('owner', 'project_manager', 'collaborator', 'voter', 'commenter', 'service_provider');

-- CreateEnum
CREATE TYPE "LabInviteRole" AS ENUM ('collaborator', 'voter', 'commenter');

-- CreateTable
CREATE TABLE "lab_projects" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "pitch_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "workflow_phase" TEXT NOT NULL DEFAULT 'planning',
    "catalog_status" TEXT NOT NULL DEFAULT 'in_development',
    "public_available" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_project_roles" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" "LabProjectRoleName" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_project_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_project_invites" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "LabInviteRole" NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "accepted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_project_invites_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "lab_projects_pitch_id_key" ON "lab_projects"("pitch_id");

-- CreateIndex
CREATE UNIQUE INDEX "lab_projects_slug_key" ON "lab_projects"("slug");

-- CreateIndex
CREATE INDEX "lab_projects_tenant_id_idx" ON "lab_projects"("tenant_id");

-- CreateIndex
CREATE INDEX "lab_project_roles_tenant_id_idx" ON "lab_project_roles"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "lab_project_roles_project_id_user_id_role_key" ON "lab_project_roles"("project_id", "user_id", "role");

-- CreateIndex
CREATE UNIQUE INDEX "lab_project_invites_token_hash_key" ON "lab_project_invites"("token_hash");

-- CreateIndex
CREATE INDEX "lab_project_invites_tenant_id_idx" ON "lab_project_invites"("tenant_id");

-- AddForeignKey
ALTER TABLE "lab_projects" ADD CONSTRAINT "lab_projects_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_projects" ADD CONSTRAINT "lab_projects_pitch_id_fkey" FOREIGN KEY ("pitch_id") REFERENCES "pitches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_project_roles" ADD CONSTRAINT "lab_project_roles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_project_roles" ADD CONSTRAINT "lab_project_roles_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_project_roles" ADD CONSTRAINT "lab_project_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_project_invites" ADD CONSTRAINT "lab_project_invites_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_project_invites" ADD CONSTRAINT "lab_project_invites_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "lab_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Prisma cannot model row level security. These policies match the other tenant tables.

ALTER TABLE "lab_projects" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_projects" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_projects_isolation" ON "lab_projects"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "lab_project_roles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_project_roles" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_project_roles_isolation" ON "lab_project_roles"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');

ALTER TABLE "lab_project_invites" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lab_project_invites" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lab_project_invites_isolation" ON "lab_project_invites"
  FOR ALL
  USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '')
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
