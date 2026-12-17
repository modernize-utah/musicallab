ALTER TABLE "lab_licenses" ADD COLUMN "zeffy_reference" TEXT NOT NULL DEFAULT '';

CREATE TABLE "payment_events" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "local_id" TEXT NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payment_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "payment_events_reference_key" ON "payment_events"("reference");
CREATE INDEX "payment_events_tenant_id_idx" ON "payment_events"("tenant_id");

ALTER TABLE "payment_events" ADD CONSTRAINT "payment_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "payment_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payment_events" FORCE ROW LEVEL SECURITY;
CREATE POLICY "payment_events_isolation" ON "payment_events" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
CREATE POLICY "payment_events_by_reference" ON "payment_events" FOR SELECT USING ("reference" = current_setting('app.zeffy_reference', true) AND current_setting('app.zeffy_reference', true) <> '');

CREATE POLICY "lab_contributions_payment_id" ON "lab_contributions" FOR SELECT USING ("id" = current_setting('app.payment_local_id', true) AND current_setting('app.payment_local_id', true) <> '');
CREATE POLICY "lab_contributions_zeffy_reference" ON "lab_contributions" FOR SELECT USING ("zeffy_reference" = current_setting('app.zeffy_reference', true) AND current_setting('app.zeffy_reference', true) <> '');
CREATE POLICY "lab_licenses_payment_id" ON "lab_licenses" FOR SELECT USING ("id" = current_setting('app.payment_local_id', true) AND current_setting('app.payment_local_id', true) <> '');
CREATE POLICY "lab_licenses_zeffy_reference" ON "lab_licenses" FOR SELECT USING ("zeffy_reference" = current_setting('app.zeffy_reference', true) AND current_setting('app.zeffy_reference', true) <> '');
CREATE POLICY "prod_orders_payment_id" ON "prod_orders" FOR SELECT USING ("id" = current_setting('app.payment_local_id', true) AND current_setting('app.payment_local_id', true) <> '');
CREATE POLICY "prod_orders_zeffy_reference" ON "prod_orders" FOR SELECT USING ("zeffy_reference" = current_setting('app.zeffy_reference', true) AND current_setting('app.zeffy_reference', true) <> '');
