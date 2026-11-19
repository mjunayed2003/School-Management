-- CreateEnum
CREATE TYPE "PayrollPaymentMethod" AS ENUM ('BANK_TRANSFER', 'BKASH', 'NAGAD', 'ROCKET', 'CASH');

-- CreateEnum
CREATE TYPE "EmployeeLoanType" AS ENUM ('SALARY_ADVANCE', 'PROVIDENT_FUND_LOAN', 'EMERGENCY_LOAN', 'GENERAL_LOAN');

-- CreateEnum
CREATE TYPE "EmployeeLoanStatus" AS ENUM ('ACTIVE', 'PAID_OFF', 'PAUSED', 'WRITTEN_OFF');

-- CreateEnum
CREATE TYPE "PayrollRunStatus" AS ENUM ('DRAFT', 'CALCULATING', 'REVIEW', 'APPROVED', 'FINALIZED');

-- CreateEnum
CREATE TYPE "PayrollItemStatus" AS ENUM ('DRAFT', 'APPROVED', 'PAID');

-- CreateEnum
CREATE TYPE "LibraryBookLanguage" AS ENUM ('BANGLA', 'ENGLISH', 'ARABIC', 'OTHER');

-- CreateEnum
CREATE TYPE "LibraryCopyStatus" AS ENUM ('AVAILABLE', 'ISSUED', 'RESERVED', 'DAMAGED', 'LOST', 'UNDER_MAINTENANCE');

-- CreateEnum
CREATE TYPE "LibraryCopyCondition" AS ENUM ('NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED');

-- CreateEnum
CREATE TYPE "LibraryMemberType" AS ENUM ('STUDENT', 'STAFF', 'EXTERNAL');

-- CreateEnum
CREATE TYPE "LibraryMemberStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "LibraryIssueStatus" AS ENUM ('ISSUED', 'RETURNED', 'OVERDUE', 'LOST', 'DAMAGED');

-- CreateEnum
CREATE TYPE "LibraryReservationStatus" AS ENUM ('PENDING', 'FULFILLED', 'CANCELLED', 'EXPIRED');

-- CreateTable: salary_structures
CREATE TABLE "salary_structures" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(255),
    "components" JSONB NOT NULL DEFAULT '[]',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "salary_structures_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "salary_structures_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "salary_structures_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: employee_salary_assignments
CREATE TABLE "employee_salary_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "salary_structure_id" UUID,
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "base_salary_cipher" TEXT NOT NULL,
    "allowances_cipher" TEXT NOT NULL,
    "deductions_cipher" TEXT NOT NULL,
    "payment_method" "PayrollPaymentMethod" NOT NULL DEFAULT 'BANK_TRANSFER',
    "bank_account_name" VARCHAR(150),
    "bank_account_number_cipher" TEXT,
    "bank_name" VARCHAR(100),
    "routing_number" VARCHAR(50),
    "mobile_wallet_number_cipher" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "employee_salary_assignments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "employee_salary_assignments_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "employee_salary_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "employee_salary_assignments_teacher_fkey" FOREIGN KEY ("tenant_id", "teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "employee_salary_assignments_salary_structure_fkey" FOREIGN KEY ("tenant_id", "salary_structure_id") REFERENCES "salary_structures"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "employee_salary_assignments_tenant_id_teacher_id_idx" ON "employee_salary_assignments"("tenant_id", "teacher_id");

-- CreateTable: employee_loans
CREATE TABLE "employee_loans" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "loan_type" "EmployeeLoanType" NOT NULL DEFAULT 'SALARY_ADVANCE',
    "principal_amount" BIGINT NOT NULL,
    "total_repayable" BIGINT NOT NULL,
    "monthly_installment" BIGINT NOT NULL,
    "total_installments" INTEGER NOT NULL,
    "paid_installments" INTEGER NOT NULL DEFAULT 0,
    "remaining_balance" BIGINT NOT NULL,
    "status" "EmployeeLoanStatus" NOT NULL DEFAULT 'ACTIVE',
    "disbursed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "employee_loans_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "employee_loans_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "employee_loans_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "employee_loans_teacher_fkey" FOREIGN KEY ("tenant_id", "teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "employee_loans_tenant_id_teacher_id_idx" ON "employee_loans"("tenant_id", "teacher_id");

-- CreateTable: employee_loan_repayments
CREATE TABLE "employee_loan_repayments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "loan_id" UUID NOT NULL,
    "payroll_run_item_id" UUID,
    "amount" BIGINT NOT NULL,
    "repayment_date" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" VARCHAR(255),

    CONSTRAINT "employee_loan_repayments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "employee_loan_repayments_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "employee_loan_repayments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "employee_loan_repayments_loan_fkey" FOREIGN KEY ("tenant_id", "loan_id") REFERENCES "employee_loans"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "employee_loan_repayments_tenant_id_loan_id_idx" ON "employee_loan_repayments"("tenant_id", "loan_id");

-- CreateTable: payroll_runs
CREATE TABLE "payroll_runs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "status" "PayrollRunStatus" NOT NULL DEFAULT 'DRAFT',
    "total_gross_salary" BIGINT NOT NULL DEFAULT 0,
    "total_deductions" BIGINT NOT NULL DEFAULT 0,
    "total_net_salary" BIGINT NOT NULL DEFAULT 0,
    "preparer_id" UUID,
    "prepared_at" TIMESTAMPTZ(6),
    "approver_id" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "finalized_by_id" UUID,
    "finalized_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "payroll_runs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "payroll_runs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "payroll_runs_tenant_id_year_month_key" UNIQUE ("tenant_id", "year", "month"),
    CONSTRAINT "payroll_runs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: payroll_run_items
CREATE TABLE "payroll_run_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "payroll_run_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "gross_salary_cipher" TEXT NOT NULL,
    "total_deductions_cipher" TEXT NOT NULL,
    "net_salary_cipher" TEXT NOT NULL,
    "components_cipher" TEXT NOT NULL,
    "unpaid_leave_days" INTEGER NOT NULL DEFAULT 0,
    "absent_days" INTEGER NOT NULL DEFAULT 0,
    "payment_method" "PayrollPaymentMethod" NOT NULL DEFAULT 'BANK_TRANSFER',
    "status" "PayrollItemStatus" NOT NULL DEFAULT 'DRAFT',
    "adjustment_amount" BIGINT NOT NULL DEFAULT 0,
    "adjustment_reason" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "payroll_run_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "payroll_run_items_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "payroll_run_items_tenant_id_payroll_run_id_teacher_id_key" UNIQUE ("tenant_id", "payroll_run_id", "teacher_id"),
    CONSTRAINT "payroll_run_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "payroll_run_items_payroll_run_fkey" FOREIGN KEY ("tenant_id", "payroll_run_id") REFERENCES "payroll_runs"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "payroll_run_items_teacher_fkey" FOREIGN KEY ("tenant_id", "teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Add foreign key from employee_loan_repayments to payroll_run_items
ALTER TABLE "employee_loan_repayments" ADD CONSTRAINT "employee_loan_repayments_payroll_run_item_fkey"
    FOREIGN KEY ("tenant_id", "payroll_run_item_id") REFERENCES "payroll_run_items"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable: salary_view_logs
CREATE TABLE "salary_view_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "viewer_user_id" UUID NOT NULL,
    "target_teacher_id" UUID,
    "payroll_run_id" UUID,
    "action" VARCHAR(50) NOT NULL,
    "ip_address" VARCHAR(45),
    "user_agent" VARCHAR(255),
    "accessed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "salary_view_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "salary_view_logs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "salary_view_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "salary_view_logs_tenant_id_viewer_user_id_idx" ON "salary_view_logs"("tenant_id", "viewer_user_id");
CREATE INDEX "salary_view_logs_tenant_id_target_teacher_id_idx" ON "salary_view_logs"("tenant_id", "target_teacher_id");

-- CreateTable: library_categories
CREATE TABLE "library_categories" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "description" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "library_categories_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "library_categories_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "library_categories_tenant_id_code_key" UNIQUE ("tenant_id", "code"),
    CONSTRAINT "library_categories_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: library_books
CREATE TABLE "library_books" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "isbn" VARCHAR(30),
    "title" VARCHAR(255) NOT NULL,
    "title_bn" VARCHAR(255),
    "title_ar" VARCHAR(255),
    "author" VARCHAR(150) NOT NULL,
    "publisher" VARCHAR(150),
    "publication_year" INTEGER,
    "edition" VARCHAR(50),
    "language" "LibraryBookLanguage" NOT NULL DEFAULT 'BANGLA',
    "category_id" UUID NOT NULL,
    "call_number" VARCHAR(100),
    "shelf_location" VARCHAR(100),
    "price" BIGINT NOT NULL DEFAULT 0,
    "total_copies" INTEGER NOT NULL DEFAULT 0,
    "available_copies" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "library_books_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "library_books_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "library_books_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "library_books_category_fkey" FOREIGN KEY ("tenant_id", "category_id") REFERENCES "library_categories"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "library_books_tenant_id_category_id_idx" ON "library_books"("tenant_id", "category_id");
CREATE INDEX "library_books_tenant_id_title_idx" ON "library_books"("tenant_id", "title");

-- CreateTable: library_copies
CREATE TABLE "library_copies" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "book_id" UUID NOT NULL,
    "barcode" VARCHAR(100) NOT NULL,
    "status" "LibraryCopyStatus" NOT NULL DEFAULT 'AVAILABLE',
    "condition" "LibraryCopyCondition" NOT NULL DEFAULT 'GOOD',
    "acquired_at" DATE NOT NULL DEFAULT CURRENT_DATE,
    "lost_at" TIMESTAMPTZ(6),
    "damage_notes" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "library_copies_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "library_copies_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "library_copies_tenant_id_barcode_key" UNIQUE ("tenant_id", "barcode"),
    CONSTRAINT "library_copies_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "library_copies_book_fkey" FOREIGN KEY ("tenant_id", "book_id") REFERENCES "library_books"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "library_copies_tenant_id_book_id_status_idx" ON "library_copies"("tenant_id", "book_id", "status");

-- CreateTable: library_members
CREATE TABLE "library_members" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "member_type" "LibraryMemberType" NOT NULL DEFAULT 'STUDENT',
    "student_id" UUID,
    "teacher_id" UUID,
    "card_number" VARCHAR(100) NOT NULL,
    "max_books_allowed" INTEGER NOT NULL DEFAULT 2,
    "issue_duration_days" INTEGER NOT NULL DEFAULT 14,
    "status" "LibraryMemberStatus" NOT NULL DEFAULT 'ACTIVE',
    "issued_books_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "library_members_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "library_members_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "library_members_tenant_id_card_number_key" UNIQUE ("tenant_id", "card_number"),
    CONSTRAINT "library_members_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "library_members_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "library_members_teacher_fkey" FOREIGN KEY ("tenant_id", "teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "library_members_tenant_id_student_id_idx" ON "library_members"("tenant_id", "student_id");
CREATE INDEX "library_members_tenant_id_teacher_id_idx" ON "library_members"("tenant_id", "teacher_id");

-- CreateTable: library_issues
CREATE TABLE "library_issues" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "copy_id" UUID NOT NULL,
    "book_id" UUID NOT NULL,
    "member_id" UUID NOT NULL,
    "issued_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "due_date" TIMESTAMPTZ(6) NOT NULL,
    "returned_at" TIMESTAMPTZ(6),
    "renewal_count" INTEGER NOT NULL DEFAULT 0,
    "status" "LibraryIssueStatus" NOT NULL DEFAULT 'ISSUED',
    "issued_by_user_id" UUID,
    "returned_by_user_id" UUID,
    "fine_amount" BIGINT NOT NULL DEFAULT 0,
    "fine_paid" BOOLEAN NOT NULL DEFAULT false,
    "fine_waived" BOOLEAN NOT NULL DEFAULT false,
    "lost_damage_charge" BIGINT NOT NULL DEFAULT 0,
    "remarks" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "library_issues_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "library_issues_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "library_issues_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "library_issues_copy_fkey" FOREIGN KEY ("tenant_id", "copy_id") REFERENCES "library_copies"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "library_issues_book_fkey" FOREIGN KEY ("tenant_id", "book_id") REFERENCES "library_books"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "library_issues_member_fkey" FOREIGN KEY ("tenant_id", "member_id") REFERENCES "library_members"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "library_issues_tenant_id_member_id_status_idx" ON "library_issues"("tenant_id", "member_id", "status");
CREATE INDEX "library_issues_tenant_id_copy_id_status_idx" ON "library_issues"("tenant_id", "copy_id", "status");

-- CreateTable: library_reservations
CREATE TABLE "library_reservations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "book_id" UUID NOT NULL,
    "member_id" UUID NOT NULL,
    "queue_position" INTEGER NOT NULL DEFAULT 1,
    "status" "LibraryReservationStatus" NOT NULL DEFAULT 'PENDING',
    "reserved_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fulfilled_at" TIMESTAMPTZ(6),
    "expires_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "library_reservations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "library_reservations_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "library_reservations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "library_reservations_book_fkey" FOREIGN KEY ("tenant_id", "book_id") REFERENCES "library_books"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "library_reservations_member_fkey" FOREIGN KEY ("tenant_id", "member_id") REFERENCES "library_members"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "library_reservations_tenant_id_book_id_status_idx" ON "library_reservations"("tenant_id", "book_id", "status");

-- CreateTable: library_fine_rules
CREATE TABLE "library_fine_rules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "daily_fine_minor_units" BIGINT NOT NULL DEFAULT 500,
    "grace_period_days" INTEGER NOT NULL DEFAULT 0,
    "lost_processing_fee" BIGINT NOT NULL DEFAULT 10000,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "library_fine_rules_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "library_fine_rules_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "library_fine_rules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES & FORCED SECURITY
-- ============================================================================

-- 1. salary_structures
ALTER TABLE "salary_structures" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "salary_structures" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_salary_structures" ON "salary_structures"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON "salary_structures" TO app_runtime;

-- 2. employee_salary_assignments
ALTER TABLE "employee_salary_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "employee_salary_assignments" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_employee_salary_assignments" ON "employee_salary_assignments"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON "employee_salary_assignments" TO app_runtime;

-- 3. employee_loans
ALTER TABLE "employee_loans" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "employee_loans" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_employee_loans" ON "employee_loans"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON "employee_loans" TO app_runtime;

-- 4. employee_loan_repayments
ALTER TABLE "employee_loan_repayments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "employee_loan_repayments" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_employee_loan_repayments" ON "employee_loan_repayments"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON "employee_loan_repayments" TO app_runtime;

-- 5. payroll_runs
ALTER TABLE "payroll_runs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payroll_runs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_payroll_runs" ON "payroll_runs"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON "payroll_runs" TO app_runtime;

-- 6. payroll_run_items
ALTER TABLE "payroll_run_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payroll_run_items" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_payroll_run_items" ON "payroll_run_items"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON "payroll_run_items" TO app_runtime;

-- 7. salary_view_logs
ALTER TABLE "salary_view_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "salary_view_logs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_salary_view_logs" ON "salary_view_logs"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON "salary_view_logs" TO app_runtime;

-- 8. library_categories
ALTER TABLE "library_categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "library_categories" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_library_categories" ON "library_categories"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON "library_categories" TO app_runtime;

-- 9. library_books
ALTER TABLE "library_books" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "library_books" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_library_books" ON "library_books"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON "library_books" TO app_runtime;

-- 10. library_copies
ALTER TABLE "library_copies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "library_copies" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_library_copies" ON "library_copies"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON "library_copies" TO app_runtime;

-- 11. library_members
ALTER TABLE "library_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "library_members" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_library_members" ON "library_members"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON "library_members" TO app_runtime;

-- 12. library_issues
ALTER TABLE "library_issues" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "library_issues" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_library_issues" ON "library_issues"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON "library_issues" TO app_runtime;

-- 13. library_reservations
ALTER TABLE "library_reservations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "library_reservations" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_library_reservations" ON "library_reservations"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON "library_reservations" TO app_runtime;

-- 14. library_fine_rules
ALTER TABLE "library_fine_rules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "library_fine_rules" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_library_fine_rules" ON "library_fine_rules"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON "library_fine_rules" TO app_runtime;
