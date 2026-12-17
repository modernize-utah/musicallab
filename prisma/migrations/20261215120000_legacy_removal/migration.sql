-- Legacy community projects, casting needs, proposals, messages, guardian links, and community invites.
-- Lab projects and producer tables stay. file_assets stays without the unused foreign columns.

DROP POLICY IF EXISTS "file_assets_public" ON "file_assets";

CREATE POLICY "file_assets_public" ON "file_assets"
  FOR SELECT
  USING (
    "id" = current_setting('app.asset_id', true)
    AND current_setting('app.asset_id', true) <> ''
  );

ALTER TABLE "file_assets" DROP COLUMN IF EXISTS "project_id";
ALTER TABLE "file_assets" DROP COLUMN IF EXISTS "proposal_id";

DROP TABLE IF EXISTS "message_recipients" CASCADE;
DROP TABLE IF EXISTS "proposal_availability" CASCADE;
DROP TABLE IF EXISTS "page_needs" CASCADE;
DROP TABLE IF EXISTS "need_events" CASCADE;
DROP TABLE IF EXISTS "volunteer_proposals" CASCADE;
DROP TABLE IF EXISTS "project_messages" CASCADE;
DROP TABLE IF EXISTS "project_needs" CASCADE;
DROP TABLE IF EXISTS "project_events" CASCADE;
DROP TABLE IF EXISTS "project_pages" CASCADE;
DROP TABLE IF EXISTS "project_links" CASCADE;
DROP TABLE IF EXISTS "project_memberships" CASCADE;
DROP TABLE IF EXISTS "projects" CASCADE;
DROP TABLE IF EXISTS "guardian_links" CASCADE;
DROP TABLE IF EXISTS "community_invites" CASCADE;
