-- ============================================================================
-- Migration: 20261121000000_lms_module
-- Tables 266-277: LMS Courses, Modules, Lessons, Lesson Attachments,
-- Lesson Progresses, Assignments, Submissions, Live Sessions,
-- Live Session Attendances, Discussion Questions, Replies, and Reports.
-- Strict Multi-Tenant Forced Row Level Security (RLS) & app_runtime GRANTs.
-- ============================================================================

-- 1. Create Enums
CREATE TYPE "LmsPublishStatus" AS ENUM (
  'DRAFT',
  'PUBLISHED',
  'ARCHIVED'
);

CREATE TYPE "LmsVideoProvider" AS ENUM (
  'NONE',
  'YOUTUBE',
  'VIMEO',
  'GOOGLE_DRIVE'
);

CREATE TYPE "LmsProgressStatus" AS ENUM (
  'NOT_STARTED',
  'VIEWED',
  'COMPLETED'
);

CREATE TYPE "LmsSubmissionStatus" AS ENUM (
  'SUBMITTED',
  'GRADED',
  'RETURNED'
);

CREATE TYPE "LmsMeetingProvider" AS ENUM (
  'ZOOM',
  'GOOGLE_MEET',
  'MICROSOFT_TEAMS',
  'JITSI'
);

CREATE TYPE "LmsLiveSessionStatus" AS ENUM (
  'SCHEDULED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED'
);

CREATE TYPE "LmsModerationStatus" AS ENUM (
  'APPROVED',
  'PENDING',
  'FLAGGED',
  'HIDDEN'
);

-- 2. Create Tables

-- 266. LMS Courses
CREATE TABLE "lms_courses" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "academic_year_id" UUID NOT NULL,
  "term_id" UUID,
  "level_id" UUID NOT NULL,
  "section_id" UUID NOT NULL,
  "subject_id" UUID NOT NULL,
  "teacher_id" UUID NOT NULL,
  "title" VARCHAR(255) NOT NULL,
  "description" TEXT,
  "status" "LmsPublishStatus" NOT NULL DEFAULT 'DRAFT',
  "is_published" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "lms_courses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lms_courses_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "lms_courses_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lms_courses_academic_year_fkey" FOREIGN KEY ("tenant_id", "academic_year_id") REFERENCES "academic_years"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "lms_courses_term_fkey" FOREIGN KEY ("tenant_id", "term_id") REFERENCES "terms"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "lms_courses_level_fkey" FOREIGN KEY ("tenant_id", "level_id") REFERENCES "levels"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "lms_courses_section_fkey" FOREIGN KEY ("tenant_id", "section_id") REFERENCES "sections"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "lms_courses_subject_fkey" FOREIGN KEY ("tenant_id", "subject_id") REFERENCES "subjects"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "lms_courses_teacher_fkey" FOREIGN KEY ("tenant_id", "teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "lms_courses_tenant_id_section_id_subject_id_idx" ON "lms_courses"("tenant_id", "section_id", "subject_id");
CREATE INDEX "lms_courses_tenant_id_teacher_id_idx" ON "lms_courses"("tenant_id", "teacher_id");

-- 267. LMS Course Modules
CREATE TABLE "lms_modules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "course_id" UUID NOT NULL,
  "title" VARCHAR(255) NOT NULL,
  "description" TEXT,
  "order_index" INTEGER NOT NULL DEFAULT 0,
  "is_published" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "lms_modules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lms_modules_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "lms_modules_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lms_modules_course_fkey" FOREIGN KEY ("tenant_id", "course_id") REFERENCES "lms_courses"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "lms_modules_tenant_id_course_id_idx" ON "lms_modules"("tenant_id", "course_id");

-- 268. LMS Lessons
CREATE TABLE "lms_lessons" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "course_id" UUID NOT NULL,
  "module_id" UUID NOT NULL,
  "title" VARCHAR(255) NOT NULL,
  "summary" TEXT,
  "content" TEXT,
  "video_provider" "LmsVideoProvider" NOT NULL DEFAULT 'NONE',
  "video_url" VARCHAR(1024),
  "order_index" INTEGER NOT NULL DEFAULT 0,
  "status" "LmsPublishStatus" NOT NULL DEFAULT 'DRAFT',
  "release_date" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "lms_lessons_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lms_lessons_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "lms_lessons_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lms_lessons_course_fkey" FOREIGN KEY ("tenant_id", "course_id") REFERENCES "lms_courses"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lms_lessons_module_fkey" FOREIGN KEY ("tenant_id", "module_id") REFERENCES "lms_modules"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "lms_lessons_tenant_id_module_id_idx" ON "lms_lessons"("tenant_id", "module_id");
CREATE INDEX "lms_lessons_tenant_id_course_id_idx" ON "lms_lessons"("tenant_id", "course_id");

-- 269. LMS Lesson Attachments
CREATE TABLE "lms_lesson_attachments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "lesson_id" UUID NOT NULL,
  "title" VARCHAR(255) NOT NULL,
  "file_name" VARCHAR(255) NOT NULL,
  "storage_key" VARCHAR(512) NOT NULL,
  "file_size_bytes" INTEGER NOT NULL,
  "mime_type" VARCHAR(128) NOT NULL,
  "checksum_sha256" VARCHAR(64) NOT NULL,
  "uploaded_by_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "lms_lesson_attachments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lms_lesson_attachments_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "lms_lesson_attachments_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lms_lesson_attachments_lesson_fkey" FOREIGN KEY ("tenant_id", "lesson_id") REFERENCES "lms_lessons"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "lms_lesson_attachments_tenant_id_lesson_id_idx" ON "lms_lesson_attachments"("tenant_id", "lesson_id");

-- 270. LMS Lesson Progress
CREATE TABLE "lms_lesson_progresses" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "course_id" UUID NOT NULL,
  "lesson_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "status" "LmsProgressStatus" NOT NULL DEFAULT 'NOT_STARTED',
  "completed_at" TIMESTAMPTZ(6),
  "last_viewed_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "lms_lesson_progresses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lms_lesson_progresses_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "lms_lesson_progresses_tenant_id_lesson_id_student_id_key" UNIQUE ("tenant_id", "lesson_id", "student_id"),
  CONSTRAINT "lms_lesson_progresses_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lms_lesson_progresses_lesson_fkey" FOREIGN KEY ("tenant_id", "lesson_id") REFERENCES "lms_lessons"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lms_lesson_progresses_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "lms_lesson_progresses_tenant_id_student_id_idx" ON "lms_lesson_progresses"("tenant_id", "student_id");
CREATE INDEX "lms_lesson_progresses_tenant_id_course_id_student_id_idx" ON "lms_lesson_progresses"("tenant_id", "course_id", "student_id");

-- 271. LMS Assignments
CREATE TABLE "lms_assignments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "course_id" UUID NOT NULL,
  "lesson_id" UUID,
  "title" VARCHAR(255) NOT NULL,
  "description" TEXT NOT NULL,
  "instructions" TEXT,
  "total_points" INTEGER NOT NULL DEFAULT 100,
  "due_date" TIMESTAMPTZ(6) NOT NULL,
  "allow_late_submissions" BOOLEAN NOT NULL DEFAULT true,
  "rubric_criteria" JSONB,
  "attachment_storage_key" VARCHAR(512),
  "attachment_file_name" VARCHAR(255),
  "attachment_mime_type" VARCHAR(128),
  "status" "LmsPublishStatus" NOT NULL DEFAULT 'DRAFT',
  "grades_released" BOOLEAN NOT NULL DEFAULT false,
  "grades_released_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "lms_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lms_assignments_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "lms_assignments_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lms_assignments_course_fkey" FOREIGN KEY ("tenant_id", "course_id") REFERENCES "lms_courses"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lms_assignments_lesson_fkey" FOREIGN KEY ("tenant_id", "lesson_id") REFERENCES "lms_lessons"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "lms_assignments_tenant_id_course_id_idx" ON "lms_assignments"("tenant_id", "course_id");

-- 272. LMS Submissions
CREATE TABLE "lms_submissions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "assignment_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "submitted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "submission_text" TEXT,
  "attachment_keys_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "is_late" BOOLEAN NOT NULL DEFAULT false,
  "status" "LmsSubmissionStatus" NOT NULL DEFAULT 'SUBMITTED',
  "grade_points" INTEGER,
  "rubric_scores" JSONB,
  "feedback" TEXT,
  "graded_by_id" UUID,
  "graded_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "lms_submissions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lms_submissions_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "lms_submissions_tenant_id_assignment_id_student_id_key" UNIQUE ("tenant_id", "assignment_id", "student_id"),
  CONSTRAINT "lms_submissions_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lms_submissions_assignment_fkey" FOREIGN KEY ("tenant_id", "assignment_id") REFERENCES "lms_assignments"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lms_submissions_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "lms_submissions_tenant_id_student_id_idx" ON "lms_submissions"("tenant_id", "student_id");

-- 273. LMS Live Sessions
CREATE TABLE "lms_live_sessions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "course_id" UUID NOT NULL,
  "title" VARCHAR(255) NOT NULL,
  "description" TEXT,
  "provider" "LmsMeetingProvider" NOT NULL,
  "meeting_url" VARCHAR(1024) NOT NULL,
  "meeting_password" VARCHAR(128),
  "scheduled_start_time" TIMESTAMPTZ(6) NOT NULL,
  "scheduled_end_time" TIMESTAMPTZ(6) NOT NULL,
  "status" "LmsLiveSessionStatus" NOT NULL DEFAULT 'SCHEDULED',
  "is_attendance_recorded" BOOLEAN NOT NULL DEFAULT false,
  "teacher_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "lms_live_sessions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lms_live_sessions_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "lms_live_sessions_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lms_live_sessions_course_fkey" FOREIGN KEY ("tenant_id", "course_id") REFERENCES "lms_courses"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "lms_live_sessions_tenant_id_course_id_idx" ON "lms_live_sessions"("tenant_id", "course_id");

-- 274. LMS Live Session Attendance
CREATE TABLE "lms_live_session_attendances" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "live_session_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "joined_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "left_at" TIMESTAMPTZ(6),
  "duration_minutes" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "lms_live_session_attendances_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lms_live_session_attendances_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "lms_live_session_attendances_tenant_id_session_student_key" UNIQUE ("tenant_id", "live_session_id", "student_id"),
  CONSTRAINT "lms_live_session_attendances_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lms_live_session_attendances_session_fkey" FOREIGN KEY ("tenant_id", "live_session_id") REFERENCES "lms_live_sessions"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lms_live_session_attendances_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 275. LMS Discussion Questions
CREATE TABLE "lms_discussion_questions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "course_id" UUID NOT NULL,
  "lesson_id" UUID,
  "author_user_id" UUID NOT NULL,
  "author_role" VARCHAR(32) NOT NULL,
  "author_name" VARCHAR(255) NOT NULL,
  "title" VARCHAR(255) NOT NULL,
  "content" TEXT NOT NULL,
  "status" "LmsModerationStatus" NOT NULL DEFAULT 'APPROVED',
  "is_pinned" BOOLEAN NOT NULL DEFAULT false,
  "is_closed" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "lms_discussion_questions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lms_discussion_questions_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "lms_discussion_questions_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lms_discussion_questions_course_fkey" FOREIGN KEY ("tenant_id", "course_id") REFERENCES "lms_courses"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "lms_discussion_questions_tenant_id_course_id_idx" ON "lms_discussion_questions"("tenant_id", "course_id");

-- 276. LMS Discussion Replies
CREATE TABLE "lms_discussion_replies" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "question_id" UUID NOT NULL,
  "author_user_id" UUID NOT NULL,
  "author_role" VARCHAR(32) NOT NULL,
  "author_name" VARCHAR(255) NOT NULL,
  "content" TEXT NOT NULL,
  "is_teacher_answer" BOOLEAN NOT NULL DEFAULT false,
  "status" "LmsModerationStatus" NOT NULL DEFAULT 'APPROVED',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "lms_discussion_replies_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lms_discussion_replies_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "lms_discussion_replies_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lms_discussion_replies_question_fkey" FOREIGN KEY ("tenant_id", "question_id") REFERENCES "lms_discussion_questions"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "lms_discussion_replies_tenant_id_question_id_idx" ON "lms_discussion_replies"("tenant_id", "question_id");

-- 277. LMS Discussion Reports
CREATE TABLE "lms_discussion_reports" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "question_id" UUID,
  "reply_id" UUID,
  "reported_by_user_id" UUID NOT NULL,
  "reason" VARCHAR(255) NOT NULL,
  "status" VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  "reviewed_by_id" UUID,
  "reviewed_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "lms_discussion_reports_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lms_discussion_reports_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "lms_discussion_reports_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lms_discussion_reports_question_fkey" FOREIGN KEY ("tenant_id", "question_id") REFERENCES "lms_discussion_questions"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "lms_discussion_reports_reply_fkey" FOREIGN KEY ("tenant_id", "reply_id") REFERENCES "lms_discussion_replies"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "lms_discussion_reports_tenant_id_question_id_idx" ON "lms_discussion_reports"("tenant_id", "question_id");
CREATE INDEX "lms_discussion_reports_tenant_id_reply_id_idx" ON "lms_discussion_reports"("tenant_id", "reply_id");

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE "lms_courses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lms_courses" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_lms_courses_isolation" ON "lms_courses"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "lms_modules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lms_modules" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_lms_modules_isolation" ON "lms_modules"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "lms_lessons" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lms_lessons" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_lms_lessons_isolation" ON "lms_lessons"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "lms_lesson_attachments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lms_lesson_attachments" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_lms_lesson_attachments_isolation" ON "lms_lesson_attachments"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "lms_lesson_progresses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lms_lesson_progresses" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_lms_lesson_progresses_isolation" ON "lms_lesson_progresses"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "lms_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lms_assignments" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_lms_assignments_isolation" ON "lms_assignments"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "lms_submissions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lms_submissions" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_lms_submissions_isolation" ON "lms_submissions"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "lms_live_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lms_live_sessions" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_lms_live_sessions_isolation" ON "lms_live_sessions"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "lms_live_session_attendances" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lms_live_session_attendances" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_lms_live_session_attendances_isolation" ON "lms_live_session_attendances"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "lms_discussion_questions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lms_discussion_questions" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_lms_discussion_questions_isolation" ON "lms_discussion_questions"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "lms_discussion_replies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lms_discussion_replies" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_lms_discussion_replies_isolation" ON "lms_discussion_replies"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "lms_discussion_reports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lms_discussion_reports" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_lms_discussion_reports_isolation" ON "lms_discussion_reports"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- ============================================================================
-- GRANTS TO app_runtime
-- ============================================================================

GRANT ALL ON TABLE "lms_courses" TO app_runtime;
GRANT ALL ON TABLE "lms_modules" TO app_runtime;
GRANT ALL ON TABLE "lms_lessons" TO app_runtime;
GRANT ALL ON TABLE "lms_lesson_attachments" TO app_runtime;
GRANT ALL ON TABLE "lms_lesson_progresses" TO app_runtime;
GRANT ALL ON TABLE "lms_assignments" TO app_runtime;
GRANT ALL ON TABLE "lms_submissions" TO app_runtime;
GRANT ALL ON TABLE "lms_live_sessions" TO app_runtime;
GRANT ALL ON TABLE "lms_live_session_attendances" TO app_runtime;
GRANT ALL ON TABLE "lms_discussion_questions" TO app_runtime;
GRANT ALL ON TABLE "lms_discussion_replies" TO app_runtime;
GRANT ALL ON TABLE "lms_discussion_reports" TO app_runtime;
