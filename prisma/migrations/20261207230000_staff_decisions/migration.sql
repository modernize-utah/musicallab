-- Staff decisions stay on the platform tenant. There is no public read.

CREATE TABLE "staff_decisions" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "pitch_id" TEXT NOT NULL,
  "staff_user_id" TEXT NOT NULL,
  "score" INTEGER NOT NULL,
  "decision" TEXT NOT NULL,
  "tos_compliant" BOOLEAN NOT NULL,
  "comment" TEXT NOT NULL DEFAULT '',
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "staff_decisions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "staff_decisions_pitch_id_key" ON "staff_decisions"("pitch_id");
CREATE INDEX "staff_decisions_tenant_id_idx" ON "staff_decisions"("tenant_id");

ALTER TABLE "staff_decisions" ADD CONSTRAINT "staff_decisions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "staff_decisions" ADD CONSTRAINT "staff_decisions_pitch_id_fkey" FOREIGN KEY ("pitch_id") REFERENCES "pitches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "staff_decisions" ADD CONSTRAINT "staff_decisions_staff_user_id_fkey" FOREIGN KEY ("staff_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "staff_decisions" ADD CONSTRAINT "staff_decisions_score_check" CHECK ("score" >= 1 AND "score" <= 5);
ALTER TABLE "staff_decisions" ADD CONSTRAINT "staff_decisions_decision_check" CHECK ("decision" IN ('greenlit', 'rejected'));

ALTER TABLE "staff_decisions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "staff_decisions" FORCE ROW LEVEL SECURITY;

CREATE POLICY "staff_decisions_isolation" ON "staff_decisions"
  FOR ALL
  USING (
    "tenant_id" = current_setting('app.tenant_id', true)
    AND current_setting('app.tenant_id', true) <> ''
  )
  WITH CHECK (
    "tenant_id" = current_setting('app.tenant_id', true)
    AND current_setting('app.tenant_id', true) <> ''
  );

CREATE TABLE "staff_decision_events" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "pitch_id" TEXT NOT NULL,
  "staff_user_id" TEXT NOT NULL,
  "score" INTEGER NOT NULL,
  "decision" TEXT NOT NULL,
  "tos_compliant" BOOLEAN NOT NULL,
  "comment" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "staff_decision_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "staff_decision_events_tenant_id_idx" ON "staff_decision_events"("tenant_id");
CREATE INDEX "staff_decision_events_pitch_id_idx" ON "staff_decision_events"("pitch_id");

ALTER TABLE "staff_decision_events" ADD CONSTRAINT "staff_decision_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "staff_decision_events" ADD CONSTRAINT "staff_decision_events_pitch_id_fkey" FOREIGN KEY ("pitch_id") REFERENCES "pitches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "staff_decision_events" ADD CONSTRAINT "staff_decision_events_staff_user_id_fkey" FOREIGN KEY ("staff_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "staff_decision_events" ADD CONSTRAINT "staff_decision_events_score_check" CHECK ("score" >= 1 AND "score" <= 5);
ALTER TABLE "staff_decision_events" ADD CONSTRAINT "staff_decision_events_decision_check" CHECK ("decision" IN ('greenlit', 'rejected'));

ALTER TABLE "staff_decision_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "staff_decision_events" FORCE ROW LEVEL SECURITY;

CREATE POLICY "staff_decision_events_isolation" ON "staff_decision_events"
  FOR ALL
  USING (
    "tenant_id" = current_setting('app.tenant_id', true)
    AND current_setting('app.tenant_id', true) <> ''
  )
  WITH CHECK (
    "tenant_id" = current_setting('app.tenant_id', true)
    AND current_setting('app.tenant_id', true) <> ''
  );
