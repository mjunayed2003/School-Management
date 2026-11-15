-- ==============================================================================
-- Migration: 20261115050000_academic_structure
-- Description:
-- 1. Create tables for Academic Structure module:
--    - academic_years, terms, levels, shifts, departments, subject_groups,
--      subjects, sections, level_subjects, section_subject_teachers.
-- 2. Enforce strictly one active academic year per tenant using a partial unique index.
-- 3. Enforce Row-Level Security (ENABLE & FORCE RLS) with tenant isolation policy.
-- 4. Composite unique keys (tenant_id, id) & composite FKs to prevent cross-tenant leaks.
-- 5. Revoke PUBLIC access and grant explicit DML privileges to app_runtime and app_jobs.
-- ==============================================================================

-- 1. Enums
DO $$ BEGIN
  CREATE TYPE "AcademicYearStatus" AS ENUM ('PLANNED', 'ACTIVE', 'CLOSED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "SubjectType" AS ENUM ('THEORY', 'PRACTICAL', 'BOTH');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 2. Academic Years Table
CREATE TABLE IF NOT EXISTS "academic_years" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "start_date" DATE NOT NULL,
  "end_date" DATE NOT NULL,
  "status" "AcademicYearStatus" NOT NULL DEFAULT 'PLANNED',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "academic_years_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "academic_years_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "academic_years_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "academic_years_tenant_id_name_key" UNIQUE ("tenant_id", "name")
);

CREATE INDEX IF NOT EXISTS "academic_years_tenant_id_idx" ON "academic_years"("tenant_id");

-- Critical partial unique index: strictly only ONE active academic year per tenant
CREATE UNIQUE INDEX IF NOT EXISTS "academic_years_one_active_per_tenant_idx"
  ON "academic_years" ("tenant_id")
  WHERE "status" = 'ACTIVE' AND "deleted_at" IS NULL;

-- 3. Terms Table (Semesters, Trimesters, Quarters)
CREATE TABLE IF NOT EXISTS "terms" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "academic_year_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "start_date" DATE NOT NULL,
  "end_date" DATE NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "terms_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "terms_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "terms_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "terms_academic_year_fkey" FOREIGN KEY ("tenant_id", "academic_year_id") REFERENCES "academic_years"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "terms_tenant_id_year_name_key" UNIQUE ("tenant_id", "academic_year_id", "name")
);

CREATE INDEX IF NOT EXISTS "terms_tenant_id_idx" ON "terms"("tenant_id");
CREATE INDEX IF NOT EXISTS "terms_tenant_id_academic_year_id_idx" ON "terms"("tenant_id", "academic_year_id");

-- 4. Levels Table (Class / Grade / Semester / Year Level with ordering)
CREATE TABLE IF NOT EXISTS "levels" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "name_bn" VARCHAR(100),
  "code" VARCHAR(50) NOT NULL,
  "order_index" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "levels_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "levels_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "levels_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "levels_tenant_id_code_key" UNIQUE ("tenant_id", "code")
);

CREATE INDEX IF NOT EXISTS "levels_tenant_id_idx" ON "levels"("tenant_id");
CREATE INDEX IF NOT EXISTS "levels_tenant_id_order_index_idx" ON "levels"("tenant_id", "order_index");

-- 5. Shifts Table (Morning / Day / Evening)
CREATE TABLE IF NOT EXISTS "shifts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "start_time" VARCHAR(10) NOT NULL,
  "end_time" VARCHAR(10) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "shifts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "shifts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "shifts_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "shifts_tenant_id_name_key" UNIQUE ("tenant_id", "name")
);

CREATE INDEX IF NOT EXISTS "shifts_tenant_id_idx" ON "shifts"("tenant_id");

-- 6. Departments Table
CREATE TABLE IF NOT EXISTS "departments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "name_bn" VARCHAR(100),
  "code" VARCHAR(50) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "departments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "departments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "departments_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "departments_tenant_id_code_key" UNIQUE ("tenant_id", "code")
);

CREATE INDEX IF NOT EXISTS "departments_tenant_id_idx" ON "departments"("tenant_id");

-- 7. Subject Groups Table (Science / Commerce / Arts / Custom)
CREATE TABLE IF NOT EXISTS "subject_groups" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "name_bn" VARCHAR(100),
  "code" VARCHAR(50) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "subject_groups_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "subject_groups_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "subject_groups_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "subject_groups_tenant_id_code_key" UNIQUE ("tenant_id", "code")
);

CREATE INDEX IF NOT EXISTS "subject_groups_tenant_id_idx" ON "subject_groups"("tenant_id");

-- 8. Subjects Table
CREATE TABLE IF NOT EXISTS "subjects" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "name_bn" VARCHAR(100),
  "name_en" VARCHAR(100),
  "name_ar" VARCHAR(100),
  "code" VARCHAR(50) NOT NULL,
  "type" "SubjectType" NOT NULL DEFAULT 'THEORY',
  "credit_hours" DECIMAL(4, 2),
  "pass_rule" VARCHAR(100),
  "is_optional" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "subjects_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "subjects_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "subjects_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "subjects_tenant_id_code_key" UNIQUE ("tenant_id", "code")
);

CREATE INDEX IF NOT EXISTS "subjects_tenant_id_idx" ON "subjects"("tenant_id");
CREATE INDEX IF NOT EXISTS "subjects_tenant_id_code_idx" ON "subjects"("tenant_id", "code");

-- 9. Sections Table (Level + Year + Shift + Capacity)
CREATE TABLE IF NOT EXISTS "sections" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "academic_year_id" UUID NOT NULL,
  "level_id" UUID NOT NULL,
  "shift_id" UUID NOT NULL,
  "name" VARCHAR(50) NOT NULL,
  "capacity" INTEGER NOT NULL DEFAULT 40,
  "class_teacher_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "sections_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sections_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "sections_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "sections_academic_year_fkey" FOREIGN KEY ("tenant_id", "academic_year_id") REFERENCES "academic_years"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "sections_level_fkey" FOREIGN KEY ("tenant_id", "level_id") REFERENCES "levels"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "sections_shift_fkey" FOREIGN KEY ("tenant_id", "shift_id") REFERENCES "shifts"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "sections_tenant_year_level_shift_name_key" UNIQUE ("tenant_id", "academic_year_id", "level_id", "shift_id", "name")
);

CREATE INDEX IF NOT EXISTS "sections_tenant_id_idx" ON "sections"("tenant_id");
CREATE INDEX IF NOT EXISTS "sections_tenant_id_academic_year_id_idx" ON "sections"("tenant_id", "academic_year_id");
CREATE INDEX IF NOT EXISTS "sections_tenant_id_level_id_idx" ON "sections"("tenant_id", "level_id");

-- 10. Level Subjects Table (Map subjects to level/group with marks distribution)
CREATE TABLE IF NOT EXISTS "level_subjects" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "level_id" UUID NOT NULL,
  "subject_id" UUID NOT NULL,
  "subject_group_id" UUID,
  "marks_distribution" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "level_subjects_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "level_subjects_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "level_subjects_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "level_subjects_level_fkey" FOREIGN KEY ("tenant_id", "level_id") REFERENCES "levels"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "level_subjects_subject_fkey" FOREIGN KEY ("tenant_id", "subject_id") REFERENCES "subjects"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "level_subjects_group_fkey" FOREIGN KEY ("tenant_id", "subject_group_id") REFERENCES "subject_groups"("tenant_id", "id") ON DELETE SET NULL,
  CONSTRAINT "level_subjects_unique_level_subject_group" UNIQUE ("tenant_id", "level_id", "subject_id", "subject_group_id")
);

CREATE INDEX IF NOT EXISTS "level_subjects_tenant_id_idx" ON "level_subjects"("tenant_id");
CREATE INDEX IF NOT EXISTS "level_subjects_tenant_id_level_id_idx" ON "level_subjects"("tenant_id", "level_id");

-- 11. Section Subject Teacher Assignments Table
CREATE TABLE IF NOT EXISTS "section_subject_teachers" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "section_id" UUID NOT NULL,
  "subject_id" UUID NOT NULL,
  "teacher_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "section_subject_teachers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "section_subject_teachers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "section_subject_teachers_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "section_subject_teachers_section_fkey" FOREIGN KEY ("tenant_id", "section_id") REFERENCES "sections"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "section_subject_teachers_subject_fkey" FOREIGN KEY ("tenant_id", "subject_id") REFERENCES "subjects"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "section_subject_teachers_unique_assignment" UNIQUE ("tenant_id", "section_id", "subject_id", "teacher_id")
);

CREATE INDEX IF NOT EXISTS "section_subject_teachers_tenant_id_idx" ON "section_subject_teachers"("tenant_id");
CREATE INDEX IF NOT EXISTS "section_subject_teachers_tenant_id_section_id_idx" ON "section_subject_teachers"("tenant_id", "section_id");
CREATE INDEX IF NOT EXISTS "section_subject_teachers_tenant_id_teacher_id_idx" ON "section_subject_teachers"("tenant_id", "teacher_id");

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

-- 1. Academic Years RLS
ALTER TABLE "academic_years" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "academic_years" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "academic_years_tenant_isolation_policy" ON "academic_years";
CREATE POLICY "academic_years_tenant_isolation_policy" ON "academic_years"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 2. Terms RLS
ALTER TABLE "terms" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "terms" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "terms_tenant_isolation_policy" ON "terms";
CREATE POLICY "terms_tenant_isolation_policy" ON "terms"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 3. Levels RLS
ALTER TABLE "levels" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "levels" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "levels_tenant_isolation_policy" ON "levels";
CREATE POLICY "levels_tenant_isolation_policy" ON "levels"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 4. Shifts RLS
ALTER TABLE "shifts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "shifts" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "shifts_tenant_isolation_policy" ON "shifts";
CREATE POLICY "shifts_tenant_isolation_policy" ON "shifts"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 5. Departments RLS
ALTER TABLE "departments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "departments" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "departments_tenant_isolation_policy" ON "departments";
CREATE POLICY "departments_tenant_isolation_policy" ON "departments"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 6. Subject Groups RLS
ALTER TABLE "subject_groups" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "subject_groups" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "subject_groups_tenant_isolation_policy" ON "subject_groups";
CREATE POLICY "subject_groups_tenant_isolation_policy" ON "subject_groups"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 7. Subjects RLS
ALTER TABLE "subjects" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "subjects" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "subjects_tenant_isolation_policy" ON "subjects";
CREATE POLICY "subjects_tenant_isolation_policy" ON "subjects"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 8. Sections RLS
ALTER TABLE "sections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sections" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sections_tenant_isolation_policy" ON "sections";
CREATE POLICY "sections_tenant_isolation_policy" ON "sections"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 9. Level Subjects RLS
ALTER TABLE "level_subjects" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "level_subjects" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "level_subjects_tenant_isolation_policy" ON "level_subjects";
CREATE POLICY "level_subjects_tenant_isolation_policy" ON "level_subjects"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 10. Section Subject Teachers RLS
ALTER TABLE "section_subject_teachers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "section_subject_teachers" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "section_subject_teachers_tenant_isolation_policy" ON "section_subject_teachers";
CREATE POLICY "section_subject_teachers_tenant_isolation_policy" ON "section_subject_teachers"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- ==============================================================================
-- PRIVILEGES AND GRANTS
-- ==============================================================================

REVOKE ALL ON "academic_years" FROM PUBLIC;
REVOKE ALL ON "terms" FROM PUBLIC;
REVOKE ALL ON "levels" FROM PUBLIC;
REVOKE ALL ON "shifts" FROM PUBLIC;
REVOKE ALL ON "departments" FROM PUBLIC;
REVOKE ALL ON "subject_groups" FROM PUBLIC;
REVOKE ALL ON "subjects" FROM PUBLIC;
REVOKE ALL ON "sections" FROM PUBLIC;
REVOKE ALL ON "level_subjects" FROM PUBLIC;
REVOKE ALL ON "section_subject_teachers" FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "academic_years" FROM anon;
    REVOKE ALL ON "terms" FROM anon;
    REVOKE ALL ON "levels" FROM anon;
    REVOKE ALL ON "shifts" FROM anon;
    REVOKE ALL ON "departments" FROM anon;
    REVOKE ALL ON "subject_groups" FROM anon;
    REVOKE ALL ON "subjects" FROM anon;
    REVOKE ALL ON "sections" FROM anon;
    REVOKE ALL ON "level_subjects" FROM anon;
    REVOKE ALL ON "section_subject_teachers" FROM anon;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON "academic_years" FROM authenticated;
    REVOKE ALL ON "terms" FROM authenticated;
    REVOKE ALL ON "levels" FROM authenticated;
    REVOKE ALL ON "shifts" FROM authenticated;
    REVOKE ALL ON "departments" FROM authenticated;
    REVOKE ALL ON "subject_groups" FROM authenticated;
    REVOKE ALL ON "subjects" FROM authenticated;
    REVOKE ALL ON "sections" FROM authenticated;
    REVOKE ALL ON "level_subjects" FROM authenticated;
    REVOKE ALL ON "section_subject_teachers" FROM authenticated;
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON "academic_years" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "terms" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "levels" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "shifts" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "departments" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "subject_groups" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "subjects" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "sections" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "level_subjects" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "section_subject_teachers" TO app_runtime, app_jobs;
