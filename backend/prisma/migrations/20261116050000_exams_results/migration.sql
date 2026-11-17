-- ==============================================================================
-- Migration: 20261116050000_exams_results
-- Description: Exams & Results module schema with forced RLS, composite foreign
--              keys, and strict app_runtime DML grants.
-- ==============================================================================

-- 1. Create Enums
CREATE TYPE "ExamType" AS ENUM ('CLASS_TEST', 'TERM', 'FINAL', 'BOARD_STYLE');
CREATE TYPE "ExamStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'ONGOING', 'COMPLETED');
CREATE TYPE "MarksSubmissionStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'REVIEWED', 'LOCKED');
CREATE TYPE "AmendmentStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- 2. Create Table: exams
CREATE TABLE "exams" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "term_id" UUID,
    "name" VARCHAR(150) NOT NULL,
    "exam_type" "ExamType" NOT NULL DEFAULT 'TERM',
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "grading_policy_id" UUID NOT NULL,
    "status" "ExamStatus" NOT NULL DEFAULT 'DRAFT',
    "description" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exams_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "exams_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "exams_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exams_academic_year_fkey" FOREIGN KEY ("tenant_id", "academic_year_id") REFERENCES "academic_years"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exams_term_fkey" FOREIGN KEY ("tenant_id", "term_id") REFERENCES "terms"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "exams_grading_policy_fkey" FOREIGN KEY ("tenant_id", "grading_policy_id") REFERENCES "grading_policies"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "exams_tenant_id_idx" ON "exams"("tenant_id");
CREATE INDEX "exams_tenant_id_academic_year_id_idx" ON "exams"("tenant_id", "academic_year_id");
CREATE INDEX "exams_tenant_id_status_idx" ON "exams"("tenant_id", "status");

-- 3. Create Table: exam_schedules
CREATE TABLE "exam_schedules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "exam_id" UUID NOT NULL,
    "level_id" UUID NOT NULL,
    "section_id" UUID,
    "subject_id" UUID NOT NULL,
    "exam_date" DATE NOT NULL,
    "start_time" VARCHAR(10) NOT NULL,
    "end_time" VARCHAR(10) NOT NULL,
    "room_number" VARCHAR(50),
    "max_marks" INTEGER NOT NULL DEFAULT 10000,
    "pass_marks" INTEGER NOT NULL DEFAULT 3300,
    "marks_distribution" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_schedules_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "exam_schedules_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "exam_schedules_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exam_schedules_exam_fkey" FOREIGN KEY ("tenant_id", "exam_id") REFERENCES "exams"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exam_schedules_level_fkey" FOREIGN KEY ("tenant_id", "level_id") REFERENCES "levels"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exam_schedules_section_fkey" FOREIGN KEY ("tenant_id", "section_id") REFERENCES "sections"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "exam_schedules_subject_fkey" FOREIGN KEY ("tenant_id", "subject_id") REFERENCES "subjects"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "exam_schedules_tenant_id_idx" ON "exam_schedules"("tenant_id");
CREATE INDEX "exam_schedules_tenant_id_exam_id_idx" ON "exam_schedules"("tenant_id", "exam_id");
CREATE INDEX "exam_schedules_tenant_id_level_id_section_id_idx" ON "exam_schedules"("tenant_id", "level_id", "section_id");

-- 4. Create Table: exam_marks_submissions
CREATE TABLE "exam_marks_submissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "exam_id" UUID NOT NULL,
    "exam_schedule_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "status" "MarksSubmissionStatus" NOT NULL DEFAULT 'DRAFT',
    "submitted_at" TIMESTAMPTZ(6),
    "submitted_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "reviewed_by_id" UUID,
    "review_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_marks_submissions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "exam_marks_submissions_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "exam_marks_submissions_unique_target" UNIQUE ("tenant_id", "exam_schedule_id", "section_id", "subject_id"),
    CONSTRAINT "exam_marks_submissions_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exam_marks_submissions_exam_fkey" FOREIGN KEY ("tenant_id", "exam_id") REFERENCES "exams"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exam_marks_submissions_exam_schedule_fkey" FOREIGN KEY ("tenant_id", "exam_schedule_id") REFERENCES "exam_schedules"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exam_marks_submissions_section_fkey" FOREIGN KEY ("tenant_id", "section_id") REFERENCES "sections"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exam_marks_submissions_subject_fkey" FOREIGN KEY ("tenant_id", "subject_id") REFERENCES "subjects"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exam_marks_submissions_teacher_fkey" FOREIGN KEY ("tenant_id", "teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "exam_marks_submissions_tenant_id_idx" ON "exam_marks_submissions"("tenant_id");
CREATE INDEX "exam_marks_submissions_tenant_id_teacher_id_idx" ON "exam_marks_submissions"("tenant_id", "teacher_id");

-- 5. Create Table: exam_marks
CREATE TABLE "exam_marks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "exam_id" UUID NOT NULL,
    "exam_schedule_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "component_marks" JSONB NOT NULL DEFAULT '[]',
    "total_obtained" INTEGER NOT NULL,
    "total_max" INTEGER NOT NULL,
    "grade_point" INTEGER NOT NULL,
    "letter_grade" VARCHAR(10) NOT NULL,
    "is_pass" BOOLEAN NOT NULL DEFAULT true,
    "is_absent" BOOLEAN NOT NULL DEFAULT false,
    "is_withheld" BOOLEAN NOT NULL DEFAULT false,
    "entered_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_marks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "exam_marks_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "exam_marks_unique_entry" UNIQUE ("tenant_id", "exam_id", "exam_schedule_id", "student_id"),
    CONSTRAINT "exam_marks_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exam_marks_exam_fkey" FOREIGN KEY ("tenant_id", "exam_id") REFERENCES "exams"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exam_marks_exam_schedule_fkey" FOREIGN KEY ("tenant_id", "exam_schedule_id") REFERENCES "exam_schedules"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exam_marks_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exam_marks_subject_fkey" FOREIGN KEY ("tenant_id", "subject_id") REFERENCES "subjects"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "exam_marks_tenant_id_idx" ON "exam_marks"("tenant_id");
CREATE INDEX "exam_marks_tenant_id_student_id_idx" ON "exam_marks"("tenant_id", "student_id");

-- 6. Create Table: exam_results
CREATE TABLE "exam_results" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "exam_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "enrollment_id" UUID,
    "grading_policy_id" UUID NOT NULL,
    "grading_policy_version" INTEGER NOT NULL,
    "total_max_marks" INTEGER NOT NULL,
    "total_obtained_marks" INTEGER NOT NULL,
    "gpa" INTEGER NOT NULL,
    "letter_grade" VARCHAR(10) NOT NULL,
    "is_pass" BOOLEAN NOT NULL,
    "merit_position" INTEGER,
    "tabulation_data" JSONB NOT NULL DEFAULT '{}',
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "published_at" TIMESTAMPTZ(6),
    "published_by_id" UUID,
    "verification_code" VARCHAR(64) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_results_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "exam_results_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "exam_results_unique_student" UNIQUE ("tenant_id", "exam_id", "student_id"),
    CONSTRAINT "exam_results_verification_code_key" UNIQUE ("verification_code"),
    CONSTRAINT "exam_results_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exam_results_exam_fkey" FOREIGN KEY ("tenant_id", "exam_id") REFERENCES "exams"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exam_results_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exam_results_grading_policy_fkey" FOREIGN KEY ("tenant_id", "grading_policy_id") REFERENCES "grading_policies"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "exam_results_tenant_id_idx" ON "exam_results"("tenant_id");
CREATE INDEX "exam_results_tenant_id_student_id_idx" ON "exam_results"("tenant_id", "student_id");
CREATE INDEX "exam_results_verification_code_idx" ON "exam_results"("verification_code");

-- 7. Create Table: exam_result_amendments
CREATE TABLE "exam_result_amendments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "exam_result_id" UUID NOT NULL,
    "exam_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "requested_by_id" UUID NOT NULL,
    "approved_by_id" UUID,
    "status" "AmendmentStatus" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT NOT NULL,
    "old_marks_data" JSONB NOT NULL DEFAULT '{}',
    "new_marks_data" JSONB NOT NULL DEFAULT '{}',
    "old_gpa" INTEGER NOT NULL,
    "new_gpa" INTEGER NOT NULL,
    "old_letter_grade" VARCHAR(10) NOT NULL,
    "new_letter_grade" VARCHAR(10) NOT NULL,
    "approved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_result_amendments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "exam_result_amendments_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "exam_result_amendments_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exam_result_amendments_exam_result_fkey" FOREIGN KEY ("tenant_id", "exam_result_id") REFERENCES "exam_results"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exam_result_amendments_exam_fkey" FOREIGN KEY ("tenant_id", "exam_id") REFERENCES "exams"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exam_result_amendments_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "exam_result_amendments_tenant_id_idx" ON "exam_result_amendments"("tenant_id");
CREATE INDEX "exam_result_amendments_tenant_id_exam_result_id_idx" ON "exam_result_amendments"("tenant_id", "exam_result_id");

-- 8. Enable & FORCE Row Level Security (RLS) on all 6 tables
ALTER TABLE "exams" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "exams" FORCE ROW LEVEL SECURITY;

ALTER TABLE "exam_schedules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "exam_schedules" FORCE ROW LEVEL SECURITY;

ALTER TABLE "exam_marks_submissions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "exam_marks_submissions" FORCE ROW LEVEL SECURITY;

ALTER TABLE "exam_marks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "exam_marks" FORCE ROW LEVEL SECURITY;

ALTER TABLE "exam_results" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "exam_results" FORCE ROW LEVEL SECURITY;

ALTER TABLE "exam_result_amendments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "exam_result_amendments" FORCE ROW LEVEL SECURITY;

-- 9. Create Strict RLS Policies for Tenant Isolation
CREATE POLICY "tenant_isolation_policy" ON "exams"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "tenant_isolation_policy" ON "exam_schedules"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "tenant_isolation_policy" ON "exam_marks_submissions"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "tenant_isolation_policy" ON "exam_marks"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "tenant_isolation_policy" ON "exam_results"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "tenant_isolation_policy" ON "exam_result_amendments"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 10. Grant permissions to app_runtime role
GRANT SELECT, INSERT, UPDATE, DELETE ON "exams" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "exam_schedules" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "exam_marks_submissions" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "exam_marks" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "exam_results" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "exam_result_amendments" TO app_runtime;
