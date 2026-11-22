-- ============================================================================
-- Migration: 20261121010000_online_exams_module
-- Tables 278-286: Question Bank, Restricted Answer Keys, Online Exams,
-- Exam Rules, Selected Questions, Attempts, Answers, Cheating Signals,
-- and Question Difficulty Statistics.
-- Strict Multi-Tenant Forced Row Level Security (RLS) & app_runtime GRANTs.
-- ============================================================================

-- 1. Create Enums
CREATE TYPE "QuestionType" AS ENUM (
  'MCQ',
  'MULTI_SELECT',
  'TRUE_FALSE',
  'SHORT_ANSWER'
);

CREATE TYPE "QuestionDifficulty" AS ENUM (
  'EASY',
  'MEDIUM',
  'HARD'
);

CREATE TYPE "QuestionLanguage" AS ENUM (
  'BN',
  'EN'
);

CREATE TYPE "OnlineExamStatus" AS ENUM (
  'DRAFT',
  'PUBLISHED',
  'CLOSED',
  'ARCHIVED'
);

CREATE TYPE "ShowResultsPolicy" AS ENUM (
  'IMMEDIATELY',
  'AFTER_EXAM_END',
  'MANUAL_RELEASE'
);

CREATE TYPE "ExamConcurrencySetting" AS ENUM (
  'BLOCK_NEW',
  'INVALIDATE_EXISTING'
);

CREATE TYPE "AttemptStatus" AS ENUM (
  'IN_PROGRESS',
  'SUBMITTED',
  'GRADED',
  'DISQUALIFIED'
);

CREATE TYPE "CheatingSignalType" AS ENUM (
  'TAB_SWITCH',
  'COPY_PASTE',
  'DEVICE_CHANGE',
  'ABNORMAL_SPEED'
);

-- 2. Create Tables

-- 278. Question Bank Items
CREATE TABLE "question_bank_items" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "subject_id" UUID NOT NULL,
  "level_id" UUID NOT NULL,
  "type" "QuestionType" NOT NULL,
  "difficulty" "QuestionDifficulty" NOT NULL,
  "language" "QuestionLanguage" NOT NULL DEFAULT 'BN',
  "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "question_text" TEXT NOT NULL,
  "image_storage_key" VARCHAR(255),
  "options_json" JSONB,
  "default_points" DECIMAL(5, 2) NOT NULL DEFAULT 1.0,
  "version" INTEGER NOT NULL DEFAULT 1,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "author_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "question_bank_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "question_bank_items_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "question_bank_items_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "question_bank_items_subject_fkey" FOREIGN KEY ("tenant_id", "subject_id") REFERENCES "subjects"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "question_bank_items_tenant_id_subject_id_level_id_idx" ON "question_bank_items"("tenant_id", "subject_id", "level_id");
CREATE INDEX "question_bank_items_tenant_id_difficulty_idx" ON "question_bank_items"("tenant_id", "difficulty");

-- 279. Question Answer Keys (Restricted - Stored Separately)
CREATE TABLE "question_answer_keys" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "question_id" UUID NOT NULL,
  "correct_option_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "sample_answer" TEXT,
  "explanation" TEXT,
  "rubric" JSONB,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "question_answer_keys_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "question_answer_keys_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "question_answer_keys_tenant_id_question_id_key" UNIQUE ("tenant_id", "question_id"),
  CONSTRAINT "question_answer_keys_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "question_answer_keys_question_fkey" FOREIGN KEY ("tenant_id", "question_id") REFERENCES "question_bank_items"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 280. Online Exams
CREATE TABLE "online_exams" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "exam_schedule_id" UUID,
  "subject_id" UUID NOT NULL,
  "level_id" UUID NOT NULL,
  "section_id" UUID,
  "title" VARCHAR(255) NOT NULL,
  "description" TEXT,
  "total_marks" DECIMAL(6, 2) NOT NULL DEFAULT 100.0,
  "pass_marks" DECIMAL(6, 2) NOT NULL DEFAULT 40.0,
  "negative_marking_rate" DECIMAL(4, 2) NOT NULL DEFAULT 0.0,
  "duration_minutes" INTEGER NOT NULL,
  "start_time" TIMESTAMPTZ(6) NOT NULL,
  "end_time" TIMESTAMPTZ(6) NOT NULL,
  "attempts_allowed" INTEGER NOT NULL DEFAULT 1,
  "show_results_policy" "ShowResultsPolicy" NOT NULL DEFAULT 'AFTER_EXAM_END',
  "concurrency_setting" "ExamConcurrencySetting" NOT NULL DEFAULT 'BLOCK_NEW',
  "status" "OnlineExamStatus" NOT NULL DEFAULT 'DRAFT',
  "created_by_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),

  CONSTRAINT "online_exams_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "online_exams_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "online_exams_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "online_exams_subject_fkey" FOREIGN KEY ("tenant_id", "subject_id") REFERENCES "subjects"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "online_exams_tenant_id_subject_id_idx" ON "online_exams"("tenant_id", "subject_id");
CREATE INDEX "online_exams_tenant_id_status_idx" ON "online_exams"("tenant_id", "status");

-- 281. Online Exam Question Rules
CREATE TABLE "online_exam_question_rules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "exam_id" UUID NOT NULL,
  "tag" VARCHAR(100),
  "difficulty" "QuestionDifficulty",
  "question_count" INTEGER NOT NULL,
  "points_per_question" DECIMAL(5, 2) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "online_exam_question_rules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "online_exam_question_rules_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "online_exam_question_rules_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "online_exam_question_rules_exam_fkey" FOREIGN KEY ("tenant_id", "exam_id") REFERENCES "online_exams"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "online_exam_question_rules_tenant_id_exam_id_idx" ON "online_exam_question_rules"("tenant_id", "exam_id");

-- 282. Online Exam Questions
CREATE TABLE "online_exam_questions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "exam_id" UUID NOT NULL,
  "question_id" UUID NOT NULL,
  "points" DECIMAL(5, 2) NOT NULL DEFAULT 1.0,
  "order_index" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "online_exam_questions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "online_exam_questions_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "online_exam_questions_tenant_id_exam_id_question_id_key" UNIQUE ("tenant_id", "exam_id", "question_id"),
  CONSTRAINT "online_exam_questions_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "online_exam_questions_exam_fkey" FOREIGN KEY ("tenant_id", "exam_id") REFERENCES "online_exams"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "online_exam_questions_question_fkey" FOREIGN KEY ("tenant_id", "question_id") REFERENCES "question_bank_items"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "online_exam_questions_tenant_id_exam_id_idx" ON "online_exam_questions"("tenant_id", "exam_id");

-- 283. Online Exam Attempts
CREATE TABLE "online_exam_attempts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "exam_id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "attempt_number" INTEGER NOT NULL DEFAULT 1,
  "random_seed" BIGINT NOT NULL,
  "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" TIMESTAMPTZ(6) NOT NULL,
  "submitted_at" TIMESTAMPTZ(6),
  "is_auto_submitted" BOOLEAN NOT NULL DEFAULT false,
  "status" "AttemptStatus" NOT NULL DEFAULT 'IN_PROGRESS',
  "total_score" DECIMAL(6, 2),
  "is_passed" BOOLEAN,
  "active_session_token" VARCHAR(128) NOT NULL,
  "client_ip" VARCHAR(64),
  "user_agent" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "online_exam_attempts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "online_exam_attempts_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "online_exam_attempts_tenant_id_exam_id_student_id_attempt_number_key" UNIQUE ("tenant_id", "exam_id", "student_id", "attempt_number"),
  CONSTRAINT "online_exam_attempts_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "online_exam_attempts_exam_fkey" FOREIGN KEY ("tenant_id", "exam_id") REFERENCES "online_exams"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "online_exam_attempts_student_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "online_exam_attempts_tenant_id_student_id_idx" ON "online_exam_attempts"("tenant_id", "student_id");
CREATE INDEX "online_exam_attempts_tenant_id_exam_id_status_idx" ON "online_exam_attempts"("tenant_id", "exam_id", "status");

-- 284. Online Exam Answers
CREATE TABLE "online_exam_answers" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "attempt_id" UUID NOT NULL,
  "question_id" UUID NOT NULL,
  "selected_option_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "text_answer" TEXT,
  "is_auto_graded" BOOLEAN NOT NULL DEFAULT true,
  "score" DECIMAL(5, 2),
  "graded_by_id" UUID,
  "graded_at" TIMESTAMPTZ(6),
  "feedback" TEXT,
  "autosaved_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "online_exam_answers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "online_exam_answers_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "online_exam_answers_tenant_id_attempt_id_question_id_key" UNIQUE ("tenant_id", "attempt_id", "question_id"),
  CONSTRAINT "online_exam_answers_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "online_exam_answers_attempt_fkey" FOREIGN KEY ("tenant_id", "attempt_id") REFERENCES "online_exam_attempts"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "online_exam_answers_question_fkey" FOREIGN KEY ("tenant_id", "question_id") REFERENCES "question_bank_items"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "online_exam_answers_tenant_id_attempt_id_idx" ON "online_exam_answers"("tenant_id", "attempt_id");

-- 285. Online Exam Cheating Signals
CREATE TABLE "online_exam_cheating_signals" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "attempt_id" UUID NOT NULL,
  "signal_type" "CheatingSignalType" NOT NULL,
  "details" JSONB,
  "occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "context_summary" VARCHAR(255),

  CONSTRAINT "online_exam_cheating_signals_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "online_exam_cheating_signals_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "online_exam_cheating_signals_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "online_exam_cheating_signals_attempt_fkey" FOREIGN KEY ("tenant_id", "attempt_id") REFERENCES "online_exam_attempts"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "online_exam_cheating_signals_tenant_id_attempt_id_idx" ON "online_exam_cheating_signals"("tenant_id", "attempt_id");

-- 286. Online Exam Question Statistics
CREATE TABLE "online_exam_question_stats" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "exam_id" UUID NOT NULL,
  "question_id" UUID NOT NULL,
  "total_attempts" INTEGER NOT NULL DEFAULT 0,
  "correct_attempts" INTEGER NOT NULL DEFAULT 0,
  "difficulty_index" DECIMAL(4, 3) NOT NULL DEFAULT 0.0,
  "discrimination_index" DECIMAL(4, 3),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "online_exam_question_stats_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "online_exam_question_stats_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "online_exam_question_stats_tenant_id_exam_id_question_id_key" UNIQUE ("tenant_id", "exam_id", "question_id"),
  CONSTRAINT "online_exam_question_stats_tenant_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "online_exam_question_stats_exam_fkey" FOREIGN KEY ("tenant_id", "exam_id") REFERENCES "online_exams"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "online_exam_question_stats_question_fkey" FOREIGN KEY ("tenant_id", "question_id") REFERENCES "question_bank_items"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "online_exam_question_stats_tenant_id_exam_id_idx" ON "online_exam_question_stats"("tenant_id", "exam_id");

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE "question_bank_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "question_bank_items" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_question_bank_items_isolation" ON "question_bank_items"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "question_answer_keys" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "question_answer_keys" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_question_answer_keys_isolation" ON "question_answer_keys"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "online_exams" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "online_exams" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_online_exams_isolation" ON "online_exams"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "online_exam_question_rules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "online_exam_question_rules" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_online_exam_question_rules_isolation" ON "online_exam_question_rules"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "online_exam_questions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "online_exam_questions" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_online_exam_questions_isolation" ON "online_exam_questions"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "online_exam_attempts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "online_exam_attempts" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_online_exam_attempts_isolation" ON "online_exam_attempts"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "online_exam_answers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "online_exam_answers" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_online_exam_answers_isolation" ON "online_exam_answers"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "online_exam_cheating_signals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "online_exam_cheating_signals" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_online_exam_cheating_signals_isolation" ON "online_exam_cheating_signals"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "online_exam_question_stats" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "online_exam_question_stats" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_online_exam_question_stats_isolation" ON "online_exam_question_stats"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- ============================================================================
-- GRANTS TO app_runtime
-- ============================================================================

GRANT ALL ON TABLE "question_bank_items" TO app_runtime;
GRANT ALL ON TABLE "question_answer_keys" TO app_runtime;
GRANT ALL ON TABLE "online_exams" TO app_runtime;
GRANT ALL ON TABLE "online_exam_question_rules" TO app_runtime;
GRANT ALL ON TABLE "online_exam_questions" TO app_runtime;
GRANT ALL ON TABLE "online_exam_attempts" TO app_runtime;
GRANT ALL ON TABLE "online_exam_answers" TO app_runtime;
GRANT ALL ON TABLE "online_exam_cheating_signals" TO app_runtime;
GRANT ALL ON TABLE "online_exam_question_stats" TO app_runtime;
