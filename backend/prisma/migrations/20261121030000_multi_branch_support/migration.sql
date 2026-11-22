-- ==============================================================================
-- Migration: 20261121030000_multi_branch_support
-- Description: Multi-branch campus support inside tenant boundary.
--              Adds branches, student_transfers, teacher_branch_assignments,
--              branch_id scoping with safe default backfill, composite FKs,
--              indexes, and branch-level RLS policies.
-- ==============================================================================

-- 1. Create Enum Type: BranchStatus
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'BranchStatus') THEN
    CREATE TYPE "BranchStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'ARCHIVED');
  END IF;
END $$;

-- 2. Create Master Table: branches
CREATE TABLE IF NOT EXISTS "branches" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "name_bn" VARCHAR(255) NOT NULL,
  "name_en" VARCHAR(255) NOT NULL,
  "code" VARCHAR(50) NOT NULL,
  "address" JSONB,
  "status" "BranchStatus" NOT NULL DEFAULT 'ACTIVE',
  "is_default" BOOLEAN NOT NULL DEFAULT false,
  "head_user_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "branches_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "branches_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "branches_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "branches_tenant_id_code_key" UNIQUE ("tenant_id", "code")
);

-- Foreign key to user for branch head
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'branches_tenant_id_head_user_id_fkey'
  ) THEN
    ALTER TABLE "branches"
      ADD CONSTRAINT "branches_tenant_id_head_user_id_fkey"
      FOREIGN KEY ("tenant_id", "head_user_id")
      REFERENCES "users"("tenant_id", "id") ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "branches_tenant_id_status_idx" ON "branches"("tenant_id", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "branches_tenant_id_is_default_unique_idx"
  ON "branches"("tenant_id") WHERE ("is_default" = true);

-- Enable & Force RLS on branches (Outer Tenant Boundary)
ALTER TABLE "branches" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "branches" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "branches_tenant_isolation_policy" ON "branches";
CREATE POLICY "branches_tenant_isolation_policy" ON "branches"
  FOR ALL
  USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 3. Safe Backfill: Create Default Branch for every existing tenant
INSERT INTO "branches" ("id", "tenant_id", "name_bn", "name_en", "code", "is_default", "status")
SELECT gen_random_uuid(), "id", 'প্রধান শাখা', 'Main Campus', 'MAIN', true, 'ACTIVE'
FROM "tenants"
ON CONFLICT ("tenant_id", "code") DO NOTHING;

-- 4. Create Table: student_transfers (Audited cross-branch transfer history)
CREATE TABLE IF NOT EXISTS "student_transfers" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "from_branch_id" UUID NOT NULL,
  "to_branch_id" UUID NOT NULL,
  "reason" TEXT NOT NULL,
  "transferred_by_id" UUID NOT NULL,
  "transferred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "dues_carried_over_minor" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "student_transfers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_transfers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "student_transfers_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "student_transfers_tenant_id_student_id_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "student_transfers_tenant_id_from_branch_id_fkey" FOREIGN KEY ("tenant_id", "from_branch_id") REFERENCES "branches"("tenant_id", "id") ON DELETE RESTRICT,
  CONSTRAINT "student_transfers_tenant_id_to_branch_id_fkey" FOREIGN KEY ("tenant_id", "to_branch_id") REFERENCES "branches"("tenant_id", "id") ON DELETE RESTRICT,
  CONSTRAINT "student_transfers_tenant_id_transferred_by_id_fkey" FOREIGN KEY ("tenant_id", "transferred_by_id") REFERENCES "users"("tenant_id", "id") ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS "student_transfers_tenant_id_student_id_idx" ON "student_transfers"("tenant_id", "student_id");
CREATE INDEX IF NOT EXISTS "student_transfers_tenant_id_from_branch_id_idx" ON "student_transfers"("tenant_id", "from_branch_id");
CREATE INDEX IF NOT EXISTS "student_transfers_tenant_id_to_branch_id_idx" ON "student_transfers"("tenant_id", "to_branch_id");

ALTER TABLE "student_transfers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "student_transfers" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "student_transfers_tenant_isolation_policy" ON "student_transfers";
CREATE POLICY "student_transfers_tenant_isolation_policy" ON "student_transfers"
  FOR ALL
  USING (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
      OR "from_branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
      OR "to_branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
    )
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
      OR "from_branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
      OR "to_branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
    )
  );

-- 5. Create Table: teacher_branch_assignments (Shared teachers across multiple branches)
CREATE TABLE IF NOT EXISTS "teacher_branch_assignments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "teacher_id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "is_primary" BOOLEAN NOT NULL DEFAULT false,
  "role_description" VARCHAR(150),
  "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "teacher_branch_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "teacher_branch_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "teacher_branch_assignments_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "teacher_branch_assignments_tenant_id_teacher_id_branch_id_key" UNIQUE ("tenant_id", "teacher_id", "branch_id"),
  CONSTRAINT "teacher_branch_assignments_tenant_id_teacher_id_fkey" FOREIGN KEY ("tenant_id", "teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "teacher_branch_assignments_tenant_id_branch_id_fkey" FOREIGN KEY ("tenant_id", "branch_id") REFERENCES "branches"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "teacher_branch_assignments_tenant_id_branch_id_idx" ON "teacher_branch_assignments"("tenant_id", "branch_id");

ALTER TABLE "teacher_branch_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "teacher_branch_assignments" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "teacher_branch_assignments_tenant_isolation_policy" ON "teacher_branch_assignments";
CREATE POLICY "teacher_branch_assignments_tenant_isolation_policy" ON "teacher_branch_assignments"
  FOR ALL
  USING (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
      OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
    )
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
      OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
    )
  );

-- 6. Add branch_id and is_org_wide to user_roles
ALTER TABLE "user_roles" ADD COLUMN IF NOT EXISTS "branch_id" UUID;
ALTER TABLE "user_roles" ADD COLUMN IF NOT EXISTS "is_org_wide" BOOLEAN NOT NULL DEFAULT true;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_roles_tenant_id_branch_id_fkey'
  ) THEN
    ALTER TABLE "user_roles"
      ADD CONSTRAINT "user_roles_tenant_id_branch_id_fkey"
      FOREIGN KEY ("tenant_id", "branch_id")
      REFERENCES "branches"("tenant_id", "id") ON DELETE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "user_roles_tenant_id_branch_id_idx" ON "user_roles"("tenant_id", "branch_id");

-- 7. Step-by-Step Backfill and Composite Scoping for Branch-Scoped Tables

-- Table: sections
ALTER TABLE "sections" ADD COLUMN IF NOT EXISTS "branch_id" UUID;
UPDATE "sections" s
SET "branch_id" = b."id"
FROM "branches" b
WHERE b."tenant_id" = s."tenant_id" AND b."is_default" = true
AND s."branch_id" IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'sections_tenant_id_branch_id_fkey'
  ) THEN
    ALTER TABLE "sections"
      ADD CONSTRAINT "sections_tenant_id_branch_id_fkey"
      FOREIGN KEY ("tenant_id", "branch_id")
      REFERENCES "branches"("tenant_id", "id") ON DELETE RESTRICT;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "sections_tenant_id_branch_id_idx" ON "sections"("tenant_id", "branch_id");

DROP POLICY IF EXISTS "sections_branch_isolation_policy" ON "sections";
CREATE POLICY "sections_branch_isolation_policy" ON "sections"
  FOR ALL
  USING (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
      OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
    )
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
      OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
    )
  );

-- Table: teachers
ALTER TABLE "teachers" ADD COLUMN IF NOT EXISTS "branch_id" UUID;
UPDATE "teachers" t
SET "branch_id" = b."id"
FROM "branches" b
WHERE b."tenant_id" = t."tenant_id" AND b."is_default" = true
AND t."branch_id" IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'teachers_tenant_id_branch_id_fkey'
  ) THEN
    ALTER TABLE "teachers"
      ADD CONSTRAINT "teachers_tenant_id_branch_id_fkey"
      FOREIGN KEY ("tenant_id", "branch_id")
      REFERENCES "branches"("tenant_id", "id") ON DELETE RESTRICT;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "teachers_tenant_id_branch_id_idx" ON "teachers"("tenant_id", "branch_id");

DROP POLICY IF EXISTS "teachers_branch_isolation_policy" ON "teachers";
CREATE POLICY "teachers_branch_isolation_policy" ON "teachers"
  FOR ALL
  USING (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
      OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
    )
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
      OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
    )
  );

-- Table: students
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "branch_id" UUID;
UPDATE "students" s
SET "branch_id" = b."id"
FROM "branches" b
WHERE b."tenant_id" = s."tenant_id" AND b."is_default" = true
AND s."branch_id" IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'students_tenant_id_branch_id_fkey'
  ) THEN
    ALTER TABLE "students"
      ADD CONSTRAINT "students_tenant_id_branch_id_fkey"
      FOREIGN KEY ("tenant_id", "branch_id")
      REFERENCES "branches"("tenant_id", "id") ON DELETE RESTRICT;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "students_tenant_id_branch_id_idx" ON "students"("tenant_id", "branch_id");

DROP POLICY IF EXISTS "students_branch_isolation_policy" ON "students";
CREATE POLICY "students_branch_isolation_policy" ON "students"
  FOR ALL
  USING (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
      OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
    )
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
      OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
    )
  );

-- Table: student_enrollments
ALTER TABLE "student_enrollments" ADD COLUMN IF NOT EXISTS "branch_id" UUID;
UPDATE "student_enrollments" se
SET "branch_id" = b."id"
FROM "branches" b
WHERE b."tenant_id" = se."tenant_id" AND b."is_default" = true
AND se."branch_id" IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'student_enrollments_tenant_id_branch_id_fkey'
  ) THEN
    ALTER TABLE "student_enrollments"
      ADD CONSTRAINT "student_enrollments_tenant_id_branch_id_fkey"
      FOREIGN KEY ("tenant_id", "branch_id")
      REFERENCES "branches"("tenant_id", "id") ON DELETE RESTRICT;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "student_enrollments_tenant_id_branch_id_idx" ON "student_enrollments"("tenant_id", "branch_id");

DROP POLICY IF EXISTS "student_enrollments_branch_isolation_policy" ON "student_enrollments";
CREATE POLICY "student_enrollments_branch_isolation_policy" ON "student_enrollments"
  FOR ALL
  USING (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
      OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
    )
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
      OR "branch_id"::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
    )
  );

-- 8. Grants and Least Privilege
GRANT SELECT, INSERT, UPDATE, DELETE ON "branches", "student_transfers", "teacher_branch_assignments" TO app_runtime, app_jobs;
