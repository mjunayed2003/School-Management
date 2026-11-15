-- ==============================================================================
-- Migration: 20261115100000_teachers_students_guardians
-- Description:
-- 1. Create Enums for Teachers, Students, Guardians, and Enrollments.
-- 2. Create Tables: teachers, students, guardians, student_guardians, student_enrollments.
-- 3. Composite Foreign Keys & Tenant Unique Constraints.
-- 4. Enable and FORCE Row-Level Security (RLS) on all tenant-owned tables.
-- 5. Grant DML permissions to app_runtime role.
-- ==============================================================================

-- 1. Enums
DO $$ BEGIN
  CREATE TYPE "TeacherStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'ON_LEAVE', 'RESIGNED', 'TERMINATED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "StudentStatus" AS ENUM ('ACTIVE', 'TRANSFERRED', 'PASSED_OUT', 'DROPPED', 'SUSPENDED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE', 'OTHER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "Religion" AS ENUM ('ISLAM', 'HINDUISM', 'BUDDHISM', 'CHRISTIANITY', 'OTHER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "BloodGroup" AS ENUM ('A_POSITIVE', 'A_NEGATIVE', 'B_POSITIVE', 'B_NEGATIVE', 'AB_POSITIVE', 'AB_NEGATIVE', 'O_POSITIVE', 'O_NEGATIVE');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "EnrollmentStatus" AS ENUM ('ACTIVE', 'PROMOTED', 'RETAINED', 'TRANSFERRED', 'DROPPED', 'COMPLETED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "GuardianRelationshipType" AS ENUM ('FATHER', 'MOTHER', 'PATERNAL_UNCLE', 'MATERNAL_UNCLE', 'BROTHER', 'SISTER', 'LEGAL_GUARDIAN', 'OTHER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. Teachers Table
CREATE TABLE IF NOT EXISTS "teachers" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "user_id" UUID,
  "name_bn" VARCHAR(150) NOT NULL,
  "name_en" VARCHAR(150) NOT NULL,
  "designation" VARCHAR(100) NOT NULL,
  "subjects" VARCHAR(100)[] NOT NULL DEFAULT ARRAY[]::VARCHAR(100)[],
  "qualification" VARCHAR(255) NOT NULL,
  "joining_date" DATE NOT NULL,
  "phone" TEXT NOT NULL,
  "phone_bidx" VARCHAR(64) NOT NULL,
  "email" VARCHAR(255),
  "status" "TeacherStatus" NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "teachers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "teachers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "teachers_tenant_id_user_id_fkey" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "users"("tenant_id", "id") ON DELETE SET NULL,
  CONSTRAINT "teachers_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "teachers_tenant_id_user_id_key" UNIQUE ("tenant_id", "user_id")
);

CREATE INDEX IF NOT EXISTS "teachers_tenant_id_idx" ON "teachers"("tenant_id");
CREATE INDEX IF NOT EXISTS "teachers_tenant_id_phone_bidx_idx" ON "teachers"("tenant_id", "phone_bidx");
CREATE INDEX IF NOT EXISTS "teachers_tenant_id_status_idx" ON "teachers"("tenant_id", "status");

-- 3. Students Table
CREATE TABLE IF NOT EXISTS "students" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "user_id" UUID,
  "student_code" VARCHAR(50) NOT NULL,
  "name_bn" VARCHAR(150) NOT NULL,
  "name_en" VARCHAR(150) NOT NULL,
  "name_ar" VARCHAR(150),
  "date_of_birth" DATE NOT NULL,
  "gender" "Gender" NOT NULL,
  "religion" "Religion",
  "blood_group" "BloodGroup",
  "birth_reg_no" TEXT NOT NULL,
  "birth_reg_no_bidx" VARCHAR(64) NOT NULL,
  "address" JSONB,
  "photo_url" VARCHAR(500),
  "category_id" UUID,
  "previous_institution" VARCHAR(255),
  "status" "StudentStatus" NOT NULL DEFAULT 'ACTIVE',
  "current_academic_year_id" UUID,
  "current_level_id" UUID,
  "current_section_id" UUID,
  "current_roll_number" VARCHAR(50),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "students_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "students_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "students_tenant_id_user_id_fkey" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "users"("tenant_id", "id") ON DELETE SET NULL,
  CONSTRAINT "students_tenant_id_category_id_fkey" FOREIGN KEY ("tenant_id", "category_id") REFERENCES "student_categories"("tenant_id", "id") ON DELETE SET NULL,
  CONSTRAINT "students_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "students_tenant_id_student_code_key" UNIQUE ("tenant_id", "student_code"),
  CONSTRAINT "students_tenant_id_user_id_key" UNIQUE ("tenant_id", "user_id")
);

CREATE INDEX IF NOT EXISTS "students_tenant_id_idx" ON "students"("tenant_id");
CREATE INDEX IF NOT EXISTS "students_tenant_id_birth_reg_no_bidx_idx" ON "students"("tenant_id", "birth_reg_no_bidx");
CREATE INDEX IF NOT EXISTS "students_tenant_id_status_idx" ON "students"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "students_tenant_id_current_section_id_idx" ON "students"("tenant_id", "current_section_id");

-- 4. Guardians Table
CREATE TABLE IF NOT EXISTS "guardians" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "user_id" UUID,
  "name_bn" VARCHAR(150),
  "name_en" VARCHAR(150) NOT NULL,
  "relationship_type" "GuardianRelationshipType" NOT NULL,
  "phone" TEXT NOT NULL,
  "phone_bidx" VARCHAR(64) NOT NULL,
  "email" VARCHAR(255),
  "occupation" VARCHAR(150),
  "nid" TEXT,
  "nid_bidx" VARCHAR(64),
  "address" JSONB,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "guardians_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "guardians_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "guardians_tenant_id_user_id_fkey" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "users"("tenant_id", "id") ON DELETE SET NULL,
  CONSTRAINT "guardians_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "guardians_tenant_id_user_id_key" UNIQUE ("tenant_id", "user_id")
);

CREATE INDEX IF NOT EXISTS "guardians_tenant_id_idx" ON "guardians"("tenant_id");
CREATE INDEX IF NOT EXISTS "guardians_tenant_id_phone_bidx_idx" ON "guardians"("tenant_id", "phone_bidx");
CREATE INDEX IF NOT EXISTS "guardians_tenant_id_nid_bidx_idx" ON "guardians"("tenant_id", "nid_bidx");

-- 5. Student Guardians Table (Many-to-Many)
CREATE TABLE IF NOT EXISTS "student_guardians" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "guardian_id" UUID NOT NULL,
  "relationship" VARCHAR(50) NOT NULL,
  "is_primary" BOOLEAN NOT NULL DEFAULT false,
  "is_emergency_contact" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "student_guardians_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_guardians_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "student_guardians_tenant_id_student_id_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "student_guardians_tenant_id_guardian_id_fkey" FOREIGN KEY ("tenant_id", "guardian_id") REFERENCES "guardians"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "student_guardians_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "student_guardians_tenant_id_student_id_guardian_id_key" UNIQUE ("tenant_id", "student_id", "guardian_id")
);

CREATE INDEX IF NOT EXISTS "student_guardians_tenant_id_student_id_idx" ON "student_guardians"("tenant_id", "student_id");
CREATE INDEX IF NOT EXISTS "student_guardians_tenant_id_guardian_id_idx" ON "student_guardians"("tenant_id", "guardian_id");

-- 6. Student Enrollments Table (Annual Immutable Academic History)
CREATE TABLE IF NOT EXISTS "student_enrollments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "academic_year_id" UUID NOT NULL,
  "level_id" UUID NOT NULL,
  "section_id" UUID NOT NULL,
  "roll_number" VARCHAR(50) NOT NULL,
  "status" "EnrollmentStatus" NOT NULL DEFAULT 'ACTIVE',
  "session_start" DATE,
  "session_end" DATE,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "student_enrollments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_enrollments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "student_enrollments_tenant_id_student_id_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "student_enrollments_tenant_id_academic_year_id_fkey" FOREIGN KEY ("tenant_id", "academic_year_id") REFERENCES "academic_years"("tenant_id", "id") ON DELETE RESTRICT,
  CONSTRAINT "student_enrollments_tenant_id_level_id_fkey" FOREIGN KEY ("tenant_id", "level_id") REFERENCES "levels"("tenant_id", "id") ON DELETE RESTRICT,
  CONSTRAINT "student_enrollments_tenant_id_section_id_fkey" FOREIGN KEY ("tenant_id", "section_id") REFERENCES "sections"("tenant_id", "id") ON DELETE RESTRICT,
  CONSTRAINT "student_enrollments_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "student_enrollments_tenant_id_student_id_academic_year_id_key" UNIQUE ("tenant_id", "student_id", "academic_year_id")
);

CREATE INDEX IF NOT EXISTS "student_enrollments_tenant_id_student_id_idx" ON "student_enrollments"("tenant_id", "student_id");
CREATE INDEX IF NOT EXISTS "student_enrollments_tenant_id_year_level_section_idx" ON "student_enrollments"("tenant_id", "academic_year_id", "level_id", "section_id");

-- 7. Add foreign keys from sections & section_subject_teachers to teachers
ALTER TABLE "sections"
  ADD CONSTRAINT "sections_tenant_id_class_teacher_id_fkey"
  FOREIGN KEY ("tenant_id", "class_teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE SET NULL;

ALTER TABLE "section_subject_teachers"
  ADD CONSTRAINT "section_subject_teachers_tenant_id_teacher_id_fkey"
  FOREIGN KEY ("tenant_id", "teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE CASCADE;

-- ==============================================================================
-- ROW-LEVEL SECURITY (RLS) POLICIES & ENFORCEMENT
-- ==============================================================================

ALTER TABLE "teachers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "teachers" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "teachers_tenant_isolation_policy" ON "teachers";
CREATE POLICY "teachers_tenant_isolation_policy" ON "teachers"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

ALTER TABLE "students" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "students" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "students_tenant_isolation_policy" ON "students";
CREATE POLICY "students_tenant_isolation_policy" ON "students"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

ALTER TABLE "guardians" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "guardians" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "guardians_tenant_isolation_policy" ON "guardians";
CREATE POLICY "guardians_tenant_isolation_policy" ON "guardians"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

ALTER TABLE "student_guardians" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "student_guardians" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "student_guardians_tenant_isolation_policy" ON "student_guardians";
CREATE POLICY "student_guardians_tenant_isolation_policy" ON "student_guardians"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

ALTER TABLE "student_enrollments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "student_enrollments" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "student_enrollments_tenant_isolation_policy" ON "student_enrollments";
CREATE POLICY "student_enrollments_tenant_isolation_policy" ON "student_enrollments"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- ==============================================================================
-- GRANTS FOR app_runtime ROLE
-- ==============================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON "teachers" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "students" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "guardians" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "student_guardians" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "student_enrollments" TO app_runtime;
