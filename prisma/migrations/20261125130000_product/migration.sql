-- Communities are tenants. People sign in through Auth.js. Clerk organization ids are removed.

DROP POLICY IF EXISTS "tenants_isolation" ON "tenants";
DROP INDEX IF EXISTS "tenants_clerk_organization_id_key";
ALTER TABLE "tenants" DROP COLUMN IF EXISTS "clerk_organization_id";
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "description" TEXT NOT NULL DEFAULT '';

CREATE POLICY "tenants_isolation" ON "tenants"
  FOR ALL
  USING (
    "id" = current_setting('app.tenant_id', true)
    OR (
      "slug" = current_setting('app.tenant_slug', true)
      AND current_setting('app.tenant_slug', true) <> ''
    )
  )
  WITH CHECK ("id" = current_setting('app.tenant_id', true));

CREATE TABLE "users" (
  "id" TEXT NOT NULL,
  "name" TEXT,
  "email" TEXT,
  "email_verified" TIMESTAMP(3),
  "image" TEXT,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

CREATE TABLE "accounts" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "provider_account_id" TEXT NOT NULL,
  "refresh_token" TEXT,
  "access_token" TEXT,
  "expires_at" INTEGER,
  "token_type" TEXT,
  "scope" TEXT,
  "id_token" TEXT,
  "session_state" TEXT,
  CONSTRAINT "accounts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "accounts_provider_provider_account_id_key" ON "accounts"("provider", "provider_account_id");

CREATE TABLE "sessions" (
  "id" TEXT NOT NULL,
  "session_token" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "expires" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "sessions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "sessions_session_token_key" ON "sessions"("session_token");

CREATE TABLE "verification_tokens" (
  "identifier" TEXT NOT NULL,
  "token" TEXT NOT NULL,
  "expires" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "verification_tokens_pkey" PRIMARY KEY ("identifier", "token")
);

CREATE TABLE "user_profiles" (
  "user_id" TEXT NOT NULL,
  "display_name" TEXT NOT NULL DEFAULT '',
  "birth_date" DATE,
  "phone" TEXT NOT NULL DEFAULT '',
  "email_opt_in" BOOLEAN NOT NULL DEFAULT false,
  "sms_opt_in" BOOLEAN NOT NULL DEFAULT false,
  "active_tenant_id" TEXT,
  CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("user_id"),
  CONSTRAINT "user_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "guardian_links" (
  "id" TEXT NOT NULL,
  "student_user_id" TEXT NOT NULL,
  "guardian_email" TEXT NOT NULL,
  "guardian_user_id" TEXT,
  "status" TEXT NOT NULL DEFAULT 'invited',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "guardian_links_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "guardian_links_student_user_id_guardian_email_key" ON "guardian_links"("student_user_id", "guardian_email");
CREATE INDEX "guardian_links_guardian_email_idx" ON "guardian_links"("guardian_email");

ALTER TABLE "memberships"
  ADD CONSTRAINT "memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "memberships_user_id_idx" ON "memberships"("user_id");

CREATE POLICY "memberships_own_select" ON "memberships"
  FOR SELECT
  USING (
    "user_id" = current_setting('app.user_id', true)
    AND current_setting('app.user_id', true) <> ''
  );

CREATE TABLE "organizations" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "organizations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "organizations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "organizations_tenant_id_slug_key" ON "organizations"("tenant_id", "slug");
CREATE INDEX "organizations_tenant_id_idx" ON "organizations"("tenant_id");

CREATE TABLE "role_assignments" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "organization_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "role_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "role_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "role_assignments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "role_assignments_tenant_id_idx" ON "role_assignments"("tenant_id");
CREATE INDEX "role_assignments_user_id_idx" ON "role_assignments"("user_id");
CREATE UNIQUE INDEX "role_assignments_community_key" ON "role_assignments"("tenant_id", "user_id", "role") WHERE "organization_id" IS NULL;
CREATE UNIQUE INDEX "role_assignments_organization_key" ON "role_assignments"("tenant_id", "user_id", "role", "organization_id") WHERE "organization_id" IS NOT NULL;

CREATE TABLE "community_invites" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "token_hash" TEXT NOT NULL,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "accepted_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "community_invites_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "community_invites_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "community_invites_token_hash_key" ON "community_invites"("token_hash");
CREATE INDEX "community_invites_tenant_id_idx" ON "community_invites"("tenant_id");

CREATE TABLE "projects" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "organization_id" TEXT,
  "title" TEXT NOT NULL,
  "summary" TEXT NOT NULL DEFAULT '',
  "slug" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'draft',
  "visibility" TEXT NOT NULL DEFAULT 'unlisted',
  "public_token" TEXT NOT NULL,
  "created_by" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "projects_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "projects_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "projects_slug_key" ON "projects"("slug");
CREATE UNIQUE INDEX "projects_public_token_key" ON "projects"("public_token");
CREATE INDEX "projects_tenant_id_idx" ON "projects"("tenant_id");
CREATE INDEX "projects_status_visibility_idx" ON "projects"("status", "visibility");

CREATE TABLE "project_memberships" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "project_memberships_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "project_memberships_project_id_user_id_role_key" ON "project_memberships"("project_id", "user_id", "role");
CREATE INDEX "project_memberships_tenant_id_idx" ON "project_memberships"("tenant_id");

ALTER TABLE "file_assets" ADD COLUMN IF NOT EXISTS "project_id" TEXT;
ALTER TABLE "file_assets" ADD COLUMN IF NOT EXISTS "proposal_id" TEXT;
ALTER TABLE "file_assets" ADD COLUMN IF NOT EXISTS "label" TEXT NOT NULL DEFAULT '';
ALTER TABLE "file_assets" ADD COLUMN IF NOT EXISTS "uploaded_by" TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS "file_assets_project_id_idx" ON "file_assets"("project_id");

CREATE TABLE "project_links" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "proposal_id" TEXT,
  "url" TEXT NOT NULL,
  "label" TEXT NOT NULL DEFAULT '',
  "embeddable" BOOLEAN NOT NULL DEFAULT false,
  "provider" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "project_links_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "project_links_tenant_id_idx" ON "project_links"("tenant_id");
CREATE INDEX "project_links_project_id_idx" ON "project_links"("project_id");

CREATE TABLE "project_pages" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "doc" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'draft',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "project_pages_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "project_pages_project_id_slug_key" ON "project_pages"("project_id", "slug");
CREATE INDEX "project_pages_tenant_id_idx" ON "project_pages"("tenant_id");

CREATE TABLE "project_events" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "starts_at" TIMESTAMP(3) NOT NULL,
  "ends_at" TIMESTAMP(3) NOT NULL,
  "location" TEXT NOT NULL DEFAULT '',
  "kind" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "project_events_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "project_events_tenant_id_idx" ON "project_events"("tenant_id");
CREATE INDEX "project_events_project_id_idx" ON "project_events"("project_id");

CREATE TABLE "project_needs" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "capacity" INTEGER,
  "vocal_range" TEXT NOT NULL DEFAULT '',
  "gender" TEXT NOT NULL DEFAULT '',
  "min_age" INTEGER,
  "max_age" INTEGER,
  "skills" TEXT NOT NULL DEFAULT '',
  "ready" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "project_needs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "project_needs_tenant_id_idx" ON "project_needs"("tenant_id");
CREATE INDEX "project_needs_project_id_idx" ON "project_needs"("project_id");

CREATE TABLE "need_events" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "need_id" TEXT NOT NULL,
  "event_id" TEXT NOT NULL,
  CONSTRAINT "need_events_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "need_events_need_id_event_id_key" ON "need_events"("need_id", "event_id");
CREATE INDEX "need_events_tenant_id_idx" ON "need_events"("tenant_id");

CREATE TABLE "page_needs" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "page_id" TEXT NOT NULL,
  "need_id" TEXT NOT NULL,
  "position" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "page_needs_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "page_needs_page_id_need_id_key" ON "page_needs"("page_id", "need_id");
CREATE INDEX "page_needs_tenant_id_idx" ON "page_needs"("tenant_id");

CREATE TABLE "volunteer_proposals" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "need_id" TEXT NOT NULL,
  "applicant_id" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "vocal_range" TEXT NOT NULL DEFAULT '',
  "gender" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT 'submitted',
  "decision_comment" TEXT NOT NULL DEFAULT '',
  "guardian_email" TEXT NOT NULL DEFAULT '',
  "guardian_status" TEXT NOT NULL DEFAULT 'not_required',
  "created_by_id" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "volunteer_proposals_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "volunteer_proposals_tenant_id_idx" ON "volunteer_proposals"("tenant_id");
CREATE INDEX "volunteer_proposals_applicant_id_idx" ON "volunteer_proposals"("applicant_id");
CREATE INDEX "volunteer_proposals_need_id_idx" ON "volunteer_proposals"("need_id");
CREATE INDEX "volunteer_proposals_guardian_email_idx" ON "volunteer_proposals"("guardian_email");

CREATE TABLE "proposal_availability" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "proposal_id" TEXT NOT NULL,
  "applicant_id" TEXT NOT NULL,
  "event_id" TEXT NOT NULL,
  "can_attend" BOOLEAN NOT NULL,
  CONSTRAINT "proposal_availability_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "proposal_availability_proposal_id_event_id_key" ON "proposal_availability"("proposal_id", "event_id");
CREATE INDEX "proposal_availability_tenant_id_idx" ON "proposal_availability"("tenant_id");

CREATE TABLE "project_messages" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "author_id" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "project_messages_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "project_messages_tenant_id_idx" ON "project_messages"("tenant_id");
CREATE INDEX "project_messages_project_id_idx" ON "project_messages"("project_id");

CREATE TABLE "message_recipients" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "message_id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "author_id" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "read_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "message_recipients_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "message_recipients_tenant_id_idx" ON "message_recipients"("tenant_id");
CREATE INDEX "message_recipients_user_id_idx" ON "message_recipients"("user_id");

ALTER TABLE "user_profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_profiles" FORCE ROW LEVEL SECURITY;
ALTER TABLE "guardian_links" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "guardian_links" FORCE ROW LEVEL SECURITY;
ALTER TABLE "organizations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "organizations" FORCE ROW LEVEL SECURITY;
ALTER TABLE "role_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "role_assignments" FORCE ROW LEVEL SECURITY;
ALTER TABLE "community_invites" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "community_invites" FORCE ROW LEVEL SECURITY;
ALTER TABLE "projects" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "projects" FORCE ROW LEVEL SECURITY;
ALTER TABLE "project_memberships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "project_memberships" FORCE ROW LEVEL SECURITY;
ALTER TABLE "project_links" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "project_links" FORCE ROW LEVEL SECURITY;
ALTER TABLE "project_pages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "project_pages" FORCE ROW LEVEL SECURITY;
ALTER TABLE "project_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "project_events" FORCE ROW LEVEL SECURITY;
ALTER TABLE "project_needs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "project_needs" FORCE ROW LEVEL SECURITY;
ALTER TABLE "need_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "need_events" FORCE ROW LEVEL SECURITY;
ALTER TABLE "page_needs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "page_needs" FORCE ROW LEVEL SECURITY;
ALTER TABLE "volunteer_proposals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "volunteer_proposals" FORCE ROW LEVEL SECURITY;
ALTER TABLE "proposal_availability" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "proposal_availability" FORCE ROW LEVEL SECURITY;
ALTER TABLE "project_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "project_messages" FORCE ROW LEVEL SECURITY;
ALTER TABLE "message_recipients" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "message_recipients" FORCE ROW LEVEL SECURITY;

CREATE POLICY "user_profiles_own" ON "user_profiles"
  FOR ALL
  USING (
    "user_id" = current_setting('app.user_id', true)
    AND current_setting('app.user_id', true) <> ''
  )
  WITH CHECK (
    "user_id" = current_setting('app.user_id', true)
    AND current_setting('app.user_id', true) <> ''
  );

CREATE POLICY "guardian_links_own" ON "guardian_links"
  FOR ALL
  USING (
    "student_user_id" = current_setting('app.user_id', true)
    OR "guardian_user_id" = current_setting('app.user_id', true)
  )
  WITH CHECK (
    "student_user_id" = current_setting('app.user_id', true)
    OR "guardian_user_id" = current_setting('app.user_id', true)
  );

CREATE POLICY "role_assignments_own_select" ON "role_assignments"
  FOR SELECT
  USING (
    "user_id" = current_setting('app.user_id', true)
    AND current_setting('app.user_id', true) <> ''
  );

CREATE POLICY "community_invites_token" ON "community_invites"
  FOR SELECT
  USING (
    "token_hash" = current_setting('app.invite_hash', true)
    AND current_setting('app.invite_hash', true) <> ''
  );

CREATE POLICY "projects_public_listed" ON "projects"
  FOR SELECT
  USING (
    current_setting('app.public_access', true) = 'listed'
    AND "status" = 'published'
    AND "visibility" = 'listed'
  );

CREATE POLICY "projects_public_token" ON "projects"
  FOR SELECT
  USING (
    current_setting('app.public_token', true) <> ''
    AND "public_token" = current_setting('app.public_token', true)
    AND "status" = 'published'
    AND "visibility" = 'unlisted'
  );

CREATE POLICY "file_assets_public" ON "file_assets"
  FOR SELECT
  USING (
    "id" = current_setting('app.asset_id', true)
    AND current_setting('app.asset_id', true) <> ''
    AND "proposal_id" IS NULL
    AND EXISTS (
      SELECT 1 FROM "projects" p
      WHERE p.id = "file_assets"."project_id"
        AND p.status = 'published'
    )
  );

CREATE POLICY "proposals_applicant_select" ON "volunteer_proposals"
  FOR SELECT
  USING (
    "applicant_id" = current_setting('app.user_id', true)
    AND current_setting('app.user_id', true) <> ''
  );

CREATE POLICY "proposals_applicant_insert" ON "volunteer_proposals"
  FOR INSERT
  WITH CHECK (
    "applicant_id" = current_setting('app.user_id', true)
    AND current_setting('app.user_id', true) <> ''
    AND "source" = 'application'
    AND "status" = 'submitted'
  );

CREATE POLICY "proposals_applicant_update" ON "volunteer_proposals"
  FOR UPDATE
  USING (
    "applicant_id" = current_setting('app.user_id', true)
    AND current_setting('app.user_id', true) <> ''
  )
  WITH CHECK (
    "applicant_id" = current_setting('app.user_id', true)
    AND "status" IN ('submitted', 'withdrawn')
  );

CREATE POLICY "proposals_guardian_select" ON "volunteer_proposals"
  FOR SELECT
  USING (
    "guardian_email" <> ''
    AND "guardian_email" = current_setting('app.user_email', true)
    AND current_setting('app.user_email', true) <> ''
  );

CREATE POLICY "proposals_guardian_update" ON "volunteer_proposals"
  FOR UPDATE
  USING (
    "guardian_email" = current_setting('app.user_email', true)
    AND current_setting('app.user_email', true) <> ''
    AND "guardian_status" = 'pending'
  )
  WITH CHECK (
    "guardian_email" = current_setting('app.user_email', true)
    AND "guardian_status" IN ('approved', 'declined')
    AND "status" = 'submitted'
  );

CREATE POLICY "message_recipients_own" ON "message_recipients"
  FOR SELECT
  USING (
    "user_id" = current_setting('app.user_id', true)
    AND current_setting('app.user_id', true) <> ''
  );

CREATE POLICY "message_recipients_own_update" ON "message_recipients"
  FOR UPDATE
  USING (
    "user_id" = current_setting('app.user_id', true)
    AND current_setting('app.user_id', true) <> ''
  )
  WITH CHECK (
    "user_id" = current_setting('app.user_id', true)
    AND current_setting('app.user_id', true) <> ''
  );

-- Tenant isolation. Policies are permissive and OR with the public and user policies above.
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'organizations',
    'role_assignments',
    'community_invites',
    'projects',
    'project_memberships',
    'project_links',
    'project_pages',
    'project_events',
    'project_needs',
    'need_events',
    'page_needs',
    'volunteer_proposals',
    'proposal_availability',
    'project_messages',
    'message_recipients'
  ]
  LOOP
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL USING ("tenant_id" = current_setting(''app.tenant_id'', true) AND current_setting(''app.tenant_id'', true) <> '''') WITH CHECK ("tenant_id" = current_setting(''app.tenant_id'', true) AND current_setting(''app.tenant_id'', true) <> '''')',
      table_name || '_isolation',
      table_name
    );
  END LOOP;
END $$;

-- Public project children are readable only after the service has checked listed or token access.
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'project_events',
    'project_needs',
    'need_events',
    'page_needs'
  ]
  LOOP
    EXECUTE format($policy$
      CREATE POLICY %I ON %I FOR SELECT USING (
        "project_id" = current_setting('app.public_project_id', true)
        AND current_setting('app.public_project_id', true) <> ''
        AND EXISTS (
          SELECT 1 FROM "projects" p
          WHERE p.id = %I.project_id
            AND p.status = 'published'
            AND (
              (current_setting('app.public_access', true) = 'listed' AND p.visibility = 'listed')
              OR (
                current_setting('app.public_token', true) <> ''
                AND p.public_token = current_setting('app.public_token', true)
                AND p.visibility = 'unlisted'
              )
            )
        )
      )
    $policy$, table_name || '_public', table_name, table_name);
  END LOOP;
END $$;

CREATE POLICY "project_pages_public" ON "project_pages"
  FOR SELECT
  USING (
    "status" = 'published'
    AND "project_id" = current_setting('app.public_project_id', true)
    AND current_setting('app.public_project_id', true) <> ''
    AND EXISTS (
      SELECT 1 FROM "projects" p
      WHERE p.id = "project_pages"."project_id"
        AND p.status = 'published'
        AND (
          (current_setting('app.public_access', true) = 'listed' AND p.visibility = 'listed')
          OR (
            current_setting('app.public_token', true) <> ''
            AND p.public_token = current_setting('app.public_token', true)
            AND p.visibility = 'unlisted'
          )
        )
    )
  );

CREATE POLICY "project_links_public" ON "project_links"
  FOR SELECT
  USING (
    "proposal_id" IS NULL
    AND "project_id" = current_setting('app.public_project_id', true)
    AND current_setting('app.public_project_id', true) <> ''
    AND EXISTS (
      SELECT 1 FROM "projects" p
      WHERE p.id = "project_links"."project_id"
        AND p.status = 'published'
        AND (
          (current_setting('app.public_access', true) = 'listed' AND p.visibility = 'listed')
          OR (
            current_setting('app.public_token', true) <> ''
            AND p.public_token = current_setting('app.public_token', true)
            AND p.visibility = 'unlisted'
          )
        )
    )
  );

