-- Staff Attendance User Support (Teachers, Accountants, Librarians)
-- Allows recording manual Principal-only attendance for any staff user (including
-- ACCOUNTANT and LIBRARIAN accounts that may not have a teachers table row),
-- while preserving teacher_id for Teacher & Payroll compatibility.

ALTER TABLE "staff_attendance_records"
  ALTER COLUMN "teacher_id" DROP NOT NULL;

ALTER TABLE "staff_attendance_records"
  ADD COLUMN IF NOT EXISTS "user_id" UUID;

-- Backfill user_id for existing teacher attendance records where linked to a User account
UPDATE "staff_attendance_records" sar
SET "user_id" = t."user_id"
FROM "teachers" t
WHERE sar."tenant_id" = t."tenant_id"
  AND sar."teacher_id" = t."id"
  AND sar."user_id" IS NULL
  AND t."user_id" IS NOT NULL;

-- Composite FK enforcing strict tenant isolation for user_id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'staff_attendance_records_tenant_id_user_id_fkey'
  ) THEN
    ALTER TABLE "staff_attendance_records"
      ADD CONSTRAINT "staff_attendance_records_tenant_id_user_id_fkey"
      FOREIGN KEY ("tenant_id", "user_id")
      REFERENCES "users"("tenant_id", "id")
      ON DELETE CASCADE
      ON UPDATE CASCADE;
  END IF;
END $$;

-- Ensure every staff attendance row targets either a teacher or a user
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'staff_attendance_records_target_chk'
  ) THEN
    ALTER TABLE "staff_attendance_records"
      ADD CONSTRAINT "staff_attendance_records_target_chk"
      CHECK ("teacher_id" IS NOT NULL OR "user_id" IS NOT NULL);
  END IF;
END $$;

-- Unique constraint per (tenant_id, user_id, date) (PostgreSQL allows multiple NULL user_id rows)
CREATE UNIQUE INDEX IF NOT EXISTS "staff_attendance_records_tenant_id_user_id_date_key"
  ON "staff_attendance_records"("tenant_id", "user_id", "date");

-- Lookup index for self-service "My Attendance" queries
CREATE INDEX IF NOT EXISTS "staff_attendance_records_tenant_id_user_id_date_idx"
  ON "staff_attendance_records"("tenant_id", "user_id", "date");

-- Re-affirm RLS & runtime grants
ALTER TABLE "staff_attendance_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "staff_attendance_records" FORCE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON "staff_attendance_records" TO app_runtime;
  END IF;
END $$;
