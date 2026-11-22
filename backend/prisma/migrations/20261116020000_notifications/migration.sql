-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('SMS', 'EMAIL');

-- CreateEnum
CREATE TYPE "NotificationStatus" AS ENUM ('QUEUED', 'SENDING', 'SENT', 'DELIVERED', 'FAILED', 'CANCELLED', 'BOUNCED');

-- CreateEnum
CREATE TYPE "SmsLedgerEntryType" AS ENUM ('TOPUP', 'DEBIT', 'REFUND', 'RESERVATION_RELEASE');

-- CreateTable: sms_wallets
CREATE TABLE "sms_wallets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "balance" BIGINT NOT NULL DEFAULT 0,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'BDT',
    "is_auto_topup_enabled" BOOLEAN NOT NULL DEFAULT false,
    "low_balance_threshold" BIGINT NOT NULL DEFAULT 1000,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sms_wallets_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "sms_wallets_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "sms_wallets_tenant_id_key" UNIQUE ("tenant_id"),
    CONSTRAINT "sms_wallets_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: sms_wallet_ledger
CREATE TABLE "sms_wallet_ledger" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "wallet_id" UUID NOT NULL,
    "amount" BIGINT NOT NULL,
    "balance_after" BIGINT NOT NULL,
    "type" "SmsLedgerEntryType" NOT NULL,
    "idempotency_key" VARCHAR(128),
    "reference_type" VARCHAR(64),
    "reference_id" VARCHAR(128),
    "description" VARCHAR(255) NOT NULL,
    "metadata" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sms_wallet_ledger_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "sms_wallet_ledger_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "sms_wallet_ledger_tenant_id_idempotency_key_key" UNIQUE ("tenant_id", "idempotency_key"),
    CONSTRAINT "sms_wallet_ledger_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "sms_wallet_ledger_wallet_fkey" FOREIGN KEY ("tenant_id", "wallet_id") REFERENCES "sms_wallets"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: notification_templates
CREATE TABLE "notification_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "code" VARCHAR(100) NOT NULL,
    "language" VARCHAR(10) NOT NULL DEFAULT 'bn',
    "version" INTEGER NOT NULL DEFAULT 1,
    "channel" "NotificationChannel" NOT NULL DEFAULT 'SMS',
    "title" VARCHAR(255),
    "body" TEXT NOT NULL,
    "allowed_variables" JSONB NOT NULL DEFAULT '[]',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "notification_templates_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "notification_templates_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "notification_templates_tenant_id_code_language_version_key" UNIQUE ("tenant_id", "code", "language", "version"),
    CONSTRAINT "notification_templates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: notification_logs
CREATE TABLE "notification_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "recipient" VARCHAR(255) NOT NULL,
    "recipient_bidx" VARCHAR(64),
    "channel" "NotificationChannel" NOT NULL DEFAULT 'SMS',
    "direction" VARCHAR(20) NOT NULL DEFAULT 'OUTBOUND',
    "status" "NotificationStatus" NOT NULL DEFAULT 'QUEUED',
    "provider" VARCHAR(50) NOT NULL,
    "provider_message_id" VARCHAR(128),
    "sender_id" VARCHAR(50),
    "segment_count" INTEGER NOT NULL DEFAULT 1,
    "encoding" VARCHAR(10) NOT NULL DEFAULT 'UCS2',
    "cost" BIGINT NOT NULL DEFAULT 0,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "error_message" TEXT,
    "delivery_report" JSONB,
    "metadata" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "notification_logs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "notification_logs_tenant_id_idempotency_key_key" UNIQUE ("tenant_id", "idempotency_key"),
    CONSTRAINT "notification_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: notification_opt_outs
CREATE TABLE "notification_opt_outs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "recipient" VARCHAR(255) NOT NULL,
    "recipient_bidx" VARCHAR(64) NOT NULL,
    "channel" "NotificationChannel" NOT NULL DEFAULT 'SMS',
    "reason" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_opt_outs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "notification_opt_outs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "notification_opt_outs_tenant_id_channel_recipient_bidx_key" UNIQUE ("tenant_id", "channel", "recipient_bidx"),
    CONSTRAINT "notification_opt_outs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Indexes
CREATE INDEX "sms_wallets_tenant_id_idx" ON "sms_wallets"("tenant_id");
CREATE INDEX "sms_wallet_ledger_tenant_id_wallet_id_idx" ON "sms_wallet_ledger"("tenant_id", "wallet_id");
CREATE INDEX "sms_wallet_ledger_tenant_id_created_at_idx" ON "sms_wallet_ledger"("tenant_id", "created_at");
CREATE INDEX "notification_templates_tenant_id_code_idx" ON "notification_templates"("tenant_id", "code");
CREATE INDEX "notification_logs_tenant_id_recipient_bidx_idx" ON "notification_logs"("tenant_id", "recipient_bidx");
CREATE INDEX "notification_logs_tenant_id_status_idx" ON "notification_logs"("tenant_id", "status");
CREATE INDEX "notification_logs_tenant_id_created_at_idx" ON "notification_logs"("tenant_id", "created_at");
CREATE INDEX "notification_opt_outs_tenant_id_recipient_bidx_idx" ON "notification_opt_outs"("tenant_id", "recipient_bidx");

-- Security: Enable & Force Row-Level Security
ALTER TABLE "sms_wallets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sms_wallets" FORCE ROW LEVEL SECURITY;

ALTER TABLE "sms_wallet_ledger" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sms_wallet_ledger" FORCE ROW LEVEL SECURITY;

ALTER TABLE "notification_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notification_templates" FORCE ROW LEVEL SECURITY;

ALTER TABLE "notification_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notification_logs" FORCE ROW LEVEL SECURITY;

ALTER TABLE "notification_opt_outs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notification_opt_outs" FORCE ROW LEVEL SECURITY;

-- Tenant Isolation Policies
CREATE POLICY "sms_wallets_tenant_isolation_policy" ON "sms_wallets"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "sms_wallet_ledger_tenant_isolation_policy" ON "sms_wallet_ledger"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "notification_templates_tenant_isolation_policy" ON "notification_templates"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "notification_logs_tenant_isolation_policy" ON "notification_logs"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY "notification_opt_outs_tenant_isolation_policy" ON "notification_opt_outs"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- Security: Grants to app_runtime (non-superuser DML role)
GRANT SELECT, INSERT, UPDATE, DELETE ON "sms_wallets" TO app_runtime;
REVOKE UPDATE, DELETE, TRUNCATE ON "sms_wallet_ledger" FROM app_runtime, app_jobs, PUBLIC;
GRANT SELECT, INSERT ON "sms_wallet_ledger" TO app_runtime, app_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON "notification_templates" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "notification_logs" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "notification_opt_outs" TO app_runtime;

