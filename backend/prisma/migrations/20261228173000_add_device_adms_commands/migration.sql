-- Migration: ZKTeco ADMS Device Command Queue & Per-Tenant Serial Number Uniqueness
-- Hand-reviewed for strict multi-tenant RLS, composite FKs, and least-privilege GRANTs.

-- 1. Create Enums
CREATE TYPE "DeviceCommandStatus" AS ENUM ('PENDING', 'SENT', 'EXECUTED', 'FAILED', 'CANCELLED');
CREATE TYPE "DeviceCommandType" AS ENUM ('UPSERT_USER', 'DELETE_USER', 'SYNC_TIME', 'REBOOT');

-- 2. Enforce per-tenant Serial Number uniqueness (PostgreSQL treats NULLs as distinct)
CREATE UNIQUE INDEX IF NOT EXISTS "devices_tenant_id_serial_number_key"
    ON "devices"("tenant_id", "serial_number");

-- 3. CreateTable: device_commands
CREATE TABLE "device_commands" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "device_id" UUID NOT NULL,
    "command_number" SERIAL NOT NULL,
    "command_type" "DeviceCommandType" NOT NULL,
    "payload_text" TEXT NOT NULL,
    "target_person_id" VARCHAR(100),
    "status" "DeviceCommandStatus" NOT NULL DEFAULT 'PENDING',
    "device_return_code" INTEGER,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "sent_at" TIMESTAMPTZ(6),
    "executed_at" TIMESTAMPTZ(6),
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_commands_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "device_commands_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "device_commands_tenant_id_device_id_command_number_key" UNIQUE ("tenant_id", "device_id", "command_number"),
    CONSTRAINT "device_commands_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "device_commands_tenant_id_device_id_fkey" FOREIGN KEY ("tenant_id", "device_id") REFERENCES "devices"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 4. Indexes
CREATE INDEX "device_commands_tenant_id_device_id_status_created_at_idx"
    ON "device_commands"("tenant_id", "device_id", "status", "created_at");

-- 5. Row-Level Security (Strict tenant isolation; missing app.tenant_id yields 0 rows)
ALTER TABLE "device_commands" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "device_commands" FORCE ROW LEVEL SECURITY;

CREATE POLICY "device_commands_tenant_isolation" ON "device_commands"
    FOR ALL
    USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- 6. Least-Privilege Grants for runtime roles
REVOKE ALL ON "device_commands" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
        GRANT SELECT, INSERT, UPDATE, DELETE ON "device_commands" TO app_runtime;
        GRANT USAGE, SELECT ON SEQUENCE "device_commands_command_number_seq" TO app_runtime;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_jobs') THEN
        GRANT SELECT, INSERT, UPDATE ON "device_commands" TO app_jobs;
        GRANT USAGE, SELECT ON SEQUENCE "device_commands_command_number_seq" TO app_jobs;
    END IF;
END $$;
