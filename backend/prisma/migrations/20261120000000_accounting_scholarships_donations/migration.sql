-- Migration: 20261120000000_accounting_scholarships_donations
-- Description: Accounting (Double-entry GL), Scholarships, and Donations modules with Forced Row Level Security, deferred balance triggers, immutability guards, and app_runtime grants.

-- 1. Create Enums
CREATE TYPE "AccountType" AS ENUM ('ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE');
CREATE TYPE "AccountNormalBalance" AS ENUM ('DEBIT', 'CREDIT');
CREATE TYPE "VoucherType" AS ENUM ('RECEIPT', 'PAYMENT', 'JOURNAL', 'CONTRA');
CREATE TYPE "JournalStatus" AS ENUM ('DRAFT', 'POSTED', 'REVERSED');
CREATE TYPE "AccountingSourceModule" AS ENUM ('MANUAL', 'FINANCE_FEE', 'FINANCE_REFUND', 'PAYROLL', 'CANTEEN', 'INVENTORY', 'SCHOLARSHIP', 'DONATION');
CREATE TYPE "PostingReviewStatus" AS ENUM ('PENDING', 'RESOLVED', 'IGNORED');
CREATE TYPE "BudgetOverspendPolicy" AS ENUM ('WARN', 'BLOCK');
CREATE TYPE "ScholarshipDiscountType" AS ENUM ('PERCENTAGE', 'FIXED_AMOUNT', 'FULL_WAIVER', 'STIPEND');
CREATE TYPE "ScholarshipApplicationStatus" AS ENUM ('APPLIED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'RENEWED', 'REVOKED');
CREATE TYPE "DisbursementMethod" AS ENUM ('FEE_DISCOUNT', 'CASH_STIPEND', 'BANK_TRANSFER');
CREATE TYPE "DonationFundType" AS ENUM ('ZAKAT', 'SADAQAH', 'GENERAL', 'BUILDING_FUND', 'ORPHAN_SPONSORSHIP', 'SCHOLARSHIP_FUND', 'LILLAH_BORING');
CREATE TYPE "DonationPaymentMethod" AS ENUM ('CASH', 'BANK_TRANSFER', 'BKASH', 'NAGAD', 'CHEQUE');

-- 2. Create Tables

-- 237. Chart of Accounts
CREATE TABLE "account_charts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "name_bn" VARCHAR(150),
    "type" "AccountType" NOT NULL,
    "category" VARCHAR(100) NOT NULL,
    "parent_id" UUID,
    "is_header" BOOLEAN NOT NULL DEFAULT false,
    "is_reconcilable" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "normal_balance" "AccountNormalBalance" NOT NULL DEFAULT 'DEBIT',
    "institution_types" TEXT[] NOT NULL DEFAULT ARRAY['SCHOOL']::TEXT[],
    "description" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_charts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "account_charts_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "account_charts_tenant_id_code_key" UNIQUE ("tenant_id", "code"),
    CONSTRAINT "account_charts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "account_charts_tenant_id_parent_id_fkey" FOREIGN KEY ("tenant_id", "parent_id") REFERENCES "account_charts"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "account_charts_tenant_id_type_is_active_idx" ON "account_charts"("tenant_id", "type", "is_active");

-- 238. Locked Gap-Free Voucher Counters
CREATE TABLE "voucher_counters" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "voucher_type" "VoucherType" NOT NULL,
    "fiscal_year" INTEGER NOT NULL,
    "last_number" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "voucher_counters_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "voucher_counters_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "voucher_counters_tenant_id_voucher_type_fiscal_year_key" UNIQUE ("tenant_id", "voucher_type", "fiscal_year"),
    CONSTRAINT "voucher_counters_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 239. Fiscal Years & Monthly Periods
CREATE TABLE "accounting_periods" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "fiscal_year" INTEGER NOT NULL,
    "period_number" INTEGER NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "is_closed" BOOLEAN NOT NULL DEFAULT false,
    "closed_at" TIMESTAMPTZ(6),
    "closed_by_id" UUID,
    "is_locked" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "accounting_periods_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "accounting_periods_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "accounting_periods_tenant_id_fiscal_year_period_number_key" UNIQUE ("tenant_id", "fiscal_year", "period_number"),
    CONSTRAINT "accounting_periods_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "accounting_periods_tenant_id_is_closed_idx" ON "accounting_periods"("tenant_id", "is_closed");

-- 240. Period Reopen Audit Log
CREATE TABLE "period_reopen_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "period_id" UUID NOT NULL,
    "reopened_by_id" UUID NOT NULL,
    "reopen_reason" TEXT NOT NULL,
    "reopened_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "period_reopen_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "period_reopen_logs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "period_reopen_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "period_reopen_logs_tenant_id_period_id_fkey" FOREIGN KEY ("tenant_id", "period_id") REFERENCES "accounting_periods"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "period_reopen_logs_tenant_id_period_id_idx" ON "period_reopen_logs"("tenant_id", "period_id");

-- 241. Journal Entries (Double-Entry Header)
CREATE TABLE "journal_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "voucher_number" VARCHAR(50) NOT NULL,
    "voucher_type" "VoucherType" NOT NULL,
    "entry_date" DATE NOT NULL,
    "description" TEXT NOT NULL,
    "status" "JournalStatus" NOT NULL DEFAULT 'POSTED',
    "total_debit_minor_units" BIGINT NOT NULL,
    "total_credit_minor_units" BIGINT NOT NULL,
    "period_id" UUID NOT NULL,
    "idempotency_key" VARCHAR(100),
    "source_module" "AccountingSourceModule" NOT NULL DEFAULT 'MANUAL',
    "source_reference" VARCHAR(100),
    "is_auto_posted" BOOLEAN NOT NULL DEFAULT false,
    "is_reversal" BOOLEAN NOT NULL DEFAULT false,
    "reversed_entry_id" UUID,
    "created_by_id" UUID NOT NULL,
    "approved_by_id" UUID,
    "posted_at" TIMESTAMPTZ(6),
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "journal_entries_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "journal_entries_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "journal_entries_tenant_id_voucher_number_key" UNIQUE ("tenant_id", "voucher_number"),
    CONSTRAINT "journal_entries_tenant_id_idempotency_key_key" UNIQUE ("tenant_id", "idempotency_key"),
    CONSTRAINT "journal_entries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "journal_entries_tenant_id_period_id_fkey" FOREIGN KEY ("tenant_id", "period_id") REFERENCES "accounting_periods"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "journal_entries_tenant_id_entry_date_idx" ON "journal_entries"("tenant_id", "entry_date");
CREATE INDEX "journal_entries_tenant_id_period_id_status_idx" ON "journal_entries"("tenant_id", "period_id", "status");

-- 242. Journal Entry Lines (Debit & Credit Lines)
CREATE TABLE "journal_entry_lines" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "journal_entry_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "debit_minor_units" BIGINT NOT NULL DEFAULT 0,
    "credit_minor_units" BIGINT NOT NULL DEFAULT 0,
    "description" VARCHAR(255),
    "fund_id" UUID,
    "department" VARCHAR(100),
    "line_number" INTEGER NOT NULL,

    CONSTRAINT "journal_entry_lines_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "journal_entry_lines_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "journal_entry_lines_tenant_id_journal_entry_id_line_number_key" UNIQUE ("tenant_id", "journal_entry_id", "line_number"),
    CONSTRAINT "journal_entry_lines_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "journal_entry_lines_tenant_id_journal_entry_id_fkey" FOREIGN KEY ("tenant_id", "journal_entry_id") REFERENCES "journal_entries"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "journal_entry_lines_tenant_id_account_id_fkey" FOREIGN KEY ("tenant_id", "account_id") REFERENCES "account_charts"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "journal_entry_lines_tenant_id_account_id_idx" ON "journal_entry_lines"("tenant_id", "account_id");
CREATE INDEX "journal_entry_lines_tenant_id_fund_id_idx" ON "journal_entry_lines"("tenant_id", "fund_id");

-- 243. Voucher Attachments
CREATE TABLE "voucher_attachments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "journal_entry_id" UUID NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "storage_key" VARCHAR(255) NOT NULL,
    "file_size_bytes" INTEGER NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "checksum_sha256" VARCHAR(64) NOT NULL,
    "uploaded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "voucher_attachments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "voucher_attachments_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "voucher_attachments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "voucher_attachments_tenant_id_journal_entry_id_fkey" FOREIGN KEY ("tenant_id", "journal_entry_id") REFERENCES "journal_entries"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "voucher_attachments_tenant_id_journal_entry_id_idx" ON "voucher_attachments"("tenant_id", "journal_entry_id");

-- 244. Posting Rule Configurations
CREATE TABLE "posting_rule_configs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "event_type" VARCHAR(100) NOT NULL,
    "rule_name" VARCHAR(100) NOT NULL,
    "debit_account_code" VARCHAR(50) NOT NULL,
    "credit_account_code" VARCHAR(50) NOT NULL,
    "description" VARCHAR(255),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "posting_rule_configs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "posting_rule_configs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "posting_rule_configs_tenant_id_event_type_key" UNIQUE ("tenant_id", "event_type"),
    CONSTRAINT "posting_rule_configs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 245. Posting Failure Review Queue
CREATE TABLE "posting_failure_reviews" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "event_type" VARCHAR(100) NOT NULL,
    "idempotency_key" VARCHAR(100) NOT NULL,
    "payload" JSONB NOT NULL,
    "failure_reason" TEXT NOT NULL,
    "retry_count" INTEGER NOT NULL DEFAULT 0,
    "status" "PostingReviewStatus" NOT NULL DEFAULT 'PENDING',
    "resolved_by_id" UUID,
    "resolved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "posting_failure_reviews_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "posting_failure_reviews_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "posting_failure_reviews_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "posting_failure_reviews_tenant_id_status_created_at_idx" ON "posting_failure_reviews"("tenant_id", "status", "created_at");

-- 246. Department Budgets
CREATE TABLE "department_budgets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "department" VARCHAR(100) NOT NULL,
    "fiscal_year" INTEGER NOT NULL,
    "period_id" UUID,
    "account_id" UUID NOT NULL,
    "allocated_minor_units" BIGINT NOT NULL,
    "utilized_minor_units" BIGINT NOT NULL DEFAULT 0,
    "overspend_action" "BudgetOverspendPolicy" NOT NULL DEFAULT 'WARN',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "department_budgets_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "department_budgets_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "department_budgets_tenant_id_department_fiscal_year_account_id_key" UNIQUE ("tenant_id", "department", "fiscal_year", "account_id"),
    CONSTRAINT "department_budgets_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "department_budgets_tenant_id_account_id_fkey" FOREIGN KEY ("tenant_id", "account_id") REFERENCES "account_charts"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 247. Bank Account Statements
CREATE TABLE "bank_account_statements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "statement_date" DATE NOT NULL,
    "opening_balance_minor_units" BIGINT NOT NULL,
    "closing_balance_minor_units" BIGINT NOT NULL,
    "file_name" VARCHAR(255),
    "imported_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bank_account_statements_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "bank_account_statements_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "bank_account_statements_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "bank_account_statements_tenant_id_account_id_fkey" FOREIGN KEY ("tenant_id", "account_id") REFERENCES "account_charts"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "bank_account_statements_tenant_id_account_id_statement_date_idx" ON "bank_account_statements"("tenant_id", "account_id", "statement_date");

-- 248. Bank Statement Lines
CREATE TABLE "bank_statement_lines" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "statement_id" UUID NOT NULL,
    "transaction_date" DATE NOT NULL,
    "description" VARCHAR(255) NOT NULL,
    "reference" VARCHAR(100),
    "amount_minor_units" BIGINT NOT NULL,
    "is_reconciled" BOOLEAN NOT NULL DEFAULT false,
    "reconciled_journal_line_id" UUID,
    "reconciled_at" TIMESTAMPTZ(6),
    "reconciled_by_id" UUID,

    CONSTRAINT "bank_statement_lines_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "bank_statement_lines_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "bank_statement_lines_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "bank_statement_lines_tenant_id_statement_id_fkey" FOREIGN KEY ("tenant_id", "statement_id") REFERENCES "bank_account_statements"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "bank_statement_lines_tenant_id_statement_id_is_reconciled_idx" ON "bank_statement_lines"("tenant_id", "statement_id", "is_reconciled");

-- 249. Scholarship Schemes
CREATE TABLE "scholarship_schemes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "name_bn" VARCHAR(150),
    "description" TEXT,
    "eligibility_rules" JSONB NOT NULL,
    "discount_type" "ScholarshipDiscountType" NOT NULL,
    "discount_value" BIGINT NOT NULL,
    "fund_id" UUID,
    "max_beneficiaries" INTEGER NOT NULL DEFAULT 0,
    "renewal_conditions" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scholarship_schemes_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "scholarship_schemes_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "scholarship_schemes_tenant_id_code_key" UNIQUE ("tenant_id", "code"),
    CONSTRAINT "scholarship_schemes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "scholarship_schemes_tenant_id_is_active_idx" ON "scholarship_schemes"("tenant_id", "is_active");

-- 250. Scholarship Applications
CREATE TABLE "scholarship_applications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "scheme_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "application_date" DATE NOT NULL,
    "status" "ScholarshipApplicationStatus" NOT NULL DEFAULT 'APPLIED',
    "gpa" DECIMAL(3, 2),
    "family_annual_income_minor_units" BIGINT,
    "special_category" VARCHAR(100),
    "reason" TEXT,
    "approved_amount_minor_units" BIGINT,
    "reviewer_user_id" UUID,
    "reviewer_notes" TEXT,
    "approved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scholarship_applications_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "scholarship_applications_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "scholarship_applications_tenant_id_scheme_id_student_id_academic_year_id_key" UNIQUE ("tenant_id", "scheme_id", "student_id", "academic_year_id"),
    CONSTRAINT "scholarship_applications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "scholarship_applications_tenant_id_scheme_id_fkey" FOREIGN KEY ("tenant_id", "scheme_id") REFERENCES "scholarship_schemes"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "scholarship_applications_tenant_id_status_idx" ON "scholarship_applications"("tenant_id", "status");

-- 251. Scholarship Disbursements
CREATE TABLE "scholarship_disbursements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "disbursement_date" DATE NOT NULL,
    "amount_minor_units" BIGINT NOT NULL,
    "method" "DisbursementMethod" NOT NULL DEFAULT 'FEE_DISCOUNT',
    "journal_entry_id" UUID,
    "notes" VARCHAR(255),
    "processed_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scholarship_disbursements_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "scholarship_disbursements_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "scholarship_disbursements_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "scholarship_disbursements_tenant_id_application_id_fkey" FOREIGN KEY ("tenant_id", "application_id") REFERENCES "scholarship_applications"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "scholarship_disbursements_tenant_id_journal_entry_id_fkey" FOREIGN KEY ("tenant_id", "journal_entry_id") REFERENCES "journal_entries"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "scholarship_disbursements_tenant_id_application_id_idx" ON "scholarship_disbursements"("tenant_id", "application_id");

-- 252. Restricted & General Donation Funds
CREATE TABLE "donation_funds" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "name_bn" VARCHAR(150),
    "fund_type" "DonationFundType" NOT NULL DEFAULT 'GENERAL',
    "is_restricted" BOOLEAN NOT NULL DEFAULT true,
    "allowed_purpose" TEXT NOT NULL,
    "target_amount_minor_units" BIGINT NOT NULL DEFAULT 0,
    "current_balance_minor_units" BIGINT NOT NULL DEFAULT 0,
    "account_id" UUID,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "donation_funds_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "donation_funds_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "donation_funds_tenant_id_code_key" UNIQUE ("tenant_id", "code"),
    CONSTRAINT "donation_funds_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "donation_funds_tenant_id_account_id_fkey" FOREIGN KEY ("tenant_id", "account_id") REFERENCES "account_charts"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "donation_funds_tenant_id_fund_type_is_active_idx" ON "donation_funds"("tenant_id", "fund_type", "is_active");

-- 253. Donor Records (Encrypted PII & Anonymity Flag)
CREATE TABLE "donors" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "donor_number" VARCHAR(50) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "name_bn" VARCHAR(150),
    "phone_cipher" TEXT NOT NULL,
    "phone_bidx" VARCHAR(64) NOT NULL,
    "email_cipher" TEXT,
    "email_bidx" VARCHAR(64),
    "address_cipher" TEXT,
    "is_anonymous" BOOLEAN NOT NULL DEFAULT false,
    "tax_id" VARCHAR(50),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "donors_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "donors_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "donors_tenant_id_donor_number_key" UNIQUE ("tenant_id", "donor_number"),
    CONSTRAINT "donors_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "donors_tenant_id_phone_bidx_idx" ON "donors"("tenant_id", "phone_bidx");

-- 254. Sequential Donation Receipts
CREATE TABLE "donation_receipts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "receipt_number" VARCHAR(50) NOT NULL,
    "fund_id" UUID NOT NULL,
    "donor_id" UUID NOT NULL,
    "amount_minor_units" BIGINT NOT NULL,
    "donation_date" DATE NOT NULL,
    "payment_method" "DonationPaymentMethod" NOT NULL DEFAULT 'CASH',
    "transaction_ref" VARCHAR(100),
    "is_anonymous" BOOLEAN NOT NULL DEFAULT false,
    "receipt_pdf_checksum" VARCHAR(64),
    "journal_entry_id" UUID,
    "received_by_id" UUID NOT NULL,
    "remarks" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "donation_receipts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "donation_receipts_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "donation_receipts_tenant_id_receipt_number_key" UNIQUE ("tenant_id", "receipt_number"),
    CONSTRAINT "donation_receipts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "donation_receipts_tenant_id_fund_id_fkey" FOREIGN KEY ("tenant_id", "fund_id") REFERENCES "donation_funds"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "donation_receipts_tenant_id_donor_id_fkey" FOREIGN KEY ("tenant_id", "donor_id") REFERENCES "donors"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "donation_receipts_tenant_id_journal_entry_id_fkey" FOREIGN KEY ("tenant_id", "journal_entry_id") REFERENCES "journal_entries"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "donation_receipts_tenant_id_fund_id_donation_date_idx" ON "donation_receipts"("tenant_id", "fund_id", "donation_date");

-- 3. Database-Level Double-Entry & Immutability Triggers

-- 3.1 Double-Entry Balance Verification Trigger (Deferred Constraint Trigger)
CREATE OR REPLACE FUNCTION check_journal_entry_balance()
RETURNS TRIGGER AS $$
DECLARE
  v_debit_sum BIGINT;
  v_credit_sum BIGINT;
  v_entry_status "JournalStatus";
BEGIN
  -- Only verify for POSTED entries
  SELECT status INTO v_entry_status
  FROM "journal_entries"
  WHERE "id" = NEW.journal_entry_id AND "tenant_id" = NEW.tenant_id;

  IF v_entry_status = 'POSTED' THEN
    SELECT COALESCE(SUM(debit_minor_units), 0), COALESCE(SUM(credit_minor_units), 0)
    INTO v_debit_sum, v_credit_sum
    FROM "journal_entry_lines"
    WHERE "journal_entry_id" = NEW.journal_entry_id AND "tenant_id" = NEW.tenant_id;

    IF v_debit_sum <> v_credit_sum THEN
      RAISE EXCEPTION 'Double-entry balance violation: Journal entry % debits (%) do not equal credits (%)',
        NEW.journal_entry_id, v_debit_sum, v_credit_sum;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER trigger_check_journal_balance
AFTER INSERT OR UPDATE ON "journal_entry_lines"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION check_journal_entry_balance();

-- 3.2 Immutability Guards (No Direct UPDATE or DELETE on POSTED entries)
CREATE OR REPLACE FUNCTION protect_journal_entry_immutability()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Journal entries are append-only and immutable. Deletion is strictly forbidden. Use reversing entries instead.';
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status = 'POSTED' AND (NEW.status <> 'REVERSED' OR OLD.total_debit_minor_units <> NEW.total_debit_minor_units OR OLD.total_credit_minor_units <> NEW.total_credit_minor_units) THEN
      RAISE EXCEPTION 'Posted journal entries are immutable. Only status transition to REVERSED is permitted.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_protect_journal_immutability
BEFORE UPDATE OR DELETE ON "journal_entries"
FOR EACH ROW
EXECUTE FUNCTION protect_journal_entry_immutability();

CREATE OR REPLACE FUNCTION protect_journal_lines_immutability()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Journal entry lines are immutable and cannot be updated or deleted.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_protect_journal_lines_immutability
BEFORE UPDATE OR DELETE ON "journal_entry_lines"
FOR EACH ROW
EXECUTE FUNCTION protect_journal_lines_immutability();

-- 4. Enable and Force Row Level Security with Policies

-- 237. account_charts
ALTER TABLE "account_charts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "account_charts" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_account_charts" ON "account_charts"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 238. voucher_counters
ALTER TABLE "voucher_counters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "voucher_counters" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_voucher_counters" ON "voucher_counters"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 239. accounting_periods
ALTER TABLE "accounting_periods" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "accounting_periods" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_accounting_periods" ON "accounting_periods"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 240. period_reopen_logs
ALTER TABLE "period_reopen_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "period_reopen_logs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_period_reopen_logs" ON "period_reopen_logs"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 241. journal_entries
ALTER TABLE "journal_entries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "journal_entries" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_journal_entries" ON "journal_entries"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 242. journal_entry_lines
ALTER TABLE "journal_entry_lines" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "journal_entry_lines" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_journal_entry_lines" ON "journal_entry_lines"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 243. voucher_attachments
ALTER TABLE "voucher_attachments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "voucher_attachments" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_voucher_attachments" ON "voucher_attachments"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 244. posting_rule_configs
ALTER TABLE "posting_rule_configs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "posting_rule_configs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_posting_rule_configs" ON "posting_rule_configs"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 245. posting_failure_reviews
ALTER TABLE "posting_failure_reviews" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "posting_failure_reviews" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_posting_failure_reviews" ON "posting_failure_reviews"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 246. department_budgets
ALTER TABLE "department_budgets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "department_budgets" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_department_budgets" ON "department_budgets"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 247. bank_account_statements
ALTER TABLE "bank_account_statements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "bank_account_statements" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_bank_account_statements" ON "bank_account_statements"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 248. bank_statement_lines
ALTER TABLE "bank_statement_lines" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "bank_statement_lines" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_bank_statement_lines" ON "bank_statement_lines"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 249. scholarship_schemes
ALTER TABLE "scholarship_schemes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "scholarship_schemes" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_scholarship_schemes" ON "scholarship_schemes"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 250. scholarship_applications
ALTER TABLE "scholarship_applications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "scholarship_applications" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_scholarship_applications" ON "scholarship_applications"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 251. scholarship_disbursements
ALTER TABLE "scholarship_disbursements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "scholarship_disbursements" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_scholarship_disbursements" ON "scholarship_disbursements"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 252. donation_funds
ALTER TABLE "donation_funds" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "donation_funds" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_donation_funds" ON "donation_funds"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 253. donors
ALTER TABLE "donors" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "donors" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_donors" ON "donors"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 254. donation_receipts
ALTER TABLE "donation_receipts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "donation_receipts" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_donation_receipts" ON "donation_receipts"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 5. Grants to app_runtime
GRANT ALL ON TABLE "account_charts" TO app_runtime;
GRANT ALL ON TABLE "voucher_counters" TO app_runtime;
GRANT ALL ON TABLE "accounting_periods" TO app_runtime;
GRANT ALL ON TABLE "period_reopen_logs" TO app_runtime;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE "journal_entries" FROM app_runtime, app_jobs, PUBLIC;
GRANT SELECT, INSERT ON TABLE "journal_entries" TO app_runtime, app_jobs;
GRANT ALL ON TABLE "journal_entry_lines" TO app_runtime;
GRANT ALL ON TABLE "voucher_attachments" TO app_runtime;
GRANT ALL ON TABLE "posting_rule_configs" TO app_runtime;
GRANT ALL ON TABLE "posting_failure_reviews" TO app_runtime;
GRANT ALL ON TABLE "department_budgets" TO app_runtime;
GRANT ALL ON TABLE "bank_account_statements" TO app_runtime;
GRANT ALL ON TABLE "bank_statement_lines" TO app_runtime;
GRANT ALL ON TABLE "scholarship_schemes" TO app_runtime;
GRANT ALL ON TABLE "scholarship_applications" TO app_runtime;
GRANT ALL ON TABLE "scholarship_disbursements" TO app_runtime;
GRANT ALL ON TABLE "donation_funds" TO app_runtime;
GRANT ALL ON TABLE "donors" TO app_runtime;
GRANT ALL ON TABLE "donation_receipts" TO app_runtime;
