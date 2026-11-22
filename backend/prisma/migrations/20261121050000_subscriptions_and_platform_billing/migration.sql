-- ==============================================================================
-- Migration: 20261121050000_subscriptions_and_platform_billing
-- Description: Platform-level multi-tenant SaaS subscription billing engine.
--              Includes subscription plans, plan versions, tenant subscriptions,
--              usage metering, gap-free sequential invoices, invoice lines,
--              payments, append-only billing ledger, maker-checker refund requests,
--              forced Row Level Security (RLS), and least-privilege GRANTs.
-- ==============================================================================

-- 1. Create Enums
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'SubscriptionStatus') THEN
    CREATE TYPE "SubscriptionStatus" AS ENUM ('TRIAL', 'ACTIVE', 'PAST_DUE', 'SUSPENDED', 'CANCELLED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'SubscriptionBillingCycle') THEN
    CREATE TYPE "SubscriptionBillingCycle" AS ENUM ('MONTHLY', 'ANNUAL');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'DunningStage') THEN
    CREATE TYPE "DunningStage" AS ENUM ('NONE', 'WARNING', 'RESTRICTED', 'SUSPENDED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PlatformInvoiceStatus') THEN
    CREATE TYPE "PlatformInvoiceStatus" AS ENUM ('DRAFT', 'ISSUED', 'PAID', 'PAST_DUE', 'VOID', 'CREDITED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PlatformInvoiceLineType') THEN
    CREATE TYPE "PlatformInvoiceLineType" AS ENUM (
      'PLAN_BASE', 'STUDENT_METERED', 'ANNUAL_DISCOUNT', 'SETUP_FEE', 'SMS_ADDON', 'HARDWARE_ADDON', 'CREDIT_ADJUSTMENT', 'TAX'
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PlatformPaymentMethod') THEN
    CREATE TYPE "PlatformPaymentMethod" AS ENUM (
      'ONLINE_BKASH', 'ONLINE_NAGAD', 'ONLINE_CARD', 'MANUAL_BANK_TRANSFER', 'MANUAL_BKASH'
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PlatformPaymentStatus') THEN
    CREATE TYPE "PlatformPaymentStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'REJECTED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PlatformPaymentApprovalStatus') THEN
    CREATE TYPE "PlatformPaymentApprovalStatus" AS ENUM ('AUTO_APPROVED', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PlatformLedgerEntryType') THEN
    CREATE TYPE "PlatformLedgerEntryType" AS ENUM (
      'INVOICE_ISSUED', 'PAYMENT_RECEIVED', 'CREDIT_NOTE', 'REFUND_ISSUED', 'ADJUSTMENT'
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'RefundApprovalStatus') THEN
    CREATE TYPE "RefundApprovalStatus" AS ENUM ('PENDING_CHECKER', 'APPROVED', 'REJECTED');
  END IF;
END $$;

-- 2. Create Master Tables

-- 295. Platform Master Table: subscription_plans
CREATE TABLE IF NOT EXISTS "subscription_plans" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tier" "PlanTier" NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "name_bn" VARCHAR(100) NOT NULL,
  "description" TEXT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "subscription_plans_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "subscription_plans_tier_key" UNIQUE ("tier")
);

-- 296. Platform Master Table: subscription_plan_versions
CREATE TABLE IF NOT EXISTS "subscription_plan_versions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "plan_id" UUID NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "per_student_monthly_poisha" INTEGER NOT NULL,
  "minimum_monthly_fee_poisha" INTEGER NOT NULL,
  "included_modules" JSONB NOT NULL,
  "annual_discount_basis_points" INTEGER NOT NULL DEFAULT 1500,
  "one_time_setup_fee_poisha" INTEGER NOT NULL DEFAULT 0,
  "trial_period_days" INTEGER NOT NULL DEFAULT 14,
  "effective_from" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "effective_to" TIMESTAMPTZ(6),
  "is_grandfathered" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "subscription_plan_versions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "subscription_plan_versions_plan_id_version_key" UNIQUE ("plan_id", "version"),
  CONSTRAINT "subscription_plan_versions_plan_id_fkey" FOREIGN KEY ("plan_id")
    REFERENCES "subscription_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "subscription_plan_versions_plan_id_is_grandfathered_idx"
  ON "subscription_plan_versions"("plan_id", "is_grandfathered");

-- 297. Tenant-Owned Table: tenant_subscriptions
CREATE TABLE IF NOT EXISTS "tenant_subscriptions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "plan_version_id" UUID NOT NULL,
  "scheduled_plan_version_id" UUID,
  "status" "SubscriptionStatus" NOT NULL DEFAULT 'TRIAL',
  "billing_cycle" "SubscriptionBillingCycle" NOT NULL DEFAULT 'MONTHLY',
  "start_date" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "current_period_start" TIMESTAMPTZ(6) NOT NULL,
  "current_period_end" TIMESTAMPTZ(6) NOT NULL,
  "trial_ends_at" TIMESTAMPTZ(6),
  "cancelled_at" TIMESTAMPTZ(6),
  "dunning_stage" "DunningStage" NOT NULL DEFAULT 'NONE',
  "dunning_updated_at" TIMESTAMPTZ(6),
  "super_admin_override" BOOLEAN NOT NULL DEFAULT false,
  "override_reason" TEXT,
  "override_expires_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "tenant_subscriptions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "tenant_subscriptions_tenant_id_key" UNIQUE ("tenant_id"),
  CONSTRAINT "tenant_subscriptions_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "tenant_subscriptions_tenant_id_fkey" FOREIGN KEY ("tenant_id")
    REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "tenant_subscriptions_plan_version_id_fkey" FOREIGN KEY ("plan_version_id")
    REFERENCES "subscription_plan_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "tenant_subscriptions_scheduled_plan_version_id_fkey" FOREIGN KEY ("scheduled_plan_version_id")
    REFERENCES "subscription_plan_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "tenant_subscriptions_status_idx" ON "tenant_subscriptions"("status");
CREATE INDEX IF NOT EXISTS "tenant_subscriptions_dunning_stage_idx" ON "tenant_subscriptions"("dunning_stage");

-- 298. Tenant-Owned Table: subscription_usage_records
CREATE TABLE IF NOT EXISTS "subscription_usage_records" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "billing_period_start" TIMESTAMPTZ(6) NOT NULL,
  "billing_period_end" TIMESTAMPTZ(6) NOT NULL,
  "student_count_snapshot" INTEGER NOT NULL,
  "peak_student_count" INTEGER NOT NULL,
  "sms_count" INTEGER NOT NULL DEFAULT 0,
  "hardware_units_count" INTEGER NOT NULL DEFAULT 0,
  "metered_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "subscription_usage_records_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "subscription_usage_records_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "subscription_usage_records_period_unique" UNIQUE ("tenant_id", "billing_period_start", "billing_period_end"),
  CONSTRAINT "subscription_usage_records_tenant_id_fkey" FOREIGN KEY ("tenant_id")
    REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 299. Tenant-Owned Table: platform_invoices
CREATE TABLE IF NOT EXISTS "platform_invoices" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "subscription_id" UUID NOT NULL,
  "invoice_number" VARCHAR(50) NOT NULL,
  "billing_period_start" TIMESTAMPTZ(6) NOT NULL,
  "billing_period_end" TIMESTAMPTZ(6) NOT NULL,
  "issue_date" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "due_date" TIMESTAMPTZ(6) NOT NULL,
  "status" "PlatformInvoiceStatus" NOT NULL DEFAULT 'ISSUED',
  "currency" VARCHAR(3) NOT NULL DEFAULT 'BDT',
  "subtotal_poisha" INTEGER NOT NULL,
  "discount_poisha" INTEGER NOT NULL DEFAULT 0,
  "setup_fee_poisha" INTEGER NOT NULL DEFAULT 0,
  "tax_poisha" INTEGER NOT NULL DEFAULT 0,
  "total_net_amount_poisha" INTEGER NOT NULL,
  "paid_amount_poisha" INTEGER NOT NULL DEFAULT 0,
  "due_amount_poisha" INTEGER NOT NULL,
  "pdf_storage_path" VARCHAR(500),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "platform_invoices_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "platform_invoices_invoice_number_key" UNIQUE ("invoice_number"),
  CONSTRAINT "platform_invoices_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "platform_invoices_period_unique" UNIQUE ("tenant_id", "billing_period_start", "billing_period_end"),
  CONSTRAINT "platform_invoices_tenant_id_fkey" FOREIGN KEY ("tenant_id")
    REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "platform_invoices_tenant_subscription_fkey" FOREIGN KEY ("tenant_id", "subscription_id")
    REFERENCES "tenant_subscriptions"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "platform_invoices_tenant_id_status_idx" ON "platform_invoices"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "platform_invoices_due_date_idx" ON "platform_invoices"("due_date");

-- 300. Tenant-Owned Table: platform_invoice_lines
CREATE TABLE IF NOT EXISTS "platform_invoice_lines" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "invoice_id" UUID NOT NULL,
  "description" VARCHAR(255) NOT NULL,
  "description_bn" VARCHAR(255),
  "line_type" "PlatformInvoiceLineType" NOT NULL,
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "unit_price_poisha" INTEGER NOT NULL,
  "total_amount_poisha" INTEGER NOT NULL,
  "metadata" JSONB,

  CONSTRAINT "platform_invoice_lines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "platform_invoice_lines_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "platform_invoice_lines_tenant_invoice_fkey" FOREIGN KEY ("tenant_id", "invoice_id")
    REFERENCES "platform_invoices"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "platform_invoice_lines_tenant_id_invoice_id_idx"
  ON "platform_invoice_lines"("tenant_id", "invoice_id");

-- 301. Tenant-Owned Table: platform_payments
CREATE TABLE IF NOT EXISTS "platform_payments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "invoice_id" UUID NOT NULL,
  "payment_method" "PlatformPaymentMethod" NOT NULL,
  "amount_poisha" INTEGER NOT NULL,
  "transaction_reference" VARCHAR(100) NOT NULL,
  "gateway_transaction_id" VARCHAR(100),
  "idempotency_key" VARCHAR(100) NOT NULL,
  "status" "PlatformPaymentStatus" NOT NULL DEFAULT 'PENDING',
  "approval_status" "PlatformPaymentApprovalStatus" NOT NULL DEFAULT 'AUTO_APPROVED',
  "submitted_by_id" UUID,
  "approved_by_id" UUID,
  "approved_at" TIMESTAMPTZ(6),
  "rejection_reason" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "platform_payments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "platform_payments_idempotency_key_key" UNIQUE ("idempotency_key"),
  CONSTRAINT "platform_payments_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "platform_payments_tenant_id_fkey" FOREIGN KEY ("tenant_id")
    REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "platform_payments_tenant_invoice_fkey" FOREIGN KEY ("tenant_id", "invoice_id")
    REFERENCES "platform_invoices"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "platform_payments_tenant_id_status_idx" ON "platform_payments"("tenant_id", "status");

-- 302. Tenant-Owned Table: platform_billing_ledger (Strictly Append-Only)
CREATE TABLE IF NOT EXISTS "platform_billing_ledger" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "invoice_id" UUID,
  "payment_id" UUID,
  "entry_type" "PlatformLedgerEntryType" NOT NULL,
  "debit_poisha" INTEGER NOT NULL DEFAULT 0,
  "credit_poisha" INTEGER NOT NULL DEFAULT 0,
  "balance_after_poisha" INTEGER NOT NULL,
  "reason" TEXT NOT NULL,
  "maker_user_id" UUID NOT NULL,
  "checker_user_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "platform_billing_ledger_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "platform_billing_ledger_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "platform_billing_ledger_tenant_id_fkey" FOREIGN KEY ("tenant_id")
    REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "platform_billing_ledger_tenant_invoice_fkey" FOREIGN KEY ("tenant_id", "invoice_id")
    REFERENCES "platform_invoices"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "platform_billing_ledger_tenant_payment_fkey" FOREIGN KEY ("tenant_id", "payment_id")
    REFERENCES "platform_payments"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "platform_billing_ledger_tenant_id_created_at_idx"
  ON "platform_billing_ledger"("tenant_id", "created_at");

-- 303. Tenant-Owned Table: platform_refund_requests (Maker-Checker Enforced)
CREATE TABLE IF NOT EXISTS "platform_refund_requests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "invoice_id" UUID NOT NULL,
  "payment_id" UUID,
  "amount_poisha" INTEGER NOT NULL,
  "reason" TEXT NOT NULL,
  "status" "RefundApprovalStatus" NOT NULL DEFAULT 'PENDING_CHECKER',
  "maker_user_id" UUID NOT NULL,
  "checker_user_id" UUID,
  "reviewed_at" TIMESTAMPTZ(6),
  "rejection_reason" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "platform_refund_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "platform_refund_requests_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "platform_refund_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id")
    REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "platform_refund_requests_tenant_id_status_idx"
  ON "platform_refund_requests"("tenant_id", "status");

-- 304. Platform Master Table: platform_invoice_sequences (Gap-Free Concurrency Control)
CREATE TABLE IF NOT EXISTS "platform_invoice_sequences" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "year_month" VARCHAR(6) NOT NULL,
  "last_sequence" INTEGER NOT NULL DEFAULT 0,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "platform_invoice_sequences_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "platform_invoice_sequences_year_month_key" UNIQUE ("year_month")
);

-- 3. Row Level Security (RLS) Configuration

-- Enable and FORCE RLS on all tenant-owned tables
ALTER TABLE "tenant_subscriptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tenant_subscriptions" FORCE ROW LEVEL SECURITY;

ALTER TABLE "subscription_usage_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "subscription_usage_records" FORCE ROW LEVEL SECURITY;

ALTER TABLE "platform_invoices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "platform_invoices" FORCE ROW LEVEL SECURITY;

ALTER TABLE "platform_invoice_lines" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "platform_invoice_lines" FORCE ROW LEVEL SECURITY;

ALTER TABLE "platform_payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "platform_payments" FORCE ROW LEVEL SECURITY;

ALTER TABLE "platform_billing_ledger" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "platform_billing_ledger" FORCE ROW LEVEL SECURITY;

ALTER TABLE "platform_refund_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "platform_refund_requests" FORCE ROW LEVEL SECURITY;

-- Enable and FORCE RLS on platform master tables
ALTER TABLE "subscription_plans" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "subscription_plans" FORCE ROW LEVEL SECURITY;

ALTER TABLE "subscription_plan_versions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "subscription_plan_versions" FORCE ROW LEVEL SECURITY;

ALTER TABLE "platform_invoice_sequences" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "platform_invoice_sequences" FORCE ROW LEVEL SECURITY;

-- 4. RLS Policies

-- Tenant-owned table policies: accessible by the tenant itself OR by the platform context (app.tenant_id is NULL)
DROP POLICY IF EXISTS "tenant_subscriptions_isolation_policy" ON "tenant_subscriptions";
CREATE POLICY "tenant_subscriptions_isolation_policy" ON "tenant_subscriptions"
  FOR ALL
  USING (
    NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL
    OR "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  )
  WITH CHECK (
    NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL
    OR "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  );

DROP POLICY IF EXISTS "subscription_usage_records_isolation_policy" ON "subscription_usage_records";
CREATE POLICY "subscription_usage_records_isolation_policy" ON "subscription_usage_records"
  FOR ALL
  USING (
    NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL
    OR "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  )
  WITH CHECK (
    NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL
    OR "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  );

DROP POLICY IF EXISTS "platform_invoices_isolation_policy" ON "platform_invoices";
CREATE POLICY "platform_invoices_isolation_policy" ON "platform_invoices"
  FOR ALL
  USING (
    NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL
    OR "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  )
  WITH CHECK (
    NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL
    OR "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  );

DROP POLICY IF EXISTS "platform_invoice_lines_isolation_policy" ON "platform_invoice_lines";
CREATE POLICY "platform_invoice_lines_isolation_policy" ON "platform_invoice_lines"
  FOR ALL
  USING (
    NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL
    OR "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  )
  WITH CHECK (
    NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL
    OR "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  );

DROP POLICY IF EXISTS "platform_payments_isolation_policy" ON "platform_payments";
CREATE POLICY "platform_payments_isolation_policy" ON "platform_payments"
  FOR ALL
  USING (
    NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL
    OR "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  )
  WITH CHECK (
    NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL
    OR "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  );

DROP POLICY IF EXISTS "platform_billing_ledger_isolation_policy" ON "platform_billing_ledger";
CREATE POLICY "platform_billing_ledger_isolation_policy" ON "platform_billing_ledger"
  FOR ALL
  USING (
    NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL
    OR "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  )
  WITH CHECK (
    NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL
    OR "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  );

DROP POLICY IF EXISTS "platform_refund_requests_isolation_policy" ON "platform_refund_requests";
CREATE POLICY "platform_refund_requests_isolation_policy" ON "platform_refund_requests"
  FOR ALL
  USING (
    NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL
    OR "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  )
  WITH CHECK (
    NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL
    OR "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  );

-- Master table policies: readable by all, writable only in platform context
DROP POLICY IF EXISTS "subscription_plans_read_policy" ON "subscription_plans";
CREATE POLICY "subscription_plans_read_policy" ON "subscription_plans"
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "subscription_plans_write_policy" ON "subscription_plans";
CREATE POLICY "subscription_plans_write_policy" ON "subscription_plans"
  FOR ALL
  USING (NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL)
  WITH CHECK (NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL);

DROP POLICY IF EXISTS "subscription_plan_versions_read_policy" ON "subscription_plan_versions";
CREATE POLICY "subscription_plan_versions_read_policy" ON "subscription_plan_versions"
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "subscription_plan_versions_write_policy" ON "subscription_plan_versions";
CREATE POLICY "subscription_plan_versions_write_policy" ON "subscription_plan_versions"
  FOR ALL
  USING (NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL)
  WITH CHECK (NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL);

DROP POLICY IF EXISTS "platform_invoice_sequences_policy" ON "platform_invoice_sequences";
CREATE POLICY "platform_invoice_sequences_policy" ON "platform_invoice_sequences"
  FOR ALL
  USING (NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL)
  WITH CHECK (NULLIF(current_setting('app.tenant_id', true), '')::uuid IS NULL);

-- 5. Immutability Trigger for platform_billing_ledger
CREATE OR REPLACE FUNCTION prevent_billing_ledger_modification()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Platform billing ledger entries are strictly append-only and immutable. UPDATE and DELETE operations are forbidden.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_platform_billing_ledger_immutable" ON "platform_billing_ledger";
CREATE TRIGGER "trg_platform_billing_ledger_immutable"
  BEFORE UPDATE OR DELETE ON "platform_billing_ledger"
  FOR EACH ROW EXECUTE FUNCTION prevent_billing_ledger_modification();

-- 6. Seed Default Plans and Versions
INSERT INTO "subscription_plans" ("id", "tier", "name", "name_bn", "description", "is_active")
VALUES
  ('00000000-0000-0000-0001-000000000001', 'BASIC', 'Basic Campus Plan', 'বেসিক ক্যাম্পাস প্ল্যান', 'Core student homework, lesson plans, and foundational academic records', true),
  ('00000000-0000-0000-0001-000000000002', 'STANDARD', 'Standard Campus Plan', 'স্ট্যান্ডার্ড ক্যাম্পাস প্ল্যান', 'LMS, library, inventory, and statutory government report support', true),
  ('00000000-0000-0000-0001-000000000003', 'PREMIUM', 'Premium Campus Plan', 'প্রিমিয়াম ক্যাম্পাস প্ল্যান', 'Full accounting, payroll, RFID attendance, online exams, AI, and multi-branch management', true)
ON CONFLICT ("tier") DO NOTHING;

INSERT INTO "subscription_plan_versions" (
  "id", "plan_id", "version", "per_student_monthly_poisha", "minimum_monthly_fee_poisha",
  "included_modules", "annual_discount_basis_points", "one_time_setup_fee_poisha",
  "trial_period_days", "effective_from", "is_grandfathered"
)
VALUES
  (
    '00000000-0000-0000-0002-000000000001',
    '00000000-0000-0000-0001-000000000001',
    1,
    1500, -- 15 BDT / student / month
    50000, -- 500 BDT minimum monthly fee
    '["HOMEWORK", "LESSON_PLANS"]'::jsonb,
    1500, -- 15% discount for annual billing
    0,
    14,
    CURRENT_TIMESTAMP,
    false
  ),
  (
    '00000000-0000-0000-0002-000000000002',
    '00000000-0000-0000-0001-000000000002',
    1,
    2500, -- 25 BDT / student / month
    100000, -- 1,000 BDT minimum monthly fee
    '["LMS", "HOMEWORK", "LESSON_PLANS", "LIBRARY", "INVENTORY", "STATUTORY_REPORTS"]'::jsonb,
    1500, -- 15% discount
    200000, -- 2,000 BDT setup fee
    14,
    CURRENT_TIMESTAMP,
    false
  ),
  (
    '00000000-0000-0000-0002-000000000003',
    '00000000-0000-0000-0001-000000000003',
    1,
    4000, -- 40 BDT / student / month
    200000, -- 2,000 BDT minimum monthly fee
    '["FULL_ACCOUNTING", "PAYROLL", "TRANSPORT_GPS", "HOSTEL", "CANTEEN_POS", "INVENTORY", "LIBRARY", "BIOMETRIC_DEVICE", "RFID_ATTENDANCE", "LMS", "LMS_EXAMS", "ONLINE_EXAMS", "HOMEWORK", "LESSON_PLANS", "AI_FEATURES", "MULTI_BRANCH", "STATUTORY_REPORTS", "SEMESTER_SYSTEM"]'::jsonb,
    2000, -- 20% discount
    500000, -- 5,000 BDT setup fee
    14,
    CURRENT_TIMESTAMP,
    false
  )
ON CONFLICT ("plan_id", "version") DO NOTHING;

-- 7. Safe Backfill: Ensure Every Existing Tenant Has a Default Subscription Record
INSERT INTO "tenant_subscriptions" (
  "id", "tenant_id", "plan_version_id", "status", "billing_cycle",
  "start_date", "current_period_start", "current_period_end", "dunning_stage"
)
SELECT
  gen_random_uuid(),
  t."id",
  CASE
    WHEN t."plan" = 'BASIC' THEN '00000000-0000-0000-0002-000000000001'::uuid
    WHEN t."plan" = 'PREMIUM' THEN '00000000-0000-0000-0002-000000000003'::uuid
    ELSE '00000000-0000-0000-0002-000000000002'::uuid
  END,
  CASE
    WHEN t."status" = 'SUSPENDED' THEN 'SUSPENDED'::"SubscriptionStatus"
    ELSE 'ACTIVE'::"SubscriptionStatus"
  END,
  'MONTHLY'::"SubscriptionBillingCycle",
  CURRENT_TIMESTAMP,
  date_trunc('month', CURRENT_TIMESTAMP),
  date_trunc('month', CURRENT_TIMESTAMP) + interval '1 month',
  'NONE'::"DunningStage"
FROM "tenants" t
ON CONFLICT ("tenant_id") DO NOTHING;

-- 8. Permissions Seeding
INSERT INTO "permissions" ("id", "code", "module", "description")
VALUES
  (gen_random_uuid(), 'platform.billing.manage', 'subscriptions', 'Super admin manage platform subscription plans, invoices, overrides, and reconciliation'),
  (gen_random_uuid(), 'billing.view', 'subscriptions', 'Tenant view own institution subscription, usage meters, and invoices'),
  (gen_random_uuid(), 'billing.pay', 'subscriptions', 'Tenant pay institution invoices or submit manual bank payment receipts')
ON CONFLICT ("code") DO NOTHING;

-- 9. GRANTs to app_runtime and app_jobs
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_runtime') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      "subscription_plans",
      "subscription_plan_versions",
      "tenant_subscriptions",
      "subscription_usage_records",
      "platform_invoices",
      "platform_invoice_lines",
      "platform_payments",
      "platform_refund_requests",
      "platform_invoice_sequences"
    TO app_runtime;

    -- Strict append-only grant on billing ledger: NO UPDATE, NO DELETE!
    REVOKE UPDATE, DELETE, TRUNCATE ON "platform_billing_ledger" FROM app_runtime, app_jobs, PUBLIC;
    GRANT SELECT, INSERT ON "platform_billing_ledger" TO app_runtime;
  END IF;

  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_jobs') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      "subscription_plans",
      "subscription_plan_versions",
      "tenant_subscriptions",
      "subscription_usage_records",
      "platform_invoices",
      "platform_invoice_lines",
      "platform_payments",
      "platform_refund_requests",
      "platform_invoice_sequences"
    TO app_jobs;

    GRANT SELECT, INSERT ON "platform_billing_ledger" TO app_jobs;
  END IF;
END $$;
