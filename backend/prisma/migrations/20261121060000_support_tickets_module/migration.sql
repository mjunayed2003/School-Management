-- Migration: Support Tickets Module (Multi-Tenant Platform Support, SLA, Attachment Rules & Audited Impersonation)
-- Hand-reviewed to enforce tenant RLS, platform context, and least-privilege GRANTs.

-- 1. Create Enums
CREATE TYPE "TicketCategory" AS ENUM ('BILLING', 'TECHNICAL', 'ACCOUNT', 'ACADEMICS', 'FEATURE_REQUEST', 'OTHER');
CREATE TYPE "TicketPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'WAITING_ON_CUSTOMER', 'RESOLVED', 'CLOSED');
CREATE TYPE "TicketSenderType" AS ENUM ('TENANT_USER', 'PLATFORM_AGENT', 'SYSTEM');

-- 2. Alter impersonation_sessions to link to support tickets
ALTER TABLE "impersonation_sessions" ADD COLUMN IF NOT EXISTS "ticket_id" UUID;
CREATE INDEX IF NOT EXISTS "impersonation_sessions_ticket_id_idx" ON "impersonation_sessions"("ticket_id");

-- 3. Create Support Tickets Table (Tenant-Owned)
CREATE TABLE IF NOT EXISTS "support_tickets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "ticket_number" VARCHAR(50) NOT NULL,
    "creator_user_id" UUID NOT NULL,
    "category" "TicketCategory" NOT NULL,
    "priority" "TicketPriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
    "subject" VARCHAR(255) NOT NULL,
    "description" TEXT NOT NULL,
    "related_module" VARCHAR(50),
    "assigned_agent_id" UUID,
    "sla_target_first_response_at" TIMESTAMPTZ(6) NOT NULL,
    "sla_target_resolution_at" TIMESTAMPTZ(6) NOT NULL,
    "first_responded_at" TIMESTAMPTZ(6),
    "resolved_at" TIMESTAMPTZ(6),
    "closed_at" TIMESTAMPTZ(6),
    "sla_first_response_breached" BOOLEAN NOT NULL DEFAULT false,
    "sla_resolution_breached" BOOLEAN NOT NULL DEFAULT false,
    "satisfaction_rating" INTEGER,
    "satisfaction_feedback" TEXT,
    "rated_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),

    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "support_tickets_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "support_tickets_ticket_number_key" UNIQUE ("ticket_number"),
    CONSTRAINT "support_tickets_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 4. Create Support Ticket Messages Table (Tenant-Owned)
CREATE TABLE IF NOT EXISTS "support_ticket_messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "sender_user_id" UUID NOT NULL,
    "sender_type" "TicketSenderType" NOT NULL,
    "content" TEXT NOT NULL,
    "is_internal_note" BOOLEAN NOT NULL DEFAULT false,
    "attachments" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),

    CONSTRAINT "support_ticket_messages_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "support_ticket_messages_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "support_ticket_messages_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "support_ticket_messages_ticket_fkey" FOREIGN KEY ("tenant_id", "ticket_id") REFERENCES "support_tickets"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 5. Create Canned Replies Table (Platform Master)
CREATE TABLE IF NOT EXISTS "support_canned_replies" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "title" VARCHAR(150) NOT NULL,
    "content" TEXT NOT NULL,
    "category" VARCHAR(50),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),

    CONSTRAINT "support_canned_replies_pkey" PRIMARY KEY ("id")
);

-- 6. Indexes
CREATE INDEX IF NOT EXISTS "support_tickets_tenant_id_status_idx" ON "support_tickets"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "support_tickets_tenant_id_priority_idx" ON "support_tickets"("tenant_id", "priority");
CREATE INDEX IF NOT EXISTS "support_tickets_assigned_agent_id_status_idx" ON "support_tickets"("assigned_agent_id", "status");
CREATE INDEX IF NOT EXISTS "support_tickets_sla_first_response_breached_idx" ON "support_tickets"("sla_first_response_breached");
CREATE INDEX IF NOT EXISTS "support_tickets_sla_resolution_breached_idx" ON "support_tickets"("sla_resolution_breached");

CREATE INDEX IF NOT EXISTS "support_ticket_messages_tenant_id_ticket_id_idx" ON "support_ticket_messages"("tenant_id", "ticket_id");
CREATE INDEX IF NOT EXISTS "support_ticket_messages_ticket_id_is_internal_note_idx" ON "support_ticket_messages"("ticket_id", "is_internal_note");

-- 7. Row-Level Security Policies (Tenant Isolation & Platform Bypass)
ALTER TABLE "support_tickets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "support_tickets" FORCE ROW LEVEL SECURITY;

CREATE POLICY "tenant_support_tickets_isolation" ON "support_tickets"
    AS PERMISSIVE
    FOR ALL
    TO app_runtime, app_jobs
    USING (
        (current_setting('app.is_platform', true) = 'true')
        OR (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    )
    WITH CHECK (
        (current_setting('app.is_platform', true) = 'true')
        OR (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    );

ALTER TABLE "support_ticket_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "support_ticket_messages" FORCE ROW LEVEL SECURITY;

CREATE POLICY "tenant_support_ticket_messages_isolation" ON "support_ticket_messages"
    AS PERMISSIVE
    FOR ALL
    TO app_runtime, app_jobs
    USING (
        (current_setting('app.is_platform', true) = 'true')
        OR (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    )
    WITH CHECK (
        (current_setting('app.is_platform', true) = 'true')
        OR (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    );

-- 8. Grant Least-Privilege DML Permissions
GRANT SELECT, INSERT, UPDATE ON "support_tickets" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE ON "support_ticket_messages" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "support_canned_replies" TO app_runtime, app_jobs;

-- 9. Seed Default Canned Replies
INSERT INTO "support_canned_replies" ("id", "title", "content", "category", "is_active", "created_at", "updated_at")
VALUES
    (gen_random_uuid(), 'Billing Inquiry Acknowledged', 'Dear Administrator, we have received your billing query. Our accounts desk is reviewing the invoice line items and will revert shortly with clarification.', 'BILLING', true, now(), now()),
    (gen_random_uuid(), 'Feature Request Logged', 'Thank you for your valuable suggestion. We have submitted this feature request to our product engineering roadmap for evaluation in upcoming development sprints.', 'FEATURE_REQUEST', true, now(), now()),
    (gen_random_uuid(), 'Browser Cache & Local Storage Reset', 'Please try clearing your browser cookies and application cache, or attempt to log in using an Incognito/Private window. This often resolves stale script execution issues.', 'TECHNICAL', true, now(), now()),
    (gen_random_uuid(), 'Biometric Terminal Sync Steps', 'Please verify that the biometric terminal network gateway is reachable and TCP port 4370 is open. Ensure the device serial number matches your configuration in Settings > Devices.', 'TECHNICAL', true, now(), now())
ON CONFLICT DO NOTHING;

-- 10. Seed Permissions
INSERT INTO "permissions" ("id", "code", "module", "description")
VALUES
    (gen_random_uuid(), 'support.create', 'support', 'Create support tickets for tenant organization'),
    (gen_random_uuid(), 'support.read', 'support', 'View and track tenant support tickets and responses'),
    (gen_random_uuid(), 'platform.support.agent', 'platform', 'Platform support agent: view queue across tenants, respond and impersonate with ticket context'),
    (gen_random_uuid(), 'platform.support.manage', 'platform', 'Platform support manager: manage canned replies, SLA configuration, agent assignments and metrics')
ON CONFLICT ("code") DO NOTHING;
