-- ============================================================================
-- MIGRATION: 20261118180000_kg_module
-- DESCRIPTION: Kindergarten (KG) Module: Daily Diary, Milestone Assessment,
--              Photo Sharing with Consent, and Pickup Authorization.
-- SECURITY: Row Level Security (RLS) forced, tenant isolation policy, and app_runtime grants.
-- ============================================================================

-- 1. kg_diary_templates
CREATE TABLE IF NOT EXISTS "kg_diary_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "meal_options" JSONB NOT NULL DEFAULT '[]',
    "nap_options" JSONB NOT NULL DEFAULT '[]',
    "mood_options" JSONB NOT NULL DEFAULT '[]',
    "activity_options" JSONB NOT NULL DEFAULT '[]',
    "toilet_options" JSONB NOT NULL DEFAULT '[]',
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kg_diary_templates_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "kg_diary_templates_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_kg_diary_templates_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "kg_diary_templates_tenant_id_is_default_idx" ON "kg_diary_templates"("tenant_id", "is_default");

-- 2. kg_daily_diary_entries
CREATE TABLE IF NOT EXISTS "kg_daily_diary_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "student_id" UUID,
    "entry_date" DATE NOT NULL,
    "author_id" UUID NOT NULL,
    "entry_type" VARCHAR(20) NOT NULL DEFAULT 'PER_CHILD',
    "meals" JSONB,
    "nap" JSONB,
    "mood" VARCHAR(50),
    "toilet" JSONB,
    "activities" JSONB,
    "note_to_parents" TEXT,
    "items_needed" TEXT,
    "locked_at" TIMESTAMPTZ(6),
    "lock_window_minutes" INTEGER NOT NULL DEFAULT 120,
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kg_daily_diary_entries_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "kg_daily_diary_entries_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_kg_daily_diary_entries_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_kg_daily_diary_entries_section" FOREIGN KEY ("tenant_id", "section_id") REFERENCES "sections"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "kg_daily_diary_entries_tenant_id_section_id_entry_date_idx" ON "kg_daily_diary_entries"("tenant_id", "section_id", "entry_date");
CREATE INDEX IF NOT EXISTS "kg_daily_diary_entries_tenant_id_student_id_entry_date_idx" ON "kg_daily_diary_entries"("tenant_id", "student_id", "entry_date");
CREATE INDEX IF NOT EXISTS "kg_daily_diary_entries_tenant_id_author_id_created_at_idx" ON "kg_daily_diary_entries"("tenant_id", "author_id", "created_at");

-- 3. kg_assessment_domains
CREATE TABLE IF NOT EXISTS "kg_assessment_domains" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name_bn" VARCHAR(100) NOT NULL,
    "name_en" VARCHAR(100) NOT NULL,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kg_assessment_domains_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "kg_assessment_domains_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "kg_assessment_domains_tenant_id_code_key" UNIQUE ("tenant_id", "code"),
    CONSTRAINT "fk_kg_assessment_domains_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "kg_assessment_domains_tenant_id_display_order_idx" ON "kg_assessment_domains"("tenant_id", "display_order");

-- 4. kg_assessment_skills
CREATE TABLE IF NOT EXISTS "kg_assessment_skills" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "domain_id" UUID NOT NULL,
    "title_bn" VARCHAR(255) NOT NULL,
    "title_en" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kg_assessment_skills_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "kg_assessment_skills_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_kg_assessment_skills_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_kg_assessment_skills_domain" FOREIGN KEY ("tenant_id", "domain_id") REFERENCES "kg_assessment_domains"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "kg_assessment_skills_tenant_id_domain_id_display_order_idx" ON "kg_assessment_skills"("tenant_id", "domain_id", "display_order");

-- 5. kg_student_milestones
CREATE TABLE IF NOT EXISTS "kg_student_milestones" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "skill_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "term_name" VARCHAR(50) NOT NULL,
    "level" VARCHAR(20) NOT NULL,
    "teacher_notes" TEXT,
    "evaluated_by_id" UUID NOT NULL,
    "evaluated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kg_student_milestones_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "kg_student_milestones_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "kg_student_milestones_unique_evaluation" UNIQUE ("tenant_id", "student_id", "skill_id", "academic_year_id", "term_name"),
    CONSTRAINT "fk_kg_student_milestones_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_kg_student_milestones_student" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_kg_student_milestones_skill" FOREIGN KEY ("tenant_id", "skill_id") REFERENCES "kg_assessment_skills"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "kg_student_milestones_tenant_id_student_id_academic_year_id_idx" ON "kg_student_milestones"("tenant_id", "student_id", "academic_year_id");

-- 6. kg_media_consents
CREATE TABLE IF NOT EXISTS "kg_media_consents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "guardian_id" UUID,
    "consent_given" BOOLEAN NOT NULL DEFAULT false,
    "consent_date" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(6),
    "revocation_reason" TEXT,
    "notes" TEXT,
    "recorded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kg_media_consents_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "kg_media_consents_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "kg_media_consents_tenant_id_student_id_key" UNIQUE ("tenant_id", "student_id"),
    CONSTRAINT "fk_kg_media_consents_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_kg_media_consents_student" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "kg_media_consents_tenant_id_student_id_consent_given_idx" ON "kg_media_consents"("tenant_id", "student_id", "consent_given");

-- 7. kg_class_albums
CREATE TABLE IF NOT EXISTS "kg_class_albums" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kg_class_albums_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "kg_class_albums_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_kg_class_albums_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_kg_class_albums_section" FOREIGN KEY ("tenant_id", "section_id") REFERENCES "sections"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "kg_class_albums_tenant_id_section_id_created_at_idx" ON "kg_class_albums"("tenant_id", "section_id", "created_at");

-- 8. kg_media_items
CREATE TABLE IF NOT EXISTS "kg_media_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "album_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "file_storage_key" VARCHAR(255) NOT NULL,
    "media_type" VARCHAR(20) NOT NULL DEFAULT 'IMAGE',
    "mime_type" VARCHAR(50) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "duration_seconds" INTEGER,
    "caption" TEXT,
    "uploaded_by_id" UUID NOT NULL,
    "sha256_hash" VARCHAR(64) NOT NULL,
    "is_malware_scanned" BOOLEAN NOT NULL DEFAULT true,
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kg_media_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "kg_media_items_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_kg_media_items_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_kg_media_items_album" FOREIGN KEY ("tenant_id", "album_id") REFERENCES "kg_class_albums"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_kg_media_items_section" FOREIGN KEY ("tenant_id", "section_id") REFERENCES "sections"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "kg_media_items_tenant_id_album_id_created_at_idx" ON "kg_media_items"("tenant_id", "album_id", "created_at");
CREATE INDEX IF NOT EXISTS "kg_media_items_tenant_id_section_id_deleted_at_idx" ON "kg_media_items"("tenant_id", "section_id", "deleted_at");

-- 9. kg_media_tags
CREATE TABLE IF NOT EXISTS "kg_media_tags" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "media_item_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "tagged_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kg_media_tags_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "kg_media_tags_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "kg_media_tags_unique_tag" UNIQUE ("tenant_id", "media_item_id", "student_id"),
    CONSTRAINT "fk_kg_media_tags_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_kg_media_tags_media_item" FOREIGN KEY ("tenant_id", "media_item_id") REFERENCES "kg_media_items"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_kg_media_tags_student" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "kg_media_tags_tenant_id_student_id_idx" ON "kg_media_tags"("tenant_id", "student_id");

-- 10. kg_media_access_logs
CREATE TABLE IF NOT EXISTS "kg_media_access_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "media_item_id" UUID NOT NULL,
    "student_id" UUID,
    "user_id" UUID NOT NULL,
    "user_role" VARCHAR(50) NOT NULL,
    "action" VARCHAR(50) NOT NULL DEFAULT 'VIEW',
    "ip_address" VARCHAR(45),
    "user_agent" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kg_media_access_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "kg_media_access_logs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_kg_media_access_logs_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_kg_media_access_logs_media_item" FOREIGN KEY ("tenant_id", "media_item_id") REFERENCES "kg_media_items"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "kg_media_access_logs_tenant_id_media_item_id_created_at_idx" ON "kg_media_access_logs"("tenant_id", "media_item_id", "created_at");
CREATE INDEX IF NOT EXISTS "kg_media_access_logs_tenant_id_user_id_created_at_idx" ON "kg_media_access_logs"("tenant_id", "user_id", "created_at");

-- 11. kg_authorized_pickups
CREATE TABLE IF NOT EXISTS "kg_authorized_pickups" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "relationship" VARCHAR(50) NOT NULL,
    "phone_encrypted" TEXT NOT NULL,
    "phone_blind_index" VARCHAR(64),
    "photo_url" TEXT,
    "id_number_masked" VARCHAR(20),
    "is_blocked" BOOLEAN NOT NULL DEFAULT false,
    "block_reason" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kg_authorized_pickups_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "kg_authorized_pickups_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_kg_authorized_pickups_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_kg_authorized_pickups_student" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "kg_authorized_pickups_tenant_id_student_id_is_active_idx" ON "kg_authorized_pickups"("tenant_id", "student_id", "is_active");
CREATE INDEX IF NOT EXISTS "kg_authorized_pickups_tenant_id_phone_blind_index_idx" ON "kg_authorized_pickups"("tenant_id", "phone_blind_index");

-- 12. kg_pickup_otp_tokens
CREATE TABLE IF NOT EXISTS "kg_pickup_otp_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "pickup_person_id" UUID,
    "person_name" VARCHAR(150) NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "token_type" VARCHAR(20) NOT NULL DEFAULT 'OTP_CODE',
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "is_used" BOOLEAN NOT NULL DEFAULT false,
    "used_at" TIMESTAMPTZ(6),
    "generated_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kg_pickup_otp_tokens_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "kg_pickup_otp_tokens_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_kg_pickup_otp_tokens_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_kg_pickup_otp_tokens_student" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "kg_pickup_otp_tokens_tenant_id_student_id_is_used_idx" ON "kg_pickup_otp_tokens"("tenant_id", "student_id", "is_used");
CREATE INDEX IF NOT EXISTS "kg_pickup_otp_tokens_tenant_id_code_idx" ON "kg_pickup_otp_tokens"("tenant_id", "code");

-- 13. kg_pickup_logs
CREATE TABLE IF NOT EXISTS "kg_pickup_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "pickup_person_name" VARCHAR(150) NOT NULL,
    "pickup_person_phone_encrypted" TEXT,
    "relationship" VARCHAR(50),
    "verified_by_id" UUID NOT NULL,
    "verification_method" VARCHAR(50) NOT NULL,
    "pickup_status" VARCHAR(50) NOT NULL,
    "failure_reason" TEXT,
    "notes" TEXT,
    "alert_triggered" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kg_pickup_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "kg_pickup_logs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_kg_pickup_logs_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "fk_kg_pickup_logs_student" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "kg_pickup_logs_tenant_id_student_id_created_at_idx" ON "kg_pickup_logs"("tenant_id", "student_id", "created_at");
CREATE INDEX IF NOT EXISTS "kg_pickup_logs_tenant_id_verified_by_id_created_at_idx" ON "kg_pickup_logs"("tenant_id", "verified_by_id", "created_at");

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) & TENANT ISOLATION POLICIES
-- ============================================================================

-- 1. kg_diary_templates
ALTER TABLE "kg_diary_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "kg_diary_templates" FORCE ROW LEVEL SECURITY;
CREATE POLICY kg_diary_templates_tenant_isolation_policy ON "kg_diary_templates"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 2. kg_daily_diary_entries
ALTER TABLE "kg_daily_diary_entries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "kg_daily_diary_entries" FORCE ROW LEVEL SECURITY;
CREATE POLICY kg_daily_diary_entries_tenant_isolation_policy ON "kg_daily_diary_entries"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 3. kg_assessment_domains
ALTER TABLE "kg_assessment_domains" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "kg_assessment_domains" FORCE ROW LEVEL SECURITY;
CREATE POLICY kg_assessment_domains_tenant_isolation_policy ON "kg_assessment_domains"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 4. kg_assessment_skills
ALTER TABLE "kg_assessment_skills" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "kg_assessment_skills" FORCE ROW LEVEL SECURITY;
CREATE POLICY kg_assessment_skills_tenant_isolation_policy ON "kg_assessment_skills"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 5. kg_student_milestones
ALTER TABLE "kg_student_milestones" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "kg_student_milestones" FORCE ROW LEVEL SECURITY;
CREATE POLICY kg_student_milestones_tenant_isolation_policy ON "kg_student_milestones"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 6. kg_media_consents
ALTER TABLE "kg_media_consents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "kg_media_consents" FORCE ROW LEVEL SECURITY;
CREATE POLICY kg_media_consents_tenant_isolation_policy ON "kg_media_consents"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 7. kg_class_albums
ALTER TABLE "kg_class_albums" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "kg_class_albums" FORCE ROW LEVEL SECURITY;
CREATE POLICY kg_class_albums_tenant_isolation_policy ON "kg_class_albums"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 8. kg_media_items
ALTER TABLE "kg_media_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "kg_media_items" FORCE ROW LEVEL SECURITY;
CREATE POLICY kg_media_items_tenant_isolation_policy ON "kg_media_items"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 9. kg_media_tags
ALTER TABLE "kg_media_tags" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "kg_media_tags" FORCE ROW LEVEL SECURITY;
CREATE POLICY kg_media_tags_tenant_isolation_policy ON "kg_media_tags"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 10. kg_media_access_logs
ALTER TABLE "kg_media_access_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "kg_media_access_logs" FORCE ROW LEVEL SECURITY;
CREATE POLICY kg_media_access_logs_tenant_isolation_policy ON "kg_media_access_logs"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 11. kg_authorized_pickups
ALTER TABLE "kg_authorized_pickups" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "kg_authorized_pickups" FORCE ROW LEVEL SECURITY;
CREATE POLICY kg_authorized_pickups_tenant_isolation_policy ON "kg_authorized_pickups"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 12. kg_pickup_otp_tokens
ALTER TABLE "kg_pickup_otp_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "kg_pickup_otp_tokens" FORCE ROW LEVEL SECURITY;
CREATE POLICY kg_pickup_otp_tokens_tenant_isolation_policy ON "kg_pickup_otp_tokens"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 13. kg_pickup_logs
ALTER TABLE "kg_pickup_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "kg_pickup_logs" FORCE ROW LEVEL SECURITY;
CREATE POLICY kg_pickup_logs_tenant_isolation_policy ON "kg_pickup_logs"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- ============================================================================
-- GRANTS TO app_runtime ROLE
-- ============================================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON "kg_diary_templates" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "kg_daily_diary_entries" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "kg_assessment_domains" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "kg_assessment_skills" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "kg_student_milestones" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "kg_media_consents" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "kg_class_albums" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "kg_media_items" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "kg_media_tags" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "kg_media_access_logs" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "kg_authorized_pickups" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "kg_pickup_otp_tokens" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "kg_pickup_logs" TO app_runtime;
