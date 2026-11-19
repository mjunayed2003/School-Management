-- ============================================================================
-- MIGRATION: 20261118220000_notices_and_events
-- DESCRIPTION: Notices Board and Events Calendar Modules:
--              Notices, Attachments, Version History, Read Receipts,
--              Calendar Events, RSVPs, and User iCal Feed Tokens.
-- SECURITY: Row Level Security (RLS) forced, tenant isolation policy, and app_runtime grants.
-- ============================================================================

-- 1. notices
CREATE TABLE IF NOT EXISTS "notices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "body" TEXT NOT NULL,
    "is_rich_text" BOOLEAN NOT NULL DEFAULT false,
    "target_type" VARCHAR(30) NOT NULL DEFAULT 'ALL',
    "target_roles" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "target_level_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "target_section_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "target_user_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "status" VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    "is_pinned" BOOLEAN NOT NULL DEFAULT false,
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "track_read_receipts" BOOLEAN NOT NULL DEFAULT false,
    "published_at" TIMESTAMPTZ(6),
    "expires_at" TIMESTAMPTZ(6),
    "author_id" UUID NOT NULL,
    "approved_by_id" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "rejection_reason" TEXT,
    "current_version" INTEGER NOT NULL DEFAULT 1,
    "sms_sent" BOOLEAN NOT NULL DEFAULT false,
    "sms_cost_minor" INTEGER,
    "sms_recipient_count" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "notices_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "notices_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_notices_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "notices_tenant_id_status_published_at_idx" ON "notices"("tenant_id", "status", "published_at");
CREATE INDEX IF NOT EXISTS "notices_tenant_id_is_public_status_idx" ON "notices"("tenant_id", "is_public", "status");
CREATE INDEX IF NOT EXISTS "notices_tenant_id_is_pinned_published_at_idx" ON "notices"("tenant_id", "is_pinned", "published_at");
CREATE INDEX IF NOT EXISTS "notices_tenant_id_target_type_idx" ON "notices"("tenant_id", "target_type");

-- 2. notice_attachments
CREATE TABLE IF NOT EXISTS "notice_attachments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "notice_id" UUID NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "storage_key" VARCHAR(500) NOT NULL,
    "file_size" INTEGER NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notice_attachments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "notice_attachments_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_notice_attachments_notice" FOREIGN KEY ("tenant_id", "notice_id") REFERENCES "notices"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "notice_attachments_tenant_id_notice_id_idx" ON "notice_attachments"("tenant_id", "notice_id");

-- 3. notice_versions
CREATE TABLE IF NOT EXISTS "notice_versions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "notice_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "body" TEXT NOT NULL,
    "edited_by_id" UUID NOT NULL,
    "change_summary" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notice_versions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "notice_versions_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "notice_versions_tenant_id_notice_id_version_number_key" UNIQUE ("tenant_id", "notice_id", "version_number"),
    CONSTRAINT "fk_notice_versions_notice" FOREIGN KEY ("tenant_id", "notice_id") REFERENCES "notices"("tenant_id", "id") ON DELETE CASCADE
);

-- 4. notice_read_receipts
CREATE TABLE IF NOT EXISTS "notice_read_receipts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "notice_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "read_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip_address" VARCHAR(45),
    "user_agent" VARCHAR(255),

    CONSTRAINT "notice_read_receipts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "notice_read_receipts_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "notice_read_receipts_tenant_id_notice_id_user_id_key" UNIQUE ("tenant_id", "notice_id", "user_id"),
    CONSTRAINT "fk_notice_read_receipts_notice" FOREIGN KEY ("tenant_id", "notice_id") REFERENCES "notices"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "notice_read_receipts_tenant_id_notice_id_idx" ON "notice_read_receipts"("tenant_id", "notice_id");

-- 5. calendar_events
CREATE TABLE IF NOT EXISTS "calendar_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "location" VARCHAR(255),
    "start_date" TIMESTAMPTZ(6) NOT NULL,
    "end_date" TIMESTAMPTZ(6) NOT NULL,
    "is_all_day" BOOLEAN NOT NULL DEFAULT false,
    "event_type" VARCHAR(40) NOT NULL DEFAULT 'EVENT',
    "audience_type" VARCHAR(30) NOT NULL DEFAULT 'ALL',
    "target_roles" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "target_level_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "target_section_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "target_user_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "is_rsvp_required" BOOLEAN NOT NULL DEFAULT false,
    "max_attendees" INTEGER,
    "linked_holiday_id" UUID,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "calendar_events_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "calendar_events_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_calendar_events_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "calendar_events_tenant_id_start_date_end_date_idx" ON "calendar_events"("tenant_id", "start_date", "end_date");
CREATE INDEX IF NOT EXISTS "calendar_events_tenant_id_event_type_idx" ON "calendar_events"("tenant_id", "event_type");
CREATE INDEX IF NOT EXISTS "calendar_events_tenant_id_audience_type_idx" ON "calendar_events"("tenant_id", "audience_type");

-- 6. event_rsvps
CREATE TABLE IF NOT EXISTS "event_rsvps" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'ATTENDING',
    "response_notes" VARCHAR(255),
    "responded_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_rsvps_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "event_rsvps_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "event_rsvps_tenant_id_event_id_user_id_key" UNIQUE ("tenant_id", "event_id", "user_id"),
    CONSTRAINT "fk_event_rsvps_event" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "calendar_events"("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "event_rsvps_tenant_id_event_id_status_idx" ON "event_rsvps"("tenant_id", "event_id", "status");

-- 7. event_calendar_feed_tokens
CREATE TABLE IF NOT EXISTS "event_calendar_feed_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token" VARCHAR(64) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_accessed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(6),

    CONSTRAINT "event_calendar_feed_tokens_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "event_calendar_feed_tokens_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "event_calendar_feed_tokens_token_key" UNIQUE ("token"),
    CONSTRAINT "fk_event_calendar_feed_tokens_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "event_calendar_feed_tokens_tenant_id_user_id_idx" ON "event_calendar_feed_tokens"("tenant_id", "user_id");

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES & ENFORCEMENT
-- ============================================================================

-- 1. notices
ALTER TABLE "notices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notices" FORCE ROW LEVEL SECURITY;
CREATE POLICY notices_tenant_isolation_policy ON "notices"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 2. notice_attachments
ALTER TABLE "notice_attachments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notice_attachments" FORCE ROW LEVEL SECURITY;
CREATE POLICY notice_attachments_tenant_isolation_policy ON "notice_attachments"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 3. notice_versions
ALTER TABLE "notice_versions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notice_versions" FORCE ROW LEVEL SECURITY;
CREATE POLICY notice_versions_tenant_isolation_policy ON "notice_versions"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 4. notice_read_receipts
ALTER TABLE "notice_read_receipts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notice_read_receipts" FORCE ROW LEVEL SECURITY;
CREATE POLICY notice_read_receipts_tenant_isolation_policy ON "notice_read_receipts"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 5. calendar_events
ALTER TABLE "calendar_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "calendar_events" FORCE ROW LEVEL SECURITY;
CREATE POLICY calendar_events_tenant_isolation_policy ON "calendar_events"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 6. event_rsvps
ALTER TABLE "event_rsvps" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_rsvps" FORCE ROW LEVEL SECURITY;
CREATE POLICY event_rsvps_tenant_isolation_policy ON "event_rsvps"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 7. event_calendar_feed_tokens
ALTER TABLE "event_calendar_feed_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_calendar_feed_tokens" FORCE ROW LEVEL SECURITY;
CREATE POLICY event_calendar_feed_tokens_tenant_isolation_policy ON "event_calendar_feed_tokens"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- ============================================================================
-- GRANTS TO app_runtime ROLE
-- ============================================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON "notices" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "notice_attachments" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "notice_versions" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "notice_read_receipts" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "calendar_events" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "event_rsvps" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "event_calendar_feed_tokens" TO app_runtime;
