-- ==============================================================================
-- Migration: 20261121080000_integrations_api_and_webhooks
-- Description: Tenant API Keys, Scopes, Usage Logs, Outgoing Webhook Endpoints,
--              SSRF Protections, HMAC-SHA256 Delivery Logs, and RLS Policies
-- ==============================================================================

-- 1. Create WebhookDeliveryStatus Enum
DO $$ BEGIN
    CREATE TYPE "WebhookDeliveryStatus" AS ENUM (
        'PENDING',
        'DELIVERED',
        'FAILED',
        'RETRYING'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 2. Create Table: api_keys
CREATE TABLE IF NOT EXISTS "api_keys" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "branch_id" UUID,
    "name" VARCHAR(100) NOT NULL,
    "key_prefix" VARCHAR(16) NOT NULL,
    "key_hash" VARCHAR(255) NOT NULL,
    "scopes" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "ip_allowlist" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "is_sandbox" BOOLEAN NOT NULL DEFAULT false,
    "rate_limit_rpm" INTEGER NOT NULL DEFAULT 60,
    "monthly_quota" INTEGER,
    "expires_at" TIMESTAMPTZ(6),
    "revoked_at" TIMESTAMPTZ(6),
    "revoked_by_user_id" UUID,
    "revocation_reason" TEXT,
    "last_used_at" TIMESTAMPTZ(6),
    "last_used_ip" VARCHAR(45),
    "created_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_keys_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "api_keys_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "api_keys_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "api_keys_tenant_id_branch_id_fkey" FOREIGN KEY ("tenant_id", "branch_id") REFERENCES "branches"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- 3. Create Table: api_key_usage_logs
CREATE TABLE IF NOT EXISTS "api_key_usage_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "api_key_id" UUID NOT NULL,
    "endpoint" VARCHAR(255) NOT NULL,
    "http_method" VARCHAR(10) NOT NULL,
    "status_code" INTEGER NOT NULL,
    "ip_address" VARCHAR(45),
    "user_agent" VARCHAR(255),
    "response_duration_ms" INTEGER NOT NULL,
    "idempotency_key" VARCHAR(100),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_key_usage_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "api_key_usage_logs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "api_key_usage_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "api_key_usage_logs_tenant_id_api_key_id_fkey" FOREIGN KEY ("tenant_id", "api_key_id") REFERENCES "api_keys"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 4. Create Table: webhook_endpoints
CREATE TABLE IF NOT EXISTS "webhook_endpoints" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "branch_id" UUID,
    "url" VARCHAR(1000) NOT NULL,
    "secret" VARCHAR(255) NOT NULL,
    "events" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_sandbox" BOOLEAN NOT NULL DEFAULT false,
    "description" VARCHAR(255),
    "failure_count" INTEGER NOT NULL DEFAULT 0,
    "disabled_at" TIMESTAMPTZ(6),
    "disabled_reason" TEXT,
    "last_success_at" TIMESTAMPTZ(6),
    "last_failure_at" TIMESTAMPTZ(6),
    "created_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_endpoints_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "webhook_endpoints_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "webhook_endpoints_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "webhook_endpoints_tenant_id_branch_id_fkey" FOREIGN KEY ("tenant_id", "branch_id") REFERENCES "branches"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- 5. Create Table: webhook_deliveries
CREATE TABLE IF NOT EXISTS "webhook_deliveries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "endpoint_id" UUID NOT NULL,
    "event_id" VARCHAR(100) NOT NULL,
    "event_type" VARCHAR(100) NOT NULL,
    "payload" JSONB NOT NULL,
    "status_code" INTEGER,
    "request_duration_ms" INTEGER,
    "error_message" TEXT,
    "attempt_number" INTEGER NOT NULL DEFAULT 1,
    "next_retry_at" TIMESTAMPTZ(6),
    "status" "WebhookDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_deliveries_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "webhook_deliveries_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "webhook_deliveries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "webhook_deliveries_tenant_id_endpoint_id_fkey" FOREIGN KEY ("tenant_id", "endpoint_id") REFERENCES "webhook_endpoints"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 6. Indexes
CREATE INDEX IF NOT EXISTS "api_keys_key_prefix_idx" ON "api_keys"("key_prefix");
CREATE INDEX IF NOT EXISTS "api_keys_tenant_id_revoked_at_idx" ON "api_keys"("tenant_id", "revoked_at");
CREATE INDEX IF NOT EXISTS "api_key_usage_logs_tenant_id_api_key_id_idx" ON "api_key_usage_logs"("tenant_id", "api_key_id");
CREATE INDEX IF NOT EXISTS "api_key_usage_logs_api_key_id_created_at_idx" ON "api_key_usage_logs"("api_key_id", "created_at");
CREATE INDEX IF NOT EXISTS "webhook_endpoints_tenant_id_is_active_idx" ON "webhook_endpoints"("tenant_id", "is_active");
CREATE INDEX IF NOT EXISTS "webhook_deliveries_tenant_id_endpoint_id_idx" ON "webhook_deliveries"("tenant_id", "endpoint_id");
CREATE INDEX IF NOT EXISTS "webhook_deliveries_status_next_retry_at_idx" ON "webhook_deliveries"("status", "next_retry_at");

-- 7. Row-Level Security Policies (Tenant Isolation & Platform Bypass)
ALTER TABLE "api_keys" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "api_keys" FORCE ROW LEVEL SECURITY;

CREATE POLICY "tenant_api_keys_isolation" ON "api_keys"
    AS PERMISSIVE
    FOR ALL
    TO app_runtime, app_jobs
    USING (
        (current_setting('app.is_platform', true) = 'true')
        OR (
          tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
          AND (
            branch_id IS NULL
            OR NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
            OR branch_id::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
          )
        )
    )
    WITH CHECK (
        (current_setting('app.is_platform', true) = 'true')
        OR (
          tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
          AND (
            branch_id IS NULL
            OR NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
            OR branch_id::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
          )
        )
    );

ALTER TABLE "api_key_usage_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "api_key_usage_logs" FORCE ROW LEVEL SECURITY;

CREATE POLICY "tenant_api_key_usage_logs_isolation" ON "api_key_usage_logs"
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

ALTER TABLE "webhook_endpoints" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "webhook_endpoints" FORCE ROW LEVEL SECURITY;

CREATE POLICY "tenant_webhook_endpoints_isolation" ON "webhook_endpoints"
    AS PERMISSIVE
    FOR ALL
    TO app_runtime, app_jobs
    USING (
        (current_setting('app.is_platform', true) = 'true')
        OR (
          tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
          AND (
            branch_id IS NULL
            OR NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
            OR branch_id::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
          )
        )
    )
    WITH CHECK (
        (current_setting('app.is_platform', true) = 'true')
        OR (
          tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
          AND (
            branch_id IS NULL
            OR NULLIF(current_setting('app.is_org_wide', true), '')::boolean = true
            OR branch_id::text = ANY(string_to_array(NULLIF(current_setting('app.branch_ids', true), ''), ','))
          )
        )
    );

ALTER TABLE "webhook_deliveries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "webhook_deliveries" FORCE ROW LEVEL SECURITY;

CREATE POLICY "tenant_webhook_deliveries_isolation" ON "webhook_deliveries"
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
GRANT SELECT, INSERT, UPDATE, DELETE ON "api_keys" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "api_key_usage_logs" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "webhook_endpoints" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "webhook_deliveries" TO app_runtime, app_jobs;

-- 9. Seed Permissions
INSERT INTO "permissions" ("id", "code", "module", "description")
VALUES
    (gen_random_uuid(), 'apikey.manage', 'integrations', 'Create, rotate, view and revoke tenant API keys'),
    (gen_random_uuid(), 'webhook.manage', 'integrations', 'Create, update, test and rotate tenant outgoing webhooks')
ON CONFLICT ("code") DO NOTHING;
