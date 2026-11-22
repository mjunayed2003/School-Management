-- CreateEnum
CREATE TYPE "TenantApplicationStatus" AS ENUM ('PENDING', 'CONTACTED', 'APPROVED', 'REJECTED', 'SPAM');

-- CreateEnum
CREATE TYPE "ApplicationBlocklistType" AS ENUM ('EMAIL_HASH', 'PHONE_HASH', 'IP_HASH');

-- CreateTable: tenant_applications (Platform-Level Master Table)
CREATE TABLE "tenant_applications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "status" "TenantApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "name_bn" VARCHAR(255) NOT NULL,
    "name_en" VARCHAR(255) NOT NULL,
    "institution_type" "InstitutionType" NOT NULL,
    "district" VARCHAR(100) NOT NULL,
    "address" TEXT,
    "student_count_estimate" INTEGER NOT NULL,
    "contact_name" VARCHAR(100) NOT NULL,
    "contact_role" VARCHAR(100) NOT NULL,
    "contact_phone_encrypted" TEXT NOT NULL,
    "contact_phone_bidx" VARCHAR(64) NOT NULL,
    "contact_email_encrypted" TEXT NOT NULL,
    "contact_email_bidx" VARCHAR(64) NOT NULL,
    "preferred_plan" VARCHAR(50) NOT NULL,
    "message" TEXT,
    "consent_version" VARCHAR(50) NOT NULL,
    "source_ip_hash" VARCHAR(64) NOT NULL,
    "rejection_reason" TEXT,
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "tenant_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable: tenant_application_notes
CREATE TABLE "tenant_application_notes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "application_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "author_name" VARCHAR(100) NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_application_notes_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "fk_tenant_application_notes_app" FOREIGN KEY ("application_id") REFERENCES "tenant_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable: tenant_application_blocklists
CREATE TABLE "tenant_application_blocklists" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "type" "ApplicationBlocklistType" NOT NULL,
    "value_hash" VARCHAR(64) NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_application_blocklists_pkey" PRIMARY KEY ("id")
);

-- CreateIndexes
CREATE INDEX "tenant_applications_status_created_at_idx" ON "tenant_applications"("status", "created_at");
CREATE INDEX "tenant_applications_contact_email_bidx_idx" ON "tenant_applications"("contact_email_bidx");
CREATE INDEX "tenant_applications_contact_phone_bidx_idx" ON "tenant_applications"("contact_phone_bidx");
CREATE INDEX "tenant_applications_source_ip_hash_idx" ON "tenant_applications"("source_ip_hash");

CREATE INDEX "tenant_application_notes_application_id_created_at_idx" ON "tenant_application_notes"("application_id", "created_at");
CREATE UNIQUE INDEX "tenant_application_blocklists_value_hash_key" ON "tenant_application_blocklists"("value_hash");
CREATE INDEX "tenant_application_blocklists_type_value_hash_idx" ON "tenant_application_blocklists"("type", "value_hash");

-- Security Function: submit_tenant_application (Restricted Insertion Function)
-- Public requests submit via this SECURITY DEFINER function which strictly returns only the new UUID.
-- A public endpoint bug can NEVER execute a SELECT against tenant_applications.
CREATE OR REPLACE FUNCTION submit_tenant_application(
    p_name_bn VARCHAR,
    p_name_en VARCHAR,
    p_institution_type "InstitutionType",
    p_district VARCHAR,
    p_address TEXT,
    p_student_count_estimate INTEGER,
    p_contact_name VARCHAR,
    p_contact_role VARCHAR,
    p_contact_phone_encrypted TEXT,
    p_contact_phone_bidx VARCHAR,
    p_contact_email_encrypted TEXT,
    p_contact_email_bidx VARCHAR,
    p_preferred_plan VARCHAR,
    p_message TEXT,
    p_consent_version VARCHAR,
    p_source_ip_hash VARCHAR
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_id UUID;
BEGIN
    INSERT INTO "tenant_applications" (
        "id",
        "status",
        "name_bn",
        "name_en",
        "institution_type",
        "district",
        "address",
        "student_count_estimate",
        "contact_name",
        "contact_role",
        "contact_phone_encrypted",
        "contact_phone_bidx",
        "contact_email_encrypted",
        "contact_email_bidx",
        "preferred_plan",
        "message",
        "consent_version",
        "source_ip_hash",
        "created_at",
        "updated_at"
    ) VALUES (
        gen_random_uuid(),
        'PENDING'::"TenantApplicationStatus",
        p_name_bn,
        p_name_en,
        p_institution_type,
        p_district,
        p_address,
        p_student_count_estimate,
        p_contact_name,
        p_contact_role,
        p_contact_phone_encrypted,
        p_contact_phone_bidx,
        p_contact_email_encrypted,
        p_contact_email_bidx,
        p_preferred_plan,
        p_message,
        p_consent_version,
        p_source_ip_hash,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    ) RETURNING "id" INTO v_id;

    RETURN v_id;
END;
$$;

-- Explicit Grants
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
        GRANT SELECT, INSERT, UPDATE, DELETE ON "tenant_applications" TO app_runtime;
        GRANT SELECT, INSERT, UPDATE, DELETE ON "tenant_application_notes" TO app_runtime;
        GRANT SELECT, INSERT, UPDATE, DELETE ON "tenant_application_blocklists" TO app_runtime;
        GRANT EXECUTE ON FUNCTION submit_tenant_application TO app_runtime;
    END IF;
END $$;
