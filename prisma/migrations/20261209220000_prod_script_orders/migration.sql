-- CreateTable
CREATE TABLE "prod_script_orders" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price_cents" INTEGER NOT NULL,
    "recipient_name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "vendor" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prod_script_orders_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "prod_script_orders_tenant_id_idx" ON "prod_script_orders"("tenant_id");
CREATE INDEX "prod_script_orders_license_id_idx" ON "prod_script_orders"("license_id");

ALTER TABLE "prod_script_orders" ADD CONSTRAINT "prod_script_orders_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_script_orders" ADD CONSTRAINT "prod_script_orders_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "prod_script_orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_script_orders" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_script_orders_isolation" ON "prod_script_orders" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
