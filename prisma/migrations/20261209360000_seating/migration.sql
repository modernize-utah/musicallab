CREATE TABLE "prod_charts" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    CONSTRAINT "prod_charts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_seats" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "chart_id" TEXT NOT NULL,
    "section" TEXT NOT NULL DEFAULT '',
    "row" TEXT NOT NULL DEFAULT '',
    "label" TEXT NOT NULL,
    CONSTRAINT "prod_seats_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "prod_offers" ADD COLUMN "chart_id" TEXT;
ALTER TABLE "prod_orders" ADD COLUMN "group_token_hash" TEXT NOT NULL DEFAULT '';
ALTER TABLE "prod_tickets" ADD COLUMN "seat_id" TEXT;
ALTER TABLE "prod_tickets" ADD COLUMN "assignee_name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "prod_tickets" ADD COLUMN "assignee_email" TEXT NOT NULL DEFAULT '';
ALTER TABLE "prod_tickets" ADD COLUMN "check_in_token_hash" TEXT NOT NULL DEFAULT '';
ALTER TABLE "prod_tickets" ADD COLUMN "checked_in_at" TIMESTAMP(3);

CREATE UNIQUE INDEX "prod_seats_chart_id_label_key" ON "prod_seats"("chart_id", "label");
CREATE INDEX "prod_charts_tenant_id_idx" ON "prod_charts"("tenant_id");
CREATE INDEX "prod_charts_license_id_idx" ON "prod_charts"("license_id");
CREATE INDEX "prod_seats_tenant_id_idx" ON "prod_seats"("tenant_id");

ALTER TABLE "prod_charts" ADD CONSTRAINT "prod_charts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_charts" ADD CONSTRAINT "prod_charts_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_seats" ADD CONSTRAINT "prod_seats_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_seats" ADD CONSTRAINT "prod_seats_chart_id_fkey" FOREIGN KEY ("chart_id") REFERENCES "prod_charts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_offers" ADD CONSTRAINT "prod_offers_chart_id_fkey" FOREIGN KEY ("chart_id") REFERENCES "prod_charts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "prod_tickets" ADD CONSTRAINT "prod_tickets_seat_id_fkey" FOREIGN KEY ("seat_id") REFERENCES "prod_seats"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "prod_charts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_charts" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_charts_isolation" ON "prod_charts" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_seats" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_seats" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_seats_isolation" ON "prod_seats" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
CREATE POLICY "prod_tickets_check_in" ON "prod_tickets" FOR SELECT USING ("check_in_token_hash" = current_setting('app.check_in_token_hash', true) AND current_setting('app.check_in_token_hash', true) <> '');
CREATE POLICY "prod_orders_group_check_in" ON "prod_orders" FOR SELECT USING ("group_token_hash" = current_setting('app.check_in_token_hash', true) AND current_setting('app.check_in_token_hash', true) <> '');
