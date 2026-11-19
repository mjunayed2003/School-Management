-- ============================================================================
-- Migration: 20261119010000_form_fillup
-- Domains: Exam Form Fill-Up & Subject Combination Management
-- Rules: Strict Multi-Tenancy, Forced RLS, Composite Foreign Keys, app_runtime GRANTs
-- ============================================================================

-- 1. subject_combinations
CREATE TABLE IF NOT EXISTS "subject_combinations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name_en" VARCHAR(150) NOT NULL,
    "name_bn" VARCHAR(150) NOT NULL,
    "stream" VARCHAR(50) NOT NULL,
    "academic_year_id" UUID,
    "compulsory_subjects" JSONB NOT NULL DEFAULT '[]',
    "elective_subjects" JSONB NOT NULL DEFAULT '[]',
    "fourth_subject_options" JSONB NOT NULL DEFAULT '[]',
    "min_electives" INTEGER NOT NULL DEFAULT 1,
    "max_electives" INTEGER NOT NULL DEFAULT 1,
    "requires_fourth_subject" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subject_combinations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "subject_combinations_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "subject_combinations_tenant_id_code_key" UNIQUE ("tenant_id", "code"),
    CONSTRAINT "fk_subject_combinations_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "subject_combinations_tenant_stream_idx" ON "subject_combinations"("tenant_id", "stream");

-- 2. student_subject_choices
CREATE TABLE IF NOT EXISTS "student_subject_choices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "combination_id" UUID NOT NULL,
    "selected_electives" JSONB NOT NULL DEFAULT '[]',
    "fourth_subject" VARCHAR(100),
    "is_approved" BOOLEAN NOT NULL DEFAULT false,
    "approved_by_id" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_subject_choices_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "student_subject_choices_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "student_subject_choices_tenant_student_comb_key" UNIQUE ("tenant_id", "student_id", "combination_id"),
    CONSTRAINT "fk_student_subject_choices_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_student_subject_choices_combination" FOREIGN KEY ("tenant_id", "combination_id") REFERENCES "subject_combinations"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "student_subject_choices_tenant_student_idx" ON "student_subject_choices"("tenant_id", "student_id");

-- 3. board_registrations
CREATE TABLE IF NOT EXISTS "board_registrations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "board_name" VARCHAR(100) NOT NULL,
    "exam_type" VARCHAR(50) NOT NULL,
    "session" VARCHAR(30) NOT NULL,
    "registration_number_encrypted" TEXT NOT NULL,
    "registration_number_bidx" VARCHAR(64) NOT NULL,
    "roll_number" VARCHAR(50),
    "center_code" VARCHAR(50),
    "institute_code" VARCHAR(50),
    "candidate_type" VARCHAR(30) NOT NULL DEFAULT 'REGULAR',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "board_registrations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "board_registrations_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "board_registrations_tenant_student_exam_key" UNIQUE ("tenant_id", "student_id", "exam_type"),
    CONSTRAINT "fk_board_registrations_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "board_registrations_tenant_bidx_idx" ON "board_registrations"("tenant_id", "registration_number_bidx");

-- 4. form_fillup_windows
CREATE TABLE IF NOT EXISTS "form_fillup_windows" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "exam_type" VARCHAR(50) NOT NULL,
    "academic_year_id" UUID,
    "start_date" TIMESTAMPTZ(6) NOT NULL,
    "end_date" TIMESTAMPTZ(6) NOT NULL,
    "late_fee_deadline" TIMESTAMPTZ(6),
    "regular_fee_poisha" BIGINT NOT NULL,
    "late_fee_poisha" BIGINT NOT NULL DEFAULT 0,
    "min_attendance_percentage" DECIMAL(5, 2) NOT NULL DEFAULT 75.00,
    "require_dues_cleared" BOOLEAN NOT NULL DEFAULT true,
    "require_prior_passed" BOOLEAN NOT NULL DEFAULT false,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "form_fillup_windows_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "form_fillup_windows_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_form_fillup_windows_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "form_fillup_windows_tenant_exam_type_idx" ON "form_fillup_windows"("tenant_id", "exam_type");

-- 5. exam_form_fillups
CREATE TABLE IF NOT EXISTS "exam_form_fillups" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "window_id" UUID NOT NULL,
    "combination_id" UUID,
    "student_subject_choice_id" UUID,
    "attendance_percentage" DECIMAL(5, 2),
    "dues_cleared" BOOLEAN NOT NULL DEFAULT false,
    "prior_results_satisfied" BOOLEAN NOT NULL DEFAULT true,
    "fee_amount_poisha" BIGINT NOT NULL,
    "late_fee_applied" BOOLEAN NOT NULL DEFAULT false,
    "payment_status" VARCHAR(30) NOT NULL DEFAULT 'UNPAID',
    "payment_reference" VARCHAR(100),
    "paid_at" TIMESTAMPTZ(6),
    "status" VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    "submitted_by_id" UUID,
    "submitted_at" TIMESTAMPTZ(6),
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "rejection_reason" TEXT,
    "remarks" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_form_fillups_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "exam_form_fillups_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "exam_form_fillups_tenant_student_window_key" UNIQUE ("tenant_id", "student_id", "window_id"),
    CONSTRAINT "fk_exam_form_fillups_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_exam_form_fillups_window" FOREIGN KEY ("tenant_id", "window_id") REFERENCES "form_fillup_windows"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_exam_form_fillups_combination" FOREIGN KEY ("tenant_id", "combination_id") REFERENCES "subject_combinations"("tenant_id", "id") ON DELETE SET NULL,
    CONSTRAINT "fk_exam_form_fillups_choice" FOREIGN KEY ("tenant_id", "student_subject_choice_id") REFERENCES "student_subject_choices"("tenant_id", "id") ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS "exam_form_fillups_tenant_window_idx" ON "exam_form_fillups"("tenant_id", "window_id");
CREATE INDEX IF NOT EXISTS "exam_form_fillups_tenant_student_idx" ON "exam_form_fillups"("tenant_id", "student_id");

-- 6. admit_cards
CREATE TABLE IF NOT EXISTS "admit_cards" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "form_fillup_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "admit_card_number" VARCHAR(50) NOT NULL,
    "verification_token" VARCHAR(100) NOT NULL,
    "qr_payload" TEXT NOT NULL,
    "center_name" VARCHAR(150),
    "center_code" VARCHAR(50),
    "issued_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issued_by_id" UUID NOT NULL,
    "reissue_count" INTEGER NOT NULL DEFAULT 0,
    "last_reissue_reason" TEXT,
    "is_valid" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admit_cards_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "admit_cards_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "admit_cards_tenant_form_fillup_key" UNIQUE ("tenant_id", "form_fillup_id"),
    CONSTRAINT "admit_cards_tenant_number_key" UNIQUE ("tenant_id", "admit_card_number"),
    CONSTRAINT "admit_cards_tenant_token_key" UNIQUE ("tenant_id", "verification_token"),
    CONSTRAINT "fk_admit_cards_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_admit_cards_form_fillup" FOREIGN KEY ("tenant_id", "form_fillup_id") REFERENCES "exam_form_fillups"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "admit_cards_tenant_student_idx" ON "admit_cards"("tenant_id", "student_id");

-- 7. admit_card_reissue_logs
CREATE TABLE IF NOT EXISTS "admit_card_reissue_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "admit_card_id" UUID NOT NULL,
    "reissued_by_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "previous_verification_token" VARCHAR(100) NOT NULL,
    "new_verification_token" VARCHAR(100) NOT NULL,
    "reissued_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admit_card_reissue_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "admit_card_reissue_logs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_admit_card_reissue_logs_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_admit_card_reissue_logs_card" FOREIGN KEY ("tenant_id", "admit_card_id") REFERENCES "admit_cards"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "admit_card_reissue_logs_tenant_card_idx" ON "admit_card_reissue_logs"("tenant_id", "admit_card_id");

-- 8. form_fillup_export_logs
CREATE TABLE IF NOT EXISTS "form_fillup_export_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "exported_by_id" UUID NOT NULL,
    "window_id" UUID,
    "export_format" VARCHAR(10) NOT NULL,
    "filter_criteria" JSONB,
    "student_count" INTEGER NOT NULL,
    "file_hash" VARCHAR(64) NOT NULL,
    "watermark" VARCHAR(150) NOT NULL,
    "exported_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "form_fillup_export_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "form_fillup_export_logs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_form_fillup_export_logs_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "form_fillup_export_logs_tenant_user_idx" ON "form_fillup_export_logs"("tenant_id", "exported_by_id");

-- 9. admit_card_sequences
CREATE TABLE IF NOT EXISTS "admit_card_sequences" (
    "tenant_id" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "last_number" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "admit_card_sequences_pkey" PRIMARY KEY ("tenant_id", "year"),
    CONSTRAINT "fk_admit_card_sequences_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

-- ============================================================================
-- ROW LEVEL SECURITY AND POLICIES
-- ============================================================================

-- 1. subject_combinations
ALTER TABLE "subject_combinations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "subject_combinations" FORCE ROW LEVEL SECURITY;
CREATE POLICY subject_combinations_tenant_isolation_policy ON "subject_combinations"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 2. student_subject_choices
ALTER TABLE "student_subject_choices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "student_subject_choices" FORCE ROW LEVEL SECURITY;
CREATE POLICY student_subject_choices_tenant_isolation_policy ON "student_subject_choices"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 3. board_registrations
ALTER TABLE "board_registrations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "board_registrations" FORCE ROW LEVEL SECURITY;
CREATE POLICY board_registrations_tenant_isolation_policy ON "board_registrations"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 4. form_fillup_windows
ALTER TABLE "form_fillup_windows" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "form_fillup_windows" FORCE ROW LEVEL SECURITY;
CREATE POLICY form_fillup_windows_tenant_isolation_policy ON "form_fillup_windows"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 5. exam_form_fillups
ALTER TABLE "exam_form_fillups" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "exam_form_fillups" FORCE ROW LEVEL SECURITY;
CREATE POLICY exam_form_fillups_tenant_isolation_policy ON "exam_form_fillups"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 6. admit_cards
ALTER TABLE "admit_cards" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "admit_cards" FORCE ROW LEVEL SECURITY;
CREATE POLICY admit_cards_tenant_isolation_policy ON "admit_cards"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 7. admit_card_reissue_logs
ALTER TABLE "admit_card_reissue_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "admit_card_reissue_logs" FORCE ROW LEVEL SECURITY;
CREATE POLICY admit_card_reissue_logs_tenant_isolation_policy ON "admit_card_reissue_logs"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 8. form_fillup_export_logs
ALTER TABLE "form_fillup_export_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "form_fillup_export_logs" FORCE ROW LEVEL SECURITY;
CREATE POLICY form_fillup_export_logs_tenant_isolation_policy ON "form_fillup_export_logs"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 9. admit_card_sequences
ALTER TABLE "admit_card_sequences" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "admit_card_sequences" FORCE ROW LEVEL SECURITY;
CREATE POLICY admit_card_sequences_tenant_isolation_policy ON "admit_card_sequences"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- ============================================================================
-- GRANTS TO app_runtime ROLE
-- ============================================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON "subject_combinations" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "student_subject_choices" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "board_registrations" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "form_fillup_windows" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "exam_form_fillups" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "admit_cards" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "admit_card_reissue_logs" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "form_fillup_export_logs" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "admit_card_sequences" TO app_runtime;
