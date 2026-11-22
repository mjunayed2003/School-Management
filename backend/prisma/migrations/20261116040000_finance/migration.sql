-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'CANCELLED', 'OVERDUE');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'BANK_TRANSFER', 'BKASH_MANUAL', 'NAGAD_MANUAL', 'CARD', 'OTHER');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('COMPLETED', 'REVERSED');

-- CreateEnum
CREATE TYPE "LedgerEntryType" AS ENUM ('INVOICE_CHARGE', 'PAYMENT', 'DISCOUNT_WAIVER', 'LATE_FINE', 'REFUND', 'REVERSAL');

-- CreateEnum
CREATE TYPE "LedgerDirection" AS ENUM ('DEBIT', 'CREDIT');

-- CreateEnum
CREATE TYPE "AdjustmentType" AS ENUM ('DISCOUNT_WAIVER', 'REFUND');

-- CreateEnum
CREATE TYPE "AdjustmentStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable: receipt_counters
CREATE TABLE "receipt_counters" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "prefix" VARCHAR(10) NOT NULL DEFAULT 'REC',
    "last_number" BIGINT NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "receipt_counters_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "receipt_counters_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "receipt_counters_tenant_id_year_prefix_key" UNIQUE ("tenant_id", "year", "prefix"),
    CONSTRAINT "receipt_counters_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: invoices
CREATE TABLE "invoices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "invoice_number" VARCHAR(50) NOT NULL,
    "student_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "fee_plan_id" UUID NOT NULL,
    "fee_plan_version" INTEGER NOT NULL,
    "period" VARCHAR(50) NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "issue_date" DATE NOT NULL,
    "due_date" DATE NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'BDT',
    "total_gross_amount" BIGINT NOT NULL DEFAULT 0,
    "total_discount_amount" BIGINT NOT NULL DEFAULT 0,
    "total_fine_amount" BIGINT NOT NULL DEFAULT 0,
    "total_net_amount" BIGINT NOT NULL DEFAULT 0,
    "paid_amount" BIGINT NOT NULL DEFAULT 0,
    "status" "InvoiceStatus" NOT NULL DEFAULT 'ISSUED',
    "metadata" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "invoices_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "invoices_tenant_id_invoice_number_key" UNIQUE ("tenant_id", "invoice_number"),
    CONSTRAINT "invoices_tenant_id_student_id_fee_plan_id_period_key" UNIQUE ("tenant_id", "student_id", "fee_plan_id", "period"),
    CONSTRAINT "invoices_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "invoices_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "invoices_academic_year_fkey" FOREIGN KEY ("tenant_id", "academic_year_id") REFERENCES "academic_years"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "invoices_fee_plan_fkey" FOREIGN KEY ("tenant_id", "fee_plan_id") REFERENCES "fee_plans"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: invoice_lines
CREATE TABLE "invoice_lines" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "fee_head_id" UUID NOT NULL,
    "fee_head_name" VARCHAR(100) NOT NULL,
    "gross_amount" BIGINT NOT NULL,
    "discount_amount" BIGINT NOT NULL DEFAULT 0,
    "fine_amount" BIGINT NOT NULL DEFAULT 0,
    "net_amount" BIGINT NOT NULL,
    "paid_amount" BIGINT NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invoice_lines_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "invoice_lines_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "invoice_lines_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "invoice_lines_invoice_fkey" FOREIGN KEY ("tenant_id", "invoice_id") REFERENCES "invoices"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: payments
CREATE TABLE "payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "receipt_number" VARCHAR(50) NOT NULL,
    "student_id" UUID NOT NULL,
    "invoice_id" UUID,
    "amount" BIGINT NOT NULL,
    "payment_method" "PaymentMethod" NOT NULL,
    "reference_number" VARCHAR(100),
    "paid_at" TIMESTAMPTZ(6) NOT NULL,
    "received_by_id" UUID NOT NULL,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "receipt_pdf_url" VARCHAR(500),
    "status" "PaymentStatus" NOT NULL DEFAULT 'COMPLETED',
    "notes" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "payments_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "payments_tenant_id_receipt_number_key" UNIQUE ("tenant_id", "receipt_number"),
    CONSTRAINT "payments_tenant_id_idempotency_key_key" UNIQUE ("tenant_id", "idempotency_key"),
    CONSTRAINT "payments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "payments_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "payments_invoice_fkey" FOREIGN KEY ("tenant_id", "invoice_id") REFERENCES "invoices"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable: payment_allocations
CREATE TABLE "payment_allocations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "payment_id" UUID NOT NULL,
    "invoice_line_id" UUID NOT NULL,
    "amount" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_allocations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "payment_allocations_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "payment_allocations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "payment_allocations_payment_fkey" FOREIGN KEY ("tenant_id", "payment_id") REFERENCES "payments"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "payment_allocations_invoice_line_fkey" FOREIGN KEY ("tenant_id", "invoice_line_id") REFERENCES "invoice_lines"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: student_ledger_entries
CREATE TABLE "student_ledger_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "invoice_id" UUID,
    "payment_id" UUID,
    "entry_type" "LedgerEntryType" NOT NULL,
    "direction" "LedgerDirection" NOT NULL,
    "amount" BIGINT NOT NULL,
    "balance_after" BIGINT NOT NULL,
    "idempotency_key" VARCHAR(128),
    "reference_id" VARCHAR(128),
    "notes" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_ledger_entries_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "student_ledger_entries_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "student_ledger_entries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "student_ledger_entries_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "student_ledger_entries_invoice_fkey" FOREIGN KEY ("tenant_id", "invoice_id") REFERENCES "invoices"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "student_ledger_entries_payment_fkey" FOREIGN KEY ("tenant_id", "payment_id") REFERENCES "payments"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable: adjustment_requests
CREATE TABLE "adjustment_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "type" "AdjustmentType" NOT NULL,
    "amount" BIGINT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "AdjustmentStatus" NOT NULL DEFAULT 'PENDING',
    "requested_by_id" UUID NOT NULL,
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "review_note" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "adjustment_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "adjustment_requests_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "adjustment_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "adjustment_requests_invoice_fkey" FOREIGN KEY ("tenant_id", "invoice_id") REFERENCES "invoices"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "adjustment_requests_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: cash_book_closings
CREATE TABLE "cash_book_closings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "accountant_id" UUID NOT NULL,
    "total_cash" BIGINT NOT NULL DEFAULT 0,
    "total_bank" BIGINT NOT NULL DEFAULT 0,
    "total_digital" BIGINT NOT NULL DEFAULT 0,
    "total_collected" BIGINT NOT NULL DEFAULT 0,
    "transaction_count" INTEGER NOT NULL DEFAULT 0,
    "is_closed" BOOLEAN NOT NULL DEFAULT true,
    "closed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closed_by_id" UUID NOT NULL,
    "notes" VARCHAR(255),

    CONSTRAINT "cash_book_closings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cash_book_closings_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "cash_book_closings_tenant_id_accountant_id_date_key" UNIQUE ("tenant_id", "accountant_id", "date"),
    CONSTRAINT "cash_book_closings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Indexes
CREATE INDEX "invoices_tenant_id_student_id_status_idx" ON "invoices"("tenant_id", "student_id", "status");
CREATE INDEX "invoices_tenant_id_due_date_status_idx" ON "invoices"("tenant_id", "due_date", "status");
CREATE INDEX "invoice_lines_tenant_id_invoice_id_idx" ON "invoice_lines"("tenant_id", "invoice_id");
CREATE INDEX "payments_tenant_id_student_id_idx" ON "payments"("tenant_id", "student_id");
CREATE INDEX "payments_tenant_id_received_by_id_paid_at_idx" ON "payments"("tenant_id", "received_by_id", "paid_at");
CREATE INDEX "payment_allocations_tenant_id_payment_id_idx" ON "payment_allocations"("tenant_id", "payment_id");
CREATE INDEX "payment_allocations_tenant_id_invoice_line_id_idx" ON "payment_allocations"("tenant_id", "invoice_line_id");
CREATE INDEX "student_ledger_entries_tenant_id_student_id_created_at_idx" ON "student_ledger_entries"("tenant_id", "student_id", "created_at");
CREATE INDEX "student_ledger_entries_tenant_id_invoice_id_idx" ON "student_ledger_entries"("tenant_id", "invoice_id");
CREATE INDEX "student_ledger_entries_tenant_id_idempotency_key_idx" ON "student_ledger_entries"("tenant_id", "idempotency_key");
CREATE INDEX "adjustment_requests_tenant_id_invoice_id_status_idx" ON "adjustment_requests"("tenant_id", "invoice_id", "status");
CREATE INDEX "adjustment_requests_tenant_id_student_id_idx" ON "adjustment_requests"("tenant_id", "student_id");
CREATE INDEX "cash_book_closings_tenant_id_date_idx" ON "cash_book_closings"("tenant_id", "date");

-- Security: Enable & Force Row-Level Security
ALTER TABLE "receipt_counters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "receipt_counters" FORCE ROW LEVEL SECURITY;

ALTER TABLE "invoices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invoices" FORCE ROW LEVEL SECURITY;

ALTER TABLE "invoice_lines" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invoice_lines" FORCE ROW LEVEL SECURITY;

ALTER TABLE "payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payments" FORCE ROW LEVEL SECURITY;

ALTER TABLE "payment_allocations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payment_allocations" FORCE ROW LEVEL SECURITY;

ALTER TABLE "student_ledger_entries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "student_ledger_entries" FORCE ROW LEVEL SECURITY;

ALTER TABLE "adjustment_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "adjustment_requests" FORCE ROW LEVEL SECURITY;

ALTER TABLE "cash_book_closings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cash_book_closings" FORCE ROW LEVEL SECURITY;

-- Tenant Isolation Policies
CREATE POLICY "receipt_counters_tenant_isolation_policy" ON "receipt_counters"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "invoices_tenant_isolation_policy" ON "invoices"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "invoice_lines_tenant_isolation_policy" ON "invoice_lines"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "payments_tenant_isolation_policy" ON "payments"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "payment_allocations_tenant_isolation_policy" ON "payment_allocations"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "student_ledger_entries_tenant_isolation_policy" ON "student_ledger_entries"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "adjustment_requests_tenant_isolation_policy" ON "adjustment_requests"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "cash_book_closings_tenant_isolation_policy" ON "cash_book_closings"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- Immutable Ledger DB Protection: Trigger to reject any UPDATE or DELETE on student_ledger_entries
CREATE OR REPLACE FUNCTION prevent_ledger_modification()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Immutable ledger violation: UPDATE and DELETE operations are strictly prohibited on student_ledger_entries';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_protect_student_ledger
BEFORE UPDATE OR DELETE ON "student_ledger_entries"
FOR EACH ROW
EXECUTE FUNCTION prevent_ledger_modification();

-- Security: Grants to app_runtime (non-superuser DML role)
-- NOTE: For student_ledger_entries, ONLY SELECT and INSERT are granted (NO UPDATE, NO DELETE!)
REVOKE UPDATE, DELETE, TRUNCATE ON "student_ledger_entries" FROM app_runtime, app_jobs, PUBLIC;
GRANT SELECT, INSERT ON "student_ledger_entries" TO app_runtime, app_jobs;

GRANT SELECT, INSERT, UPDATE ON "receipt_counters" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "invoices" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "invoice_lines" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "payments" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "payment_allocations" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "adjustment_requests" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "cash_book_closings" TO app_runtime;

