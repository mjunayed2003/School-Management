-- Add per-section attendance mode ('DAILY' for single daily roll-call, 'SUBJECT_WISE' for per-subject attendance)
ALTER TABLE "sections"
  ADD COLUMN IF NOT EXISTS "attendance_mode" VARCHAR(20) NOT NULL DEFAULT 'DAILY';

ALTER TABLE "sections"
  DROP CONSTRAINT IF EXISTS "sections_attendance_mode_check";

ALTER TABLE "sections"
  ADD CONSTRAINT "sections_attendance_mode_check"
  CHECK ("attendance_mode" IN ('DAILY', 'SUBJECT_WISE'));
