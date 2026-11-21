-- Migration: 20261119080000_hr_and_recruitment
-- Description: HR and Recruitment modules with Forced Row Level Security and app_runtime grants.

-- 1. Create Enums
CREATE TYPE "HrEmploymentType" AS ENUM ('PERMANENT', 'PROBATION', 'CONTRACTUAL', 'PART_TIME', 'GUEST', 'INTERN');
CREATE TYPE "HrStaffStatus" AS ENUM ('ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'RESIGNED', 'TERMINATED', 'RETIRED');
CREATE TYPE "HrServiceRecordType" AS ENUM ('JOINING', 'PROMOTION', 'TRANSFER', 'INCREMENT', 'DESIGNATION_CHANGE', 'CONFIRMATION', 'DISCIPLINARY', 'SUSPENSION', 'RESIGNATION', 'RETIREMENT');
CREATE TYPE "HrDocumentType" AS ENUM ('APPOINTMENT_LETTER', 'JOINING_REPORT', 'NID_COPY', 'BIRTH_CERTIFICATE', 'EDUCATIONAL_CERTIFICATE', 'EXPERIENCE_CERTIFICATE', 'POLICE_VERIFICATION', 'TIN_CERTIFICATE', 'MEDICAL_REPORT', 'CONTRACT_AGREEMENT', 'OTHER');
CREATE TYPE "HrLeaveStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'CANCELLED');
CREATE TYPE "HrApprovalStepStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "HrReviewCycleType" AS ENUM ('ANNUAL', 'MID_YEAR', 'PROBATION', 'SPECIAL');
CREATE TYPE "HrCycleStatus" AS ENUM ('DRAFT', 'ACTIVE', 'COMPLETED', 'ARCHIVED');
CREATE TYPE "HrReviewStatus" AS ENUM ('NOT_STARTED', 'SELF_REVIEW_SUBMITTED', 'MANAGER_REVIEW_COMPLETED', 'FINALIZED');
CREATE TYPE "RecruitmentJobStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'CLOSED', 'CANCELLED');
CREATE TYPE "ApplicantStage" AS ENUM ('APPLIED', 'SCREENING', 'SHORTLISTED', 'INTERVIEW', 'OFFER_PENDING', 'OFFER_ACCEPTED', 'HIRED', 'REJECTED', 'WITHDRAWN');
CREATE TYPE "InterviewRecommendation" AS ENUM ('STRONG_HIRE', 'HIRE', 'MAYBE', 'DO_NOT_HIRE');
CREATE TYPE "OfferLetterStatus" AS ENUM ('ISSUED', 'ACCEPTED', 'REJECTED', 'EXPIRED');

-- 2. Create Tables

-- 222. HR Staff Master Profile
CREATE TABLE "hr_staff_profiles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID,
    "teacher_id" UUID,
    "employee_id" VARCHAR(50) NOT NULL,
    "employment_type" "HrEmploymentType" NOT NULL DEFAULT 'PROBATION',
    "department" VARCHAR(100) NOT NULL,
    "designation" VARCHAR(100) NOT NULL,
    "joining_date" DATE NOT NULL,
    "confirmation_date" DATE,
    "status" "HrStaffStatus" NOT NULL DEFAULT 'ACTIVE',
    "work_email" VARCHAR(120),
    "work_phone" VARCHAR(50),
    "emergency_contact" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "hr_staff_profiles_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hr_staff_profiles_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hr_staff_profiles_tenant_id_employee_id_key" UNIQUE ("tenant_id", "employee_id"),
    CONSTRAINT "hr_staff_profiles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "hr_staff_profiles_tenant_id_user_id_idx" ON "hr_staff_profiles"("tenant_id", "user_id");
CREATE INDEX "hr_staff_profiles_tenant_id_teacher_id_idx" ON "hr_staff_profiles"("tenant_id", "teacher_id");
CREATE INDEX "hr_staff_profiles_tenant_id_department_designation_idx" ON "hr_staff_profiles"("tenant_id", "department", "designation");
CREATE INDEX "hr_staff_profiles_tenant_id_status_idx" ON "hr_staff_profiles"("tenant_id", "status");

-- 223. HR Service Records (Append-Only)
CREATE TABLE "hr_service_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "staff_profile_id" UUID NOT NULL,
    "record_type" "HrServiceRecordType" NOT NULL,
    "effective_date" DATE NOT NULL,
    "previous_designation" VARCHAR(100),
    "new_designation" VARCHAR(100),
    "previous_department" VARCHAR(100),
    "new_department" VARCHAR(100),
    "previous_salary_minor_units" BIGINT,
    "new_salary_minor_units" BIGINT,
    "reason" TEXT,
    "reference_number" VARCHAR(100),
    "approved_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hr_service_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hr_service_records_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hr_service_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "hr_service_records_tenant_id_staff_profile_id_fkey" FOREIGN KEY ("tenant_id", "staff_profile_id") REFERENCES "hr_staff_profiles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "hr_service_records_tenant_id_staff_profile_id_effective_date_idx" ON "hr_service_records"("tenant_id", "staff_profile_id", "effective_date");

-- 224. HR Staff Documents (Restricted Class & Encrypted)
CREATE TABLE "hr_documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "staff_profile_id" UUID NOT NULL,
    "document_type" "HrDocumentType" NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "storage_key" VARCHAR(255) NOT NULL,
    "file_size_bytes" INTEGER NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "checksum_sha256" VARCHAR(64) NOT NULL,
    "encrypted_payload" TEXT,
    "uploaded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hr_documents_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hr_documents_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hr_documents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "hr_documents_tenant_id_staff_profile_id_fkey" FOREIGN KEY ("tenant_id", "staff_profile_id") REFERENCES "hr_staff_profiles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "hr_documents_tenant_id_staff_profile_id_idx" ON "hr_documents"("tenant_id", "staff_profile_id");

-- 225. HR Document Access Logs (Mandatory View Logging)
CREATE TABLE "hr_document_access_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "staff_profile_id" UUID NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "actor_role" VARCHAR(64) NOT NULL,
    "ip_address" VARCHAR(45),
    "user_agent" VARCHAR(255),
    "access_reason" VARCHAR(255),
    "accessed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hr_document_access_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hr_document_access_logs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hr_document_access_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "hr_document_access_logs_tenant_id_document_id_fkey" FOREIGN KEY ("tenant_id", "document_id") REFERENCES "hr_documents"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "hr_document_access_logs_tenant_id_staff_profile_id_fkey" FOREIGN KEY ("tenant_id", "staff_profile_id") REFERENCES "hr_staff_profiles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "hr_document_access_logs_tenant_id_document_id_idx" ON "hr_document_access_logs"("tenant_id", "document_id");
CREATE INDEX "hr_document_access_logs_tenant_id_staff_profile_id_idx" ON "hr_document_access_logs"("tenant_id", "staff_profile_id");
CREATE INDEX "hr_document_access_logs_tenant_id_actor_user_id_idx" ON "hr_document_access_logs"("tenant_id", "actor_user_id");

-- 226. HR Leave Type Configurations
CREATE TABLE "hr_leave_type_configs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "name_bn" VARCHAR(100),
    "days_per_year" INTEGER NOT NULL,
    "is_paid" BOOLEAN NOT NULL DEFAULT true,
    "carry_forward_max_days" INTEGER NOT NULL DEFAULT 0,
    "requires_attachment" BOOLEAN NOT NULL DEFAULT false,
    "accrual_frequency" VARCHAR(30) NOT NULL DEFAULT 'ANNUAL',
    "allowed_gender" VARCHAR(20) NOT NULL DEFAULT 'ALL',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hr_leave_type_configs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hr_leave_type_configs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hr_leave_type_configs_tenant_id_code_key" UNIQUE ("tenant_id", "code"),
    CONSTRAINT "hr_leave_type_configs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 227. HR Staff Leave Balances
CREATE TABLE "hr_leave_balance_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "staff_profile_id" UUID NOT NULL,
    "leave_type_id" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "allocated_days" INTEGER NOT NULL,
    "used_days" INTEGER NOT NULL DEFAULT 0,
    "pending_days" INTEGER NOT NULL DEFAULT 0,
    "remaining_days" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hr_leave_balance_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hr_leave_balance_records_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hr_leave_balance_records_tenant_id_staff_profile_id_leave_type_id_year_key" UNIQUE ("tenant_id", "staff_profile_id", "leave_type_id", "year"),
    CONSTRAINT "hr_leave_balance_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "hr_leave_balance_records_tenant_id_staff_profile_id_fkey" FOREIGN KEY ("tenant_id", "staff_profile_id") REFERENCES "hr_staff_profiles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "hr_leave_balance_records_tenant_id_leave_type_id_fkey" FOREIGN KEY ("tenant_id", "leave_type_id") REFERENCES "hr_leave_type_configs"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "hr_leave_balance_records_tenant_id_staff_profile_id_idx" ON "hr_leave_balance_records"("tenant_id", "staff_profile_id");

-- 228. HR Leave Applications
CREATE TABLE "hr_leave_applications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "staff_profile_id" UUID NOT NULL,
    "leave_type_id" UUID NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "total_days" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "contact_during_leave" VARCHAR(100),
    "attachment_url" VARCHAR(500),
    "status" "HrLeaveStatus" NOT NULL DEFAULT 'SUBMITTED',
    "current_approval_level" INTEGER NOT NULL DEFAULT 1,
    "total_approval_levels" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hr_leave_applications_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hr_leave_applications_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hr_leave_applications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "hr_leave_applications_tenant_id_staff_profile_id_fkey" FOREIGN KEY ("tenant_id", "staff_profile_id") REFERENCES "hr_staff_profiles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "hr_leave_applications_tenant_id_leave_type_id_fkey" FOREIGN KEY ("tenant_id", "leave_type_id") REFERENCES "hr_leave_type_configs"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "hr_leave_applications_tenant_id_staff_profile_id_status_idx" ON "hr_leave_applications"("tenant_id", "staff_profile_id", "status");
CREATE INDEX "hr_leave_applications_tenant_id_status_idx" ON "hr_leave_applications"("tenant_id", "status");

-- 229. HR Leave Approval Chains
CREATE TABLE "hr_leave_approval_chains" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "level" INTEGER NOT NULL,
    "approver_role" VARCHAR(64) NOT NULL,
    "approver_user_id" UUID,
    "status" "HrApprovalStepStatus" NOT NULL DEFAULT 'PENDING',
    "action_date" TIMESTAMPTZ(6),
    "remarks" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hr_leave_approval_chains_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hr_leave_approval_chains_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hr_leave_approval_chains_tenant_id_application_id_level_key" UNIQUE ("tenant_id", "application_id", "level"),
    CONSTRAINT "hr_leave_approval_chains_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "hr_leave_approval_chains_tenant_id_application_id_fkey" FOREIGN KEY ("tenant_id", "application_id") REFERENCES "hr_leave_applications"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "hr_leave_approval_chains_tenant_id_application_id_idx" ON "hr_leave_approval_chains"("tenant_id", "application_id");

-- 230. HR Performance Review Cycles
CREATE TABLE "hr_performance_cycles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "cycle_type" "HrReviewCycleType" NOT NULL DEFAULT 'ANNUAL',
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "self_review_deadline" DATE,
    "manager_review_deadline" DATE,
    "status" "HrCycleStatus" NOT NULL DEFAULT 'DRAFT',
    "template_form" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hr_performance_cycles_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hr_performance_cycles_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hr_performance_cycles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "hr_performance_cycles_tenant_id_status_idx" ON "hr_performance_cycles"("tenant_id", "status");

-- 231. HR Performance Reviews
CREATE TABLE "hr_performance_reviews" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "cycle_id" UUID NOT NULL,
    "staff_profile_id" UUID NOT NULL,
    "reviewer_staff_profile_id" UUID NOT NULL,
    "status" "HrReviewStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "self_review" JSONB,
    "self_review_submitted_at" TIMESTAMPTZ(6),
    "manager_review" JSONB,
    "manager_review_submitted_at" TIMESTAMPTZ(6),
    "overall_score" DECIMAL(5, 2),
    "overall_rating" VARCHAR(50),
    "recommendations" TEXT,
    "finalized_at" TIMESTAMPTZ(6),
    "finalized_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hr_performance_reviews_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hr_performance_reviews_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "hr_performance_reviews_tenant_id_cycle_id_staff_profile_id_key" UNIQUE ("tenant_id", "cycle_id", "staff_profile_id"),
    CONSTRAINT "hr_performance_reviews_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "hr_performance_reviews_tenant_id_cycle_id_fkey" FOREIGN KEY ("tenant_id", "cycle_id") REFERENCES "hr_performance_cycles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "hr_performance_reviews_tenant_id_staff_profile_id_fkey" FOREIGN KEY ("tenant_id", "staff_profile_id") REFERENCES "hr_staff_profiles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "hr_performance_reviews_tenant_id_reviewer_staff_profile_id_fkey" FOREIGN KEY ("tenant_id", "reviewer_staff_profile_id") REFERENCES "hr_staff_profiles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "hr_performance_reviews_tenant_id_staff_profile_id_idx" ON "hr_performance_reviews"("tenant_id", "staff_profile_id");
CREATE INDEX "hr_performance_reviews_tenant_id_reviewer_staff_profile_id_idx" ON "hr_performance_reviews"("tenant_id", "reviewer_staff_profile_id");

-- 232. Recruitment Job Posts
CREATE TABLE "recruitment_job_posts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "job_code" VARCHAR(50) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "title_bn" VARCHAR(200),
    "department" VARCHAR(100) NOT NULL,
    "designation" VARCHAR(100) NOT NULL,
    "employment_type" "HrEmploymentType" NOT NULL DEFAULT 'PERMANENT',
    "vacancy_count" INTEGER NOT NULL DEFAULT 1,
    "job_description" TEXT NOT NULL,
    "requirements" TEXT NOT NULL,
    "min_experience_years" INTEGER NOT NULL DEFAULT 0,
    "salary_range" VARCHAR(100),
    "application_deadline" DATE NOT NULL,
    "status" "RecruitmentJobStatus" NOT NULL DEFAULT 'DRAFT',
    "is_public" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" UUID NOT NULL,
    "published_at" TIMESTAMPTZ(6),
    "closed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recruitment_job_posts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "recruitment_job_posts_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "recruitment_job_posts_tenant_id_job_code_key" UNIQUE ("tenant_id", "job_code"),
    CONSTRAINT "recruitment_job_posts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "recruitment_job_posts_tenant_id_status_is_public_idx" ON "recruitment_job_posts"("tenant_id", "status", "is_public");

-- 233. Recruitment Applicants
CREATE TABLE "recruitment_applicants" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "job_post_id" UUID NOT NULL,
    "applicant_number" VARCHAR(50) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "email" VARCHAR(120) NOT NULL,
    "phone_cipher" TEXT NOT NULL,
    "phone_bidx" VARCHAR(64) NOT NULL,
    "highest_qualification" VARCHAR(150) NOT NULL,
    "experience_years" INTEGER NOT NULL DEFAULT 0,
    "cover_letter" TEXT,
    "cv_file_name" VARCHAR(255) NOT NULL,
    "cv_storage_key" VARCHAR(255) NOT NULL,
    "cv_file_size_bytes" INTEGER NOT NULL,
    "cv_mime_type" VARCHAR(100) NOT NULL,
    "stage" "ApplicantStage" NOT NULL DEFAULT 'APPLIED',
    "rating" INTEGER,
    "rejection_reason" TEXT,
    "hired_staff_profile_id" UUID,
    "hired_at" TIMESTAMPTZ(6),
    "is_anonymized" BOOLEAN NOT NULL DEFAULT false,
    "anonymized_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recruitment_applicants_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "recruitment_applicants_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "recruitment_applicants_tenant_id_applicant_number_key" UNIQUE ("tenant_id", "applicant_number"),
    CONSTRAINT "recruitment_applicants_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "recruitment_applicants_tenant_id_job_post_id_fkey" FOREIGN KEY ("tenant_id", "job_post_id") REFERENCES "recruitment_job_posts"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "recruitment_applicants_tenant_id_job_post_id_stage_idx" ON "recruitment_applicants"("tenant_id", "job_post_id", "stage");
CREATE INDEX "recruitment_applicants_tenant_id_phone_bidx_idx" ON "recruitment_applicants"("tenant_id", "phone_bidx");
CREATE INDEX "recruitment_applicants_tenant_id_is_anonymized_created_at_idx" ON "recruitment_applicants"("tenant_id", "is_anonymized", "created_at");

-- 234. Recruitment Interview Notes (Confidential)
CREATE TABLE "recruitment_interview_notes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "applicant_id" UUID NOT NULL,
    "interviewer_user_id" UUID NOT NULL,
    "interviewer_name" VARCHAR(150) NOT NULL,
    "round_name" VARCHAR(100) NOT NULL,
    "score" INTEGER,
    "notes" TEXT NOT NULL,
    "recommendation" "InterviewRecommendation" NOT NULL DEFAULT 'MAYBE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recruitment_interview_notes_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "recruitment_interview_notes_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "recruitment_interview_notes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "recruitment_interview_notes_tenant_id_applicant_id_fkey" FOREIGN KEY ("tenant_id", "applicant_id") REFERENCES "recruitment_applicants"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "recruitment_interview_notes_tenant_id_applicant_id_idx" ON "recruitment_interview_notes"("tenant_id", "applicant_id");

-- 235. Recruitment Offer Letters
CREATE TABLE "recruitment_offer_letters" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "applicant_id" UUID NOT NULL,
    "designation" VARCHAR(100) NOT NULL,
    "department" VARCHAR(100) NOT NULL,
    "employment_type" "HrEmploymentType" NOT NULL DEFAULT 'PERMANENT',
    "offered_gross_salary_minor_units" BIGINT NOT NULL,
    "offered_joining_date" DATE NOT NULL,
    "acceptance_deadline" DATE NOT NULL,
    "terms" TEXT,
    "status" "OfferLetterStatus" NOT NULL DEFAULT 'ISSUED',
    "issued_by_id" UUID NOT NULL,
    "issued_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accepted_at" TIMESTAMPTZ(6),
    "pdf_buffer_checksum" VARCHAR(64),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recruitment_offer_letters_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "recruitment_offer_letters_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "recruitment_offer_letters_tenant_id_applicant_id_key" UNIQUE ("tenant_id", "applicant_id"),
    CONSTRAINT "recruitment_offer_letters_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "recruitment_offer_letters_tenant_id_applicant_id_fkey" FOREIGN KEY ("tenant_id", "applicant_id") REFERENCES "recruitment_applicants"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 236. Recruitment Configuration
CREATE TABLE "recruitment_configs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "retention_months" INTEGER NOT NULL DEFAULT 12,
    "auto_anonymize" BOOLEAN NOT NULL DEFAULT true,
    "max_cv_size_bytes" INTEGER NOT NULL DEFAULT 5242880,
    "allowed_mime_types" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recruitment_configs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "recruitment_configs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "recruitment_configs_tenant_id_key" UNIQUE ("tenant_id"),
    CONSTRAINT "recruitment_configs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 3. Enable and Force Row Level Security with Policies

-- 222. hr_staff_profiles
ALTER TABLE "hr_staff_profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_staff_profiles" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_hr_staff_profiles" ON "hr_staff_profiles"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 223. hr_service_records
ALTER TABLE "hr_service_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_service_records" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_hr_service_records" ON "hr_service_records"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 224. hr_documents
ALTER TABLE "hr_documents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_documents" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_hr_documents" ON "hr_documents"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 225. hr_document_access_logs
ALTER TABLE "hr_document_access_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_document_access_logs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_hr_document_access_logs" ON "hr_document_access_logs"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 226. hr_leave_type_configs
ALTER TABLE "hr_leave_type_configs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_leave_type_configs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_hr_leave_type_configs" ON "hr_leave_type_configs"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 227. hr_leave_balance_records
ALTER TABLE "hr_leave_balance_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_leave_balance_records" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_hr_leave_balance_records" ON "hr_leave_balance_records"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 228. hr_leave_applications
ALTER TABLE "hr_leave_applications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_leave_applications" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_hr_leave_applications" ON "hr_leave_applications"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 229. hr_leave_approval_chains
ALTER TABLE "hr_leave_approval_chains" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_leave_approval_chains" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_hr_leave_approval_chains" ON "hr_leave_approval_chains"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 230. hr_performance_cycles
ALTER TABLE "hr_performance_cycles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_performance_cycles" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_hr_performance_cycles" ON "hr_performance_cycles"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 231. hr_performance_reviews
ALTER TABLE "hr_performance_reviews" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_performance_reviews" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_hr_performance_reviews" ON "hr_performance_reviews"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 232. recruitment_job_posts
ALTER TABLE "recruitment_job_posts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "recruitment_job_posts" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_recruitment_job_posts" ON "recruitment_job_posts"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 233. recruitment_applicants
ALTER TABLE "recruitment_applicants" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "recruitment_applicants" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_recruitment_applicants" ON "recruitment_applicants"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 234. recruitment_interview_notes
ALTER TABLE "recruitment_interview_notes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "recruitment_interview_notes" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_recruitment_interview_notes" ON "recruitment_interview_notes"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 235. recruitment_offer_letters
ALTER TABLE "recruitment_offer_letters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "recruitment_offer_letters" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_recruitment_offer_letters" ON "recruitment_offer_letters"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 236. recruitment_configs
ALTER TABLE "recruitment_configs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "recruitment_configs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_recruitment_configs" ON "recruitment_configs"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 4. Grants to app_runtime
GRANT ALL ON TABLE "hr_staff_profiles" TO app_runtime;
GRANT ALL ON TABLE "hr_service_records" TO app_runtime;
GRANT ALL ON TABLE "hr_documents" TO app_runtime;
GRANT ALL ON TABLE "hr_document_access_logs" TO app_runtime;
GRANT ALL ON TABLE "hr_leave_type_configs" TO app_runtime;
GRANT ALL ON TABLE "hr_leave_balance_records" TO app_runtime;
GRANT ALL ON TABLE "hr_leave_applications" TO app_runtime;
GRANT ALL ON TABLE "hr_leave_approval_chains" TO app_runtime;
GRANT ALL ON TABLE "hr_performance_cycles" TO app_runtime;
GRANT ALL ON TABLE "hr_performance_reviews" TO app_runtime;
GRANT ALL ON TABLE "recruitment_job_posts" TO app_runtime;
GRANT ALL ON TABLE "recruitment_applicants" TO app_runtime;
GRANT ALL ON TABLE "recruitment_interview_notes" TO app_runtime;
GRANT ALL ON TABLE "recruitment_offer_letters" TO app_runtime;
GRANT ALL ON TABLE "recruitment_configs" TO app_runtime;
