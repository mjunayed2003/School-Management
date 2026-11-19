-- ============================================================================
-- Migration: 20261118230000_messaging_complaints_visitors
-- Domains: Parent-Teacher Messaging, Complaints & Suggestions, Visitors Management
-- Rules: Strict Multi-Tenancy, Forced RLS, Composite Foreign Keys, app_runtime GRANTs
-- ============================================================================

-- 1. conversations
CREATE TABLE IF NOT EXISTS "conversations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "guardian_user_id" UUID NOT NULL,
    "staff_user_id" UUID NOT NULL,
    "student_id" UUID,
    "conversation_type" VARCHAR(30) NOT NULL DEFAULT 'PARENT_TEACHER',
    "subject" VARCHAR(150),
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "is_blocked" BOOLEAN NOT NULL DEFAULT false,
    "blocked_by_user_id" UUID,
    "blocked_reason" VARCHAR(255),
    "last_message_at" TIMESTAMPTZ(6),
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "conversations_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "conversations_tenant_guardian_staff_student_key" UNIQUE ("tenant_id", "guardian_user_id", "staff_user_id", "student_id"),
    CONSTRAINT "fk_conversations_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "conversations_tenant_id_guardian_user_id_idx" ON "conversations"("tenant_id", "guardian_user_id");
CREATE INDEX IF NOT EXISTS "conversations_tenant_id_staff_user_id_idx" ON "conversations"("tenant_id", "staff_user_id");
CREATE INDEX IF NOT EXISTS "conversations_tenant_id_student_id_idx" ON "conversations"("tenant_id", "student_id");
CREATE INDEX IF NOT EXISTS "conversations_tenant_id_last_message_at_idx" ON "conversations"("tenant_id", "last_message_at");

-- 2. conversation_messages
CREATE TABLE IF NOT EXISTS "conversation_messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "sender_user_id" UUID NOT NULL,
    "content_encrypted" TEXT NOT NULL,
    "is_abuse_flagged" BOOLEAN NOT NULL DEFAULT false,
    "abuse_flags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "is_moderated" BOOLEAN NOT NULL DEFAULT false,
    "moderation_status" VARCHAR(30) NOT NULL DEFAULT 'NONE',
    "moderation_notes" TEXT,
    "hidden_by_sender" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMPTZ(6),
    "delivered_at" TIMESTAMPTZ(6),
    "notification_held_until" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "conversation_messages_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "conversation_messages_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_conversation_messages_conversation" FOREIGN KEY ("tenant_id", "conversation_id") REFERENCES "conversations"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "conversation_messages_tenant_conv_created_idx" ON "conversation_messages"("tenant_id", "conversation_id", "created_at");
CREATE INDEX IF NOT EXISTS "conversation_messages_tenant_sender_idx" ON "conversation_messages"("tenant_id", "sender_user_id");
CREATE INDEX IF NOT EXISTS "conversation_messages_tenant_abuse_idx" ON "conversation_messages"("tenant_id", "is_abuse_flagged");

-- 3. message_attachments
CREATE TABLE IF NOT EXISTS "message_attachments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "message_id" UUID NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "storage_key" VARCHAR(255) NOT NULL,
    "file_size" INTEGER NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_attachments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "message_attachments_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_message_attachments_message" FOREIGN KEY ("tenant_id", "message_id") REFERENCES "conversation_messages"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "message_attachments_tenant_msg_idx" ON "message_attachments"("tenant_id", "message_id");

-- 4. message_reports
CREATE TABLE IF NOT EXISTS "message_reports" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "message_id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "reported_by_user_id" UUID NOT NULL,
    "reason" VARCHAR(255) NOT NULL,
    "details" TEXT,
    "status" VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "action_taken" VARCHAR(100),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_reports_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "message_reports_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_message_reports_message" FOREIGN KEY ("tenant_id", "message_id") REFERENCES "conversation_messages"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_message_reports_conversation" FOREIGN KEY ("tenant_id", "conversation_id") REFERENCES "conversations"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "message_reports_tenant_status_idx" ON "message_reports"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "message_reports_tenant_msg_idx" ON "message_reports"("tenant_id", "message_id");

-- 5. user_blocks
CREATE TABLE IF NOT EXISTS "user_blocks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "blocker_user_id" UUID NOT NULL,
    "blocked_user_id" UUID NOT NULL,
    "reason" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_blocks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "user_blocks_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "user_blocks_tenant_blocker_blocked_key" UNIQUE ("tenant_id", "blocker_user_id", "blocked_user_id"),
    CONSTRAINT "fk_user_blocks_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "user_blocks_tenant_blocker_idx" ON "user_blocks"("tenant_id", "blocker_user_id");
CREATE INDEX IF NOT EXISTS "user_blocks_tenant_blocked_idx" ON "user_blocks"("tenant_id", "blocked_user_id");

-- 6. messaging_configs
CREATE TABLE IF NOT EXISTS "messaging_configs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "quiet_hours_enabled" BOOLEAN NOT NULL DEFAULT true,
    "quiet_hours_start_utc" VARCHAR(5) NOT NULL DEFAULT '16:00',
    "quiet_hours_end_utc" VARCHAR(5) NOT NULL DEFAULT '01:00',
    "retention_days" INTEGER NOT NULL DEFAULT 365,
    "allow_student_messaging" BOOLEAN NOT NULL DEFAULT false,
    "profanity_filter_enabled" BOOLEAN NOT NULL DEFAULT true,
    "custom_blocked_words" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messaging_configs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "messaging_configs_tenant_id_key" UNIQUE ("tenant_id"),
    CONSTRAINT "messaging_configs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_messaging_configs_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

-- 7. complaints
CREATE TABLE IF NOT EXISTS "complaints" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "tracking_code" VARCHAR(32) NOT NULL,
    "is_anonymous" BOOLEAN NOT NULL DEFAULT false,
    "submitter_user_id" UUID,
    "submitter_role" VARCHAR(30),
    "category" VARCHAR(50) NOT NULL DEFAULT 'OTHER',
    "type" VARCHAR(20) NOT NULL DEFAULT 'COMPLAINT',
    "priority" VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    "status" VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    "assigned_role" VARCHAR(50) NOT NULL DEFAULT 'PRINCIPAL',
    "assigned_user_id" UUID,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL,
    "resolution_summary" TEXT,
    "due_date" TIMESTAMPTZ(6),
    "resolved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "complaints_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "complaints_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "complaints_tenant_id_tracking_code_key" UNIQUE ("tenant_id", "tracking_code"),
    CONSTRAINT "fk_complaints_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "complaints_tenant_status_idx" ON "complaints"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "complaints_tenant_category_idx" ON "complaints"("tenant_id", "category");
CREATE INDEX IF NOT EXISTS "complaints_tenant_submitter_idx" ON "complaints"("tenant_id", "submitter_user_id");

-- 8. complaint_attachments
CREATE TABLE IF NOT EXISTS "complaint_attachments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "complaint_id" UUID NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "storage_key" VARCHAR(255) NOT NULL,
    "file_size" INTEGER NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_attachments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "complaint_attachments_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_complaint_attachments_complaint" FOREIGN KEY ("tenant_id", "complaint_id") REFERENCES "complaints"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "complaint_attachments_tenant_complaint_idx" ON "complaint_attachments"("tenant_id", "complaint_id");

-- 9. complaint_notes
CREATE TABLE IF NOT EXISTS "complaint_notes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "complaint_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "author_name" VARCHAR(100),
    "note" TEXT NOT NULL,
    "is_internal" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_notes_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "complaint_notes_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_complaint_notes_complaint" FOREIGN KEY ("tenant_id", "complaint_id") REFERENCES "complaints"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "complaint_notes_tenant_complaint_idx" ON "complaint_notes"("tenant_id", "complaint_id");

-- 10. visitor_logs
CREATE TABLE IF NOT EXISTS "visitor_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "visitor_name" VARCHAR(150) NOT NULL,
    "phone" VARCHAR(30) NOT NULL,
    "id_number_encrypted" TEXT,
    "id_number_blind_index" VARCHAR(128),
    "id_type" VARCHAR(30),
    "purpose" VARCHAR(255) NOT NULL,
    "host_user_id" UUID NOT NULL,
    "host_name" VARCHAR(150),
    "host_department" VARCHAR(100),
    "badge_number" VARCHAR(50),
    "status" VARCHAR(30) NOT NULL DEFAULT 'PRE_REGISTERED',
    "scheduled_arrival" TIMESTAMPTZ(6),
    "checked_in_at" TIMESTAMPTZ(6),
    "checked_out_at" TIMESTAMPTZ(6),
    "gate_officer_id" UUID,
    "photo_storage_key" VARCHAR(255),
    "has_photo_consent" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "visitor_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "visitor_logs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_visitor_logs_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "visitor_logs_tenant_phone_idx" ON "visitor_logs"("tenant_id", "phone");
CREATE INDEX IF NOT EXISTS "visitor_logs_tenant_status_idx" ON "visitor_logs"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "visitor_logs_tenant_checked_in_idx" ON "visitor_logs"("tenant_id", "checked_in_at");
CREATE INDEX IF NOT EXISTS "visitor_logs_tenant_arrival_idx" ON "visitor_logs"("tenant_id", "scheduled_arrival");

-- 11. visitor_blacklists
CREATE TABLE IF NOT EXISTS "visitor_blacklists" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "visitor_name" VARCHAR(150) NOT NULL,
    "phone" VARCHAR(30),
    "id_number_blind_index" VARCHAR(128),
    "reason" VARCHAR(255) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visitor_blacklists_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "visitor_blacklists_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_visitor_blacklists_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "visitor_blacklists_tenant_phone_idx" ON "visitor_blacklists"("tenant_id", "phone");
CREATE INDEX IF NOT EXISTS "visitor_blacklists_tenant_active_idx" ON "visitor_blacklists"("tenant_id", "is_active");

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES & FORCED ENFORCEMENT
-- ============================================================================

-- 1. conversations
ALTER TABLE "conversations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "conversations" FORCE ROW LEVEL SECURITY;
CREATE POLICY conversations_tenant_isolation_policy ON "conversations"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 2. conversation_messages
ALTER TABLE "conversation_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "conversation_messages" FORCE ROW LEVEL SECURITY;
CREATE POLICY conversation_messages_tenant_isolation_policy ON "conversation_messages"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 3. message_attachments
ALTER TABLE "message_attachments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "message_attachments" FORCE ROW LEVEL SECURITY;
CREATE POLICY message_attachments_tenant_isolation_policy ON "message_attachments"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 4. message_reports
ALTER TABLE "message_reports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "message_reports" FORCE ROW LEVEL SECURITY;
CREATE POLICY message_reports_tenant_isolation_policy ON "message_reports"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 5. user_blocks
ALTER TABLE "user_blocks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_blocks" FORCE ROW LEVEL SECURITY;
CREATE POLICY user_blocks_tenant_isolation_policy ON "user_blocks"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 6. messaging_configs
ALTER TABLE "messaging_configs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "messaging_configs" FORCE ROW LEVEL SECURITY;
CREATE POLICY messaging_configs_tenant_isolation_policy ON "messaging_configs"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 7. complaints
ALTER TABLE "complaints" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "complaints" FORCE ROW LEVEL SECURITY;
CREATE POLICY complaints_tenant_isolation_policy ON "complaints"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 8. complaint_attachments
ALTER TABLE "complaint_attachments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "complaint_attachments" FORCE ROW LEVEL SECURITY;
CREATE POLICY complaint_attachments_tenant_isolation_policy ON "complaint_attachments"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 9. complaint_notes
ALTER TABLE "complaint_notes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "complaint_notes" FORCE ROW LEVEL SECURITY;
CREATE POLICY complaint_notes_tenant_isolation_policy ON "complaint_notes"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 10. visitor_logs
ALTER TABLE "visitor_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "visitor_logs" FORCE ROW LEVEL SECURITY;
CREATE POLICY visitor_logs_tenant_isolation_policy ON "visitor_logs"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 11. visitor_blacklists
ALTER TABLE "visitor_blacklists" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "visitor_blacklists" FORCE ROW LEVEL SECURITY;
CREATE POLICY visitor_blacklists_tenant_isolation_policy ON "visitor_blacklists"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- ============================================================================
-- GRANTS TO app_runtime ROLE
-- ============================================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON "conversations" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "conversation_messages" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "message_attachments" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "message_reports" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "user_blocks" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "messaging_configs" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "complaints" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "complaint_attachments" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "complaint_notes" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "visitor_logs" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "visitor_blacklists" TO app_runtime;
