-- ============================================================================
-- Migration: 20261119000000_semester_system_and_course_registration
-- Domains: Higher Education / Polytechnic Semester System & Course Registration
-- Rules: Strict Multi-Tenancy, Forced RLS, Composite Foreign Keys, app_runtime GRANTs
-- ============================================================================

-- 1. academic_programs
CREATE TABLE IF NOT EXISTS "academic_programs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "department_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name_en" VARCHAR(150) NOT NULL,
    "name_bn" VARCHAR(150) NOT NULL,
    "degree_type" VARCHAR(50) NOT NULL,
    "total_credits_required" DECIMAL(6, 2) NOT NULL DEFAULT 140.00,
    "duration_years" INTEGER NOT NULL DEFAULT 4,
    "total_semesters" INTEGER NOT NULL DEFAULT 8,
    "passing_cgpa" DECIMAL(3, 2) NOT NULL DEFAULT 2.00,
    "institution_type" VARCHAR(50) NOT NULL DEFAULT 'COLLEGE',
    "status" VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "academic_programs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "academic_programs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "academic_programs_tenant_id_code_key" UNIQUE ("tenant_id", "code"),
    CONSTRAINT "fk_academic_programs_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_academic_programs_department" FOREIGN KEY ("tenant_id", "department_id") REFERENCES "departments"("tenant_id", "id") ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS "academic_programs_tenant_dept_idx" ON "academic_programs"("tenant_id", "department_id");
CREATE INDEX IF NOT EXISTS "academic_programs_tenant_type_idx" ON "academic_programs"("tenant_id", "institution_type");

-- 3. curriculums
CREATE TABLE IF NOT EXISTS "curriculums" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "regulation_year" INTEGER NOT NULL,
    "name_en" VARCHAR(150) NOT NULL,
    "name_bn" VARCHAR(150) NOT NULL,
    "min_credit_per_semester" DECIMAL(5, 2) NOT NULL DEFAULT 12.00,
    "max_credit_per_semester" DECIMAL(5, 2) NOT NULL DEFAULT 24.00,
    "total_credits" DECIMAL(6, 2) NOT NULL DEFAULT 148.00,
    "grading_scale_id" UUID,
    "grading_policy_id" UUID,
    "template_type" VARCHAR(50) NOT NULL DEFAULT 'NATIONAL_UNIVERSITY',
    "retake_policy" VARCHAR(50) NOT NULL DEFAULT 'HIGHEST_GRADE',
    "retake_grade_cap" DECIMAL(3, 2) DEFAULT 2.50,
    "max_improvement_attempts" INTEGER NOT NULL DEFAULT 2,
    "probation_cgpa_threshold" DECIMAL(3, 2) NOT NULL DEFAULT 2.00,
    "status" VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "curriculums_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "curriculums_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "curriculums_tenant_program_year_key" UNIQUE ("tenant_id", "program_id", "regulation_year"),
    CONSTRAINT "fk_curriculums_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_curriculums_program" FOREIGN KEY ("tenant_id", "program_id") REFERENCES "academic_programs"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "curriculums_tenant_prog_idx" ON "curriculums"("tenant_id", "program_id");

-- 4. curriculum_courses
CREATE TABLE IF NOT EXISTS "curriculum_courses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "curriculum_id" UUID NOT NULL,
    "course_code" VARCHAR(50) NOT NULL,
    "course_title_en" VARCHAR(200) NOT NULL,
    "course_title_bn" VARCHAR(200) NOT NULL,
    "credit_hours" DECIMAL(4, 2) NOT NULL DEFAULT 3.00,
    "course_type" VARCHAR(30) NOT NULL DEFAULT 'THEORY',
    "semester_number" INTEGER NOT NULL DEFAULT 1,
    "is_elective" BOOLEAN NOT NULL DEFAULT false,
    "elective_group_id" VARCHAR(50),
    "continuous_max_marks" DECIMAL(5, 2) NOT NULL DEFAULT 40.00,
    "theory_final_max_marks" DECIMAL(5, 2) NOT NULL DEFAULT 60.00,
    "practical_max_marks" DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    "pass_percentage_continuous" DECIMAL(5, 2) NOT NULL DEFAULT 40.00,
    "pass_percentage_theory" DECIMAL(5, 2) NOT NULL DEFAULT 40.00,
    "pass_percentage_practical" DECIMAL(5, 2) NOT NULL DEFAULT 40.00,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "curriculum_courses_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "curriculum_courses_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "curriculum_courses_tenant_curr_code_key" UNIQUE ("tenant_id", "curriculum_id", "course_code"),
    CONSTRAINT "fk_curriculum_courses_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_curriculum_courses_curriculum" FOREIGN KEY ("tenant_id", "curriculum_id") REFERENCES "curriculums"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "curriculum_courses_tenant_sem_idx" ON "curriculum_courses"("tenant_id", "semester_number");

-- 5. course_prerequisites
CREATE TABLE IF NOT EXISTS "course_prerequisites" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "curriculum_course_id" UUID NOT NULL,
    "prerequisite_course_code" VARCHAR(50) NOT NULL,
    "min_grade_point" DECIMAL(3, 2) NOT NULL DEFAULT 2.00,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_prerequisites_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "course_prerequisites_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "course_prerequisites_tenant_course_prereq_key" UNIQUE ("tenant_id", "curriculum_course_id", "prerequisite_course_code"),
    CONSTRAINT "fk_course_prerequisites_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_course_prerequisites_course" FOREIGN KEY ("tenant_id", "curriculum_course_id") REFERENCES "curriculum_courses"("tenant_id", "id") ON DELETE CASCADE
);

-- 6. course_offerings
CREATE TABLE IF NOT EXISTS "course_offerings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "term_code" VARCHAR(50) NOT NULL,
    "curriculum_course_id" UUID NOT NULL,
    "section_name" VARCHAR(50) NOT NULL DEFAULT 'A',
    "teacher_id" UUID,
    "capacity" INTEGER NOT NULL DEFAULT 40,
    "enrolled_count" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "course_offerings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "course_offerings_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "course_offerings_tenant_term_course_sec_key" UNIQUE ("tenant_id", "academic_year_id", "term_code", "curriculum_course_id", "section_name"),
    CONSTRAINT "fk_course_offerings_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_course_offerings_course" FOREIGN KEY ("tenant_id", "curriculum_course_id") REFERENCES "curriculum_courses"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "course_offerings_tenant_term_idx" ON "course_offerings"("tenant_id", "term_code");

-- 7. registration_windows
CREATE TABLE IF NOT EXISTS "registration_windows" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "term_code" VARCHAR(50) NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "start_date" TIMESTAMPTZ(6) NOT NULL,
    "end_date" TIMESTAMPTZ(6) NOT NULL,
    "add_drop_deadline" TIMESTAMPTZ(6) NOT NULL,
    "check_dues_cleared" BOOLEAN NOT NULL DEFAULT true,
    "allow_late_registration" BOOLEAN NOT NULL DEFAULT false,
    "status" VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "registration_windows_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "registration_windows_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "registration_windows_tenant_year_term_key" UNIQUE ("tenant_id", "academic_year_id", "term_code"),
    CONSTRAINT "fk_registration_windows_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

-- 8. student_course_registrations
CREATE TABLE IF NOT EXISTS "student_course_registrations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "course_offering_id" UUID NOT NULL,
    "curriculum_course_id" UUID NOT NULL,
    "registration_window_id" UUID NOT NULL,
    "term_code" VARCHAR(50) NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'REGISTERED',
    "is_retake" BOOLEAN NOT NULL DEFAULT false,
    "is_improvement" BOOLEAN NOT NULL DEFAULT false,
    "registered_by_id" UUID NOT NULL,
    "registration_type" VARCHAR(30) NOT NULL DEFAULT 'SELF',
    "override_reason" TEXT,
    "dropped_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "student_course_registrations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "student_course_registrations_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "student_course_registrations_tenant_student_offering_key" UNIQUE ("tenant_id", "student_id", "course_offering_id"),
    CONSTRAINT "fk_student_course_reg_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_student_course_reg_offering" FOREIGN KEY ("tenant_id", "course_offering_id") REFERENCES "course_offerings"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_student_course_reg_course" FOREIGN KEY ("tenant_id", "curriculum_course_id") REFERENCES "curriculum_courses"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_student_course_reg_window" FOREIGN KEY ("tenant_id", "registration_window_id") REFERENCES "registration_windows"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "student_course_reg_tenant_std_term_idx" ON "student_course_registrations"("tenant_id", "student_id", "term_code");

-- 9. registration_audit_logs
CREATE TABLE IF NOT EXISTS "registration_audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "course_offering_id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "action" VARCHAR(50) NOT NULL,
    "reason" TEXT,
    "ip_address" VARCHAR(45),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registration_audit_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "registration_audit_logs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_registration_audit_logs_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "registration_audit_logs_tenant_student_idx" ON "registration_audit_logs"("tenant_id", "student_id");

-- 10. student_semester_results
CREATE TABLE IF NOT EXISTS "student_semester_results" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "curriculum_id" UUID NOT NULL,
    "term_code" VARCHAR(50) NOT NULL,
    "semester_number" INTEGER NOT NULL,
    "credits_attempted" DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    "credits_earned" DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    "sgpa" DECIMAL(3, 2) NOT NULL DEFAULT 0.00,
    "cgpa" DECIMAL(3, 2) NOT NULL DEFAULT 0.00,
    "cumulative_credits_earned" DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
    "academic_standing" VARCHAR(30) NOT NULL DEFAULT 'NORMAL',
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "published_at" TIMESTAMPTZ(6),
    "published_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_semester_results_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "student_semester_results_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "student_semester_results_tenant_student_term_key" UNIQUE ("tenant_id", "student_id", "term_code"),
    CONSTRAINT "fk_student_sem_results_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_student_sem_results_curriculum" FOREIGN KEY ("tenant_id", "curriculum_id") REFERENCES "curriculums"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "student_sem_results_tenant_student_idx" ON "student_semester_results"("tenant_id", "student_id");

-- 11. student_course_grades
CREATE TABLE IF NOT EXISTS "student_course_grades" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "semester_result_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "curriculum_course_id" UUID NOT NULL,
    "term_code" VARCHAR(50) NOT NULL,
    "credit_hours" DECIMAL(4, 2) NOT NULL,
    "continuous_marks" DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    "theory_final_marks" DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    "practical_marks" DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    "total_marks" DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    "is_component_failed" BOOLEAN NOT NULL DEFAULT false,
    "letter_grade" VARCHAR(10) NOT NULL DEFAULT 'F',
    "grade_point" DECIMAL(3, 2) NOT NULL DEFAULT 0.00,
    "is_retake" BOOLEAN NOT NULL DEFAULT false,
    "is_improvement" BOOLEAN NOT NULL DEFAULT false,
    "effective_in_cgpa" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_course_grades_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "student_course_grades_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "student_course_grades_tenant_std_course_term_key" UNIQUE ("tenant_id", "student_id", "curriculum_course_id", "term_code"),
    CONSTRAINT "fk_student_course_grades_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_student_course_grades_result" FOREIGN KEY ("tenant_id", "semester_result_id") REFERENCES "student_semester_results"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_student_course_grades_course" FOREIGN KEY ("tenant_id", "curriculum_course_id") REFERENCES "curriculum_courses"("tenant_id", "id") ON DELETE CASCADE
);

-- 12. semester_result_amendments
CREATE TABLE IF NOT EXISTS "semester_result_amendments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "semester_result_id" UUID NOT NULL,
    "course_grade_id" UUID,
    "requested_by_id" UUID NOT NULL,
    "approved_by_id" UUID,
    "reason" TEXT NOT NULL,
    "previous_grade_point" DECIMAL(3, 2) NOT NULL,
    "new_grade_point" DECIMAL(3, 2) NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "semester_result_amendments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "semester_result_amendments_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_result_amendments_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_result_amendments_result" FOREIGN KEY ("tenant_id", "semester_result_id") REFERENCES "student_semester_results"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_result_amendments_grade" FOREIGN KEY ("tenant_id", "course_grade_id") REFERENCES "student_course_grades"("tenant_id", "id") ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS "semester_result_amendments_tenant_res_idx" ON "semester_result_amendments"("tenant_id", "semester_result_id");

-- 13. academic_transcripts
CREATE TABLE IF NOT EXISTS "academic_transcripts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "curriculum_id" UUID NOT NULL,
    "transcript_number" VARCHAR(50) NOT NULL,
    "verification_token" VARCHAR(100) NOT NULL,
    "issued_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issued_by_id" UUID NOT NULL,
    "total_credits_earned" DECIMAL(6, 2) NOT NULL,
    "final_cgpa" DECIMAL(3, 2) NOT NULL,
    "academic_standing" VARCHAR(30) NOT NULL,
    "graduation_date" DATE,
    "language" VARCHAR(10) NOT NULL DEFAULT 'en',
    "is_valid" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_transcripts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "academic_transcripts_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "academic_transcripts_tenant_number_key" UNIQUE ("tenant_id", "transcript_number"),
    CONSTRAINT "academic_transcripts_tenant_token_key" UNIQUE ("tenant_id", "verification_token"),
    CONSTRAINT "fk_academic_transcripts_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_academic_transcripts_curriculum" FOREIGN KEY ("tenant_id", "curriculum_id") REFERENCES "curriculums"("tenant_id", "id") ON DELETE CASCADE
);

-- 14. transcript_sequences
CREATE TABLE IF NOT EXISTS "transcript_sequences" (
    "tenant_id" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "last_number" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "transcript_sequences_pkey" PRIMARY KEY ("tenant_id", "year"),
    CONSTRAINT "fk_transcript_sequences_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) & POLICIES (FORCED ON ALL TENANT TABLES)
-- ============================================================================

-- 1. academic_programs
ALTER TABLE "academic_programs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "academic_programs" FORCE ROW LEVEL SECURITY;
CREATE POLICY academic_programs_tenant_isolation_policy ON "academic_programs"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 3. curriculums
ALTER TABLE "curriculums" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "curriculums" FORCE ROW LEVEL SECURITY;
CREATE POLICY curriculums_tenant_isolation_policy ON "curriculums"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 4. curriculum_courses
ALTER TABLE "curriculum_courses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "curriculum_courses" FORCE ROW LEVEL SECURITY;
CREATE POLICY curriculum_courses_tenant_isolation_policy ON "curriculum_courses"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 5. course_prerequisites
ALTER TABLE "course_prerequisites" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "course_prerequisites" FORCE ROW LEVEL SECURITY;
CREATE POLICY course_prerequisites_tenant_isolation_policy ON "course_prerequisites"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 6. course_offerings
ALTER TABLE "course_offerings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "course_offerings" FORCE ROW LEVEL SECURITY;
CREATE POLICY course_offerings_tenant_isolation_policy ON "course_offerings"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 7. registration_windows
ALTER TABLE "registration_windows" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "registration_windows" FORCE ROW LEVEL SECURITY;
CREATE POLICY registration_windows_tenant_isolation_policy ON "registration_windows"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 8. student_course_registrations
ALTER TABLE "student_course_registrations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "student_course_registrations" FORCE ROW LEVEL SECURITY;
CREATE POLICY student_course_registrations_tenant_isolation_policy ON "student_course_registrations"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 9. registration_audit_logs
ALTER TABLE "registration_audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "registration_audit_logs" FORCE ROW LEVEL SECURITY;
CREATE POLICY registration_audit_logs_tenant_isolation_policy ON "registration_audit_logs"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 10. student_semester_results
ALTER TABLE "student_semester_results" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "student_semester_results" FORCE ROW LEVEL SECURITY;
CREATE POLICY student_semester_results_tenant_isolation_policy ON "student_semester_results"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 11. student_course_grades
ALTER TABLE "student_course_grades" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "student_course_grades" FORCE ROW LEVEL SECURITY;
CREATE POLICY student_course_grades_tenant_isolation_policy ON "student_course_grades"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 12. semester_result_amendments
ALTER TABLE "semester_result_amendments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "semester_result_amendments" FORCE ROW LEVEL SECURITY;
CREATE POLICY semester_result_amendments_tenant_isolation_policy ON "semester_result_amendments"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 13. academic_transcripts
ALTER TABLE "academic_transcripts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "academic_transcripts" FORCE ROW LEVEL SECURITY;
CREATE POLICY academic_transcripts_tenant_isolation_policy ON "academic_transcripts"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 14. transcript_sequences
ALTER TABLE "transcript_sequences" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transcript_sequences" FORCE ROW LEVEL SECURITY;
CREATE POLICY transcript_sequences_tenant_isolation_policy ON "transcript_sequences"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- ============================================================================
-- GRANTS TO app_runtime ROLE
-- ============================================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON "academic_programs" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "curriculums" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "curriculum_courses" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "course_prerequisites" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "course_offerings" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "registration_windows" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "student_course_registrations" TO app_runtime;
REVOKE UPDATE, DELETE, TRUNCATE ON "registration_audit_logs" FROM app_runtime, app_jobs, PUBLIC;
GRANT SELECT, INSERT ON "registration_audit_logs" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "student_semester_results" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "student_course_grades" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "semester_result_amendments" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "academic_transcripts" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "transcript_sequences" TO app_runtime;
