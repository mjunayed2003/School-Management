-- ==============================================================================
-- Migration Down: 20261121030000_multi_branch_support
-- Description: Reversible teardown of multi-branch structures
-- ==============================================================================

-- 1. Drop Branch RLS Policies
DROP POLICY IF EXISTS "student_enrollments_branch_isolation_policy" ON "student_enrollments";
DROP POLICY IF EXISTS "students_branch_isolation_policy" ON "students";
DROP POLICY IF EXISTS "sections_branch_isolation_policy" ON "sections";
DROP POLICY IF EXISTS "teacher_branch_assignments_tenant_isolation_policy" ON "teacher_branch_assignments";
DROP POLICY IF EXISTS "student_transfers_tenant_isolation_policy" ON "student_transfers";
DROP POLICY IF EXISTS "branches_tenant_isolation_policy" ON "branches";

-- 2. Drop Foreign Keys and Columns from Branch-Scoped Tables
ALTER TABLE "student_enrollments" DROP CONSTRAINT IF EXISTS "student_enrollments_tenant_id_branch_id_fkey";
DROP INDEX IF EXISTS "student_enrollments_tenant_id_branch_id_idx";
ALTER TABLE "student_enrollments" DROP COLUMN IF EXISTS "branch_id";

ALTER TABLE "students" DROP CONSTRAINT IF EXISTS "students_tenant_id_branch_id_fkey";
DROP INDEX IF EXISTS "students_tenant_id_branch_id_idx";
ALTER TABLE "students" DROP COLUMN IF EXISTS "branch_id";

ALTER TABLE "teachers" DROP CONSTRAINT IF EXISTS "teachers_tenant_id_branch_id_fkey";
DROP INDEX IF EXISTS "teachers_tenant_id_branch_id_idx";
ALTER TABLE "teachers" DROP COLUMN IF EXISTS "branch_id";

ALTER TABLE "sections" DROP CONSTRAINT IF EXISTS "sections_tenant_id_branch_id_fkey";
DROP INDEX IF EXISTS "sections_tenant_id_branch_id_idx";
ALTER TABLE "sections" DROP COLUMN IF EXISTS "branch_id";

ALTER TABLE "user_roles" DROP CONSTRAINT IF EXISTS "user_roles_tenant_id_branch_id_fkey";
DROP INDEX IF EXISTS "user_roles_tenant_id_branch_id_idx";
ALTER TABLE "user_roles" DROP COLUMN IF EXISTS "branch_id";
ALTER TABLE "user_roles" DROP COLUMN IF EXISTS "is_org_wide";

-- 3. Drop Dependent Tables
DROP TABLE IF EXISTS "teacher_branch_assignments";
DROP TABLE IF EXISTS "student_transfers";
DROP TABLE IF EXISTS "branches";

-- 4. Drop Enum
DROP TYPE IF EXISTS "BranchStatus";
