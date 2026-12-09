CREATE TABLE "prod_offers" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "event_id" TEXT,
    "name" TEXT NOT NULL,
    "price_cents" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prod_offers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_referral_codes" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prod_referral_codes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_discount_codes" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "amount_cents" INTEGER,
    "percent" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prod_discount_codes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_orders" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "license_id" TEXT NOT NULL,
    "buyer_user_id" TEXT,
    "referral_code_id" TEXT,
    "discount_code_id" TEXT,
    "subtotal_cents" INTEGER NOT NULL,
    "discount_cents" INTEGER NOT NULL,
    "total_cents" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "zeffy_reference" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prod_orders_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prod_tickets" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "offer_id" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prod_tickets_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "prod_offers_tenant_id_idx" ON "prod_offers"("tenant_id");
CREATE INDEX "prod_offers_license_id_idx" ON "prod_offers"("license_id");
CREATE UNIQUE INDEX "prod_referral_codes_license_id_code_key" ON "prod_referral_codes"("license_id", "code");
CREATE INDEX "prod_referral_codes_tenant_id_idx" ON "prod_referral_codes"("tenant_id");
CREATE UNIQUE INDEX "prod_discount_codes_license_id_code_key" ON "prod_discount_codes"("license_id", "code");
ALTER TABLE "prod_discount_codes" ADD CONSTRAINT "prod_discount_codes_one_kind" CHECK ("amount_cents" IS NULL OR "percent" IS NULL);
CREATE INDEX "prod_discount_codes_tenant_id_idx" ON "prod_discount_codes"("tenant_id");
CREATE INDEX "prod_orders_tenant_id_idx" ON "prod_orders"("tenant_id");
CREATE INDEX "prod_orders_license_id_idx" ON "prod_orders"("license_id");
CREATE INDEX "prod_tickets_tenant_id_idx" ON "prod_tickets"("tenant_id");
CREATE INDEX "prod_tickets_order_id_idx" ON "prod_tickets"("order_id");

ALTER TABLE "prod_offers" ADD CONSTRAINT "prod_offers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_offers" ADD CONSTRAINT "prod_offers_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_offers" ADD CONSTRAINT "prod_offers_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "prod_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "prod_referral_codes" ADD CONSTRAINT "prod_referral_codes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_referral_codes" ADD CONSTRAINT "prod_referral_codes_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_discount_codes" ADD CONSTRAINT "prod_discount_codes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_discount_codes" ADD CONSTRAINT "prod_discount_codes_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_orders" ADD CONSTRAINT "prod_orders_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_orders" ADD CONSTRAINT "prod_orders_license_id_fkey" FOREIGN KEY ("license_id") REFERENCES "lab_licenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_orders" ADD CONSTRAINT "prod_orders_referral_code_id_fkey" FOREIGN KEY ("referral_code_id") REFERENCES "prod_referral_codes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "prod_orders" ADD CONSTRAINT "prod_orders_discount_code_id_fkey" FOREIGN KEY ("discount_code_id") REFERENCES "prod_discount_codes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "prod_tickets" ADD CONSTRAINT "prod_tickets_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_tickets" ADD CONSTRAINT "prod_tickets_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "prod_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prod_tickets" ADD CONSTRAINT "prod_tickets_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "prod_offers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "prod_offers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_offers" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_offers_isolation" ON "prod_offers" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_referral_codes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_referral_codes" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_referral_codes_isolation" ON "prod_referral_codes" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_discount_codes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_discount_codes" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_discount_codes_isolation" ON "prod_discount_codes" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_orders" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_orders_isolation" ON "prod_orders" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
ALTER TABLE "prod_tickets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prod_tickets" FORCE ROW LEVEL SECURITY;
CREATE POLICY "prod_tickets_isolation" ON "prod_tickets" FOR ALL USING ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '') WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true) AND current_setting('app.tenant_id', true) <> '');
