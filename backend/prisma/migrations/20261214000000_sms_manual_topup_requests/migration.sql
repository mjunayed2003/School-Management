-- Migration: Manual SMS Wallet Top-up Requests with Super Admin Approval
-- Hand-reviewed to enforce multi-tenant RLS, duplicate TrxID protection, and least-privilege GRANTs.

-- 1. Create Enums
CREATE TYPE "SmsTopupPaymentMethod" AS ENUM ('BKASH', 'NAGAD', 'ROCKET', 'BANK');
CREATE TYPE "SmsTopupRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- 2. CreateTable: sms_topup_requests
CREATE TABLE "sms_topup_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "requested_by" UUID NOT NULL,
    "amount_poisha" BIGINT NOT NULL CHECK ("amount_poisha" > 0),
    "payment_method" "SmsTopupPaymentMethod" NOT NULL,
    "transaction_id" VARCHAR(100) NOT NULL,
    "sender_number_enc" TEXT,
    "proof_storage_key" VARCHAR(512),
    "proof_mime_type" VARCHAR(64),
    "proof_size_bytes" INTEGER,
    "note" VARCHAR(500),
    "status" "SmsTopupRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "review_note" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sms_topup_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "sms_topup_requests_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "sms_topup_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 3. Indexes & Replay Protection
CREATE INDEX "sms_topup_requests_tenant_id_created_at_idx" ON "sms_topup_requests"("tenant_id", "created_at" DESC);
CREATE INDEX "sms_topup_requests_tenant_id_status_idx" ON "sms_topup_requests"("tenant_id", "status");
CREATE INDEX "sms_topup_requests_status_created_at_idx" ON "sms_topup_requests"("status", "created_at" DESC);

-- Prevent duplicate/replayed TrxID across active or already-credited requests (allows corrected resubmission if REJECTED)
CREATE UNIQUE INDEX "sms_topup_requests_active_trx_unique"
    ON "sms_topup_requests"("payment_method", "transaction_id")
    WHERE "status" IN ('PENDING', 'APPROVED');

-- 4. Row-Level Security (Strict tenant isolation; missing context yields 0 rows; explicit platform context for Super Admin review)
ALTER TABLE "sms_topup_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sms_topup_requests" FORCE ROW LEVEL SECURITY;

CREATE POLICY "sms_topup_requests_isolation_policy" ON "sms_topup_requests"
    FOR ALL
    USING (
        current_setting('app.is_platform', true) = 'true'
        OR "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    )
    WITH CHECK (
        current_setting('app.is_platform', true) = 'true'
        OR "tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    );

-- 5. Least-Privilege Grants for runtime roles (no DELETE on financial top-up records)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
        GRANT SELECT, INSERT, UPDATE ON "sms_topup_requests" TO app_runtime;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_jobs') THEN
        GRANT SELECT ON "sms_topup_requests" TO app_jobs;
    END IF;
END $$;
