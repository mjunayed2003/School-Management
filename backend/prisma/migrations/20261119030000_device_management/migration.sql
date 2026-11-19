-- ============================================================================
-- Migration: 20261119030000_device_management
-- Domains: Hardware Device Registry, Bridge Authentication, RFID Keyed Hashing,
--          Attendance Event Ingestion, Anomaly Detection & Review
-- Rules: Strict Multi-Tenancy, Forced RLS, Composite Foreign Keys, app_runtime GRANTs
-- ============================================================================

-- 0. Update AttendanceMarkMethod Enum
DO $$ BEGIN
    ALTER TYPE "AttendanceMarkMethod" ADD VALUE IF NOT EXISTS 'DEVICE';
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 1. Create Enums if they do not exist
DO $$ BEGIN
    CREATE TYPE "DeviceType" AS ENUM ('BIOMETRIC', 'RFID_GATE', 'CARD_READER', 'TURNSTILE', 'FACE_RECOGNITION_TERMINAL');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "DeviceStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'REVOKED', 'SUSPENDED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "DeviceEventDirection" AS ENUM ('IN', 'OUT', 'BOTH', 'UNKNOWN');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "DeviceTargetType" AS ENUM ('STUDENT', 'TEACHER', 'STAFF');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "CardEnrollmentStatus" AS ENUM ('ACTIVE', 'DEACTIVATED', 'LOST');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "DeviceAnomalyType" AS ENUM ('IMPOSSIBLE_TRAVEL', 'RAPID_DUPLICATE_PUNCH', 'FAR_PAST_EVENT', 'FUTURE_EVENT', 'UNKNOWN_PERSON', 'LOCKED_DATE');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "DeviceAnomalySeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "DeviceAnomalyStatus" AS ENUM ('PENDING_REVIEW', 'DISMISSED', 'CONFIRMED_ANOMALY', 'RESOLVED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ============================================================================
-- 1. Table: devices
-- ============================================================================
CREATE TABLE IF NOT EXISTS "devices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "device_type" "DeviceType" NOT NULL DEFAULT 'BIOMETRIC',
    "location" VARCHAR(150) NOT NULL,
    "ip_address" VARCHAR(45),
    "mac_address" VARCHAR(30),
    "serial_number" VARCHAR(100),
    "status" "DeviceStatus" NOT NULL DEFAULT 'ACTIVE',
    "credential_cipher" TEXT NOT NULL,
    "secret_last_four" VARCHAR(10) NOT NULL,
    "last_seen_at" TIMESTAMPTZ(6),
    "last_sync_at" TIMESTAMPTZ(6),
    "firmware_version" VARCHAR(50),
    "metadata" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "devices_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "devices_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_devices_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "devices_tenant_status_idx" ON "devices"("tenant_id", "status");

-- ============================================================================
-- 2. Table: device_nonces (Replay Protection)
-- ============================================================================
CREATE TABLE IF NOT EXISTS "device_nonces" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "device_id" UUID NOT NULL,
    "nonce" VARCHAR(100) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_nonces_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "device_nonces_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "device_nonces_tenant_device_nonce_key" UNIQUE ("tenant_id", "device_id", "nonce"),
    CONSTRAINT "fk_device_nonces_device" FOREIGN KEY ("tenant_id", "device_id") REFERENCES "devices"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_device_nonces_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "device_nonces_tenant_expires_idx" ON "device_nonces"("tenant_id", "expires_at");

-- ============================================================================
-- 3. Table: device_person_mappings (Mapping numeric Person IDs to Students/Teachers)
-- ============================================================================
CREATE TABLE IF NOT EXISTS "device_person_mappings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "device_id" UUID,
    "person_id" VARCHAR(100) NOT NULL,
    "target_type" "DeviceTargetType" NOT NULL DEFAULT 'STUDENT',
    "student_id" UUID,
    "teacher_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_person_mappings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "device_person_mappings_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "device_person_mappings_tenant_person_key" UNIQUE ("tenant_id", "person_id"),
    CONSTRAINT "fk_device_person_mappings_device" FOREIGN KEY ("tenant_id", "device_id") REFERENCES "devices"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_device_person_mappings_student" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_device_person_mappings_teacher" FOREIGN KEY ("tenant_id", "teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_device_person_mappings_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "device_person_mappings_tenant_student_idx" ON "device_person_mappings"("tenant_id", "student_id");
CREATE INDEX IF NOT EXISTS "device_person_mappings_tenant_teacher_idx" ON "device_person_mappings"("tenant_id", "teacher_id");

-- ============================================================================
-- 4. Table: device_card_enrollments (Keyed Hash RFID Cards)
-- ============================================================================
CREATE TABLE IF NOT EXISTS "device_card_enrollments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "card_hash" VARCHAR(128) NOT NULL,
    "card_last_four" VARCHAR(10) NOT NULL,
    "target_type" "DeviceTargetType" NOT NULL DEFAULT 'STUDENT',
    "student_id" UUID,
    "teacher_id" UUID,
    "status" "CardEnrollmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "issued_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deactivated_at" TIMESTAMPTZ(6),
    "deactivation_reason" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_card_enrollments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "device_card_enrollments_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "device_card_enrollments_tenant_card_hash_key" UNIQUE ("tenant_id", "card_hash"),
    CONSTRAINT "fk_device_card_enrollments_student" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_device_card_enrollments_teacher" FOREIGN KEY ("tenant_id", "teacher_id") REFERENCES "teachers"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_device_card_enrollments_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "device_card_enrollments_tenant_student_idx" ON "device_card_enrollments"("tenant_id", "student_id");
CREATE INDEX IF NOT EXISTS "device_card_enrollments_tenant_teacher_idx" ON "device_card_enrollments"("tenant_id", "teacher_id");

-- ============================================================================
-- 5. Table: device_attendance_events (Idempotent Raw Ingest Log)
-- ============================================================================
CREATE TABLE IF NOT EXISTS "device_attendance_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "device_id" UUID NOT NULL,
    "person_id" VARCHAR(100) NOT NULL,
    "event_time" TIMESTAMPTZ(6) NOT NULL,
    "direction" "DeviceEventDirection" NOT NULL DEFAULT 'IN',
    "is_processed" BOOLEAN NOT NULL DEFAULT false,
    "processed_at" TIMESTAMPTZ(6),
    "attendance_record_id" UUID,
    "is_anomaly" BOOLEAN NOT NULL DEFAULT false,
    "raw_payload" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_attendance_events_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "device_attendance_events_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "device_attendance_events_tenant_device_person_time_key" UNIQUE ("tenant_id", "device_id", "person_id", "event_time"),
    CONSTRAINT "fk_device_attendance_events_device" FOREIGN KEY ("tenant_id", "device_id") REFERENCES "devices"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_device_attendance_events_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "device_attendance_events_tenant_time_idx" ON "device_attendance_events"("tenant_id", "event_time");
CREATE INDEX IF NOT EXISTS "device_attendance_events_tenant_person_time_idx" ON "device_attendance_events"("tenant_id", "person_id", "event_time");

-- ============================================================================
-- 6. Table: device_event_anomalies
-- ============================================================================
CREATE TABLE IF NOT EXISTS "device_event_anomalies" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "device_id" UUID NOT NULL,
    "person_id" VARCHAR(100) NOT NULL,
    "event_time" TIMESTAMPTZ(6) NOT NULL,
    "anomaly_type" "DeviceAnomalyType" NOT NULL,
    "severity" "DeviceAnomalySeverity" NOT NULL DEFAULT 'MEDIUM',
    "details" JSONB NOT NULL DEFAULT '{}',
    "status" "DeviceAnomalyStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "review_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_event_anomalies_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "device_event_anomalies_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "fk_device_event_anomalies_device" FOREIGN KEY ("tenant_id", "device_id") REFERENCES "devices"("tenant_id", "id") ON DELETE CASCADE,
    CONSTRAINT "fk_device_event_anomalies_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "device_event_anomalies_tenant_status_created_idx" ON "device_event_anomalies"("tenant_id", "status", "created_at");
CREATE INDEX IF NOT EXISTS "device_event_anomalies_tenant_person_idx" ON "device_event_anomalies"("tenant_id", "person_id");

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

-- 1. devices
ALTER TABLE "devices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "devices" FORCE ROW LEVEL SECURITY;
CREATE POLICY devices_tenant_isolation_policy ON "devices"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 2. device_nonces
ALTER TABLE "device_nonces" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "device_nonces" FORCE ROW LEVEL SECURITY;
CREATE POLICY device_nonces_tenant_isolation_policy ON "device_nonces"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 3. device_person_mappings
ALTER TABLE "device_person_mappings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "device_person_mappings" FORCE ROW LEVEL SECURITY;
CREATE POLICY device_person_mappings_tenant_isolation_policy ON "device_person_mappings"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 4. device_card_enrollments
ALTER TABLE "device_card_enrollments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "device_card_enrollments" FORCE ROW LEVEL SECURITY;
CREATE POLICY device_card_enrollments_tenant_isolation_policy ON "device_card_enrollments"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 5. device_attendance_events
ALTER TABLE "device_attendance_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "device_attendance_events" FORCE ROW LEVEL SECURITY;
CREATE POLICY device_attendance_events_tenant_isolation_policy ON "device_attendance_events"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- 6. device_event_anomalies
ALTER TABLE "device_event_anomalies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "device_event_anomalies" FORCE ROW LEVEL SECURITY;
CREATE POLICY device_event_anomalies_tenant_isolation_policy ON "device_event_anomalies"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- ============================================================================
-- GRANTS TO app_runtime ROLE
-- ============================================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON "devices" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "device_nonces" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "device_person_mappings" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "device_card_enrollments" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "device_attendance_events" TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "device_event_anomalies" TO app_runtime;
