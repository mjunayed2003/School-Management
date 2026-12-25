-- Support selecting multiple institution types (e.g. KG + SCHOOL, SCHOOL + COLLEGE)
-- on public tenant applications while retaining institution_type as the primary type.

ALTER TABLE "tenant_applications"
  ADD COLUMN IF NOT EXISTS "institution_types" "InstitutionType"[] NOT NULL DEFAULT ARRAY[]::"InstitutionType"[];

-- Backfill existing applications so institution_types always includes the primary institution_type
UPDATE "tenant_applications"
SET "institution_types" = ARRAY["institution_type"]
WHERE cardinality("institution_types") = 0;

-- Replace the 16-argument SECURITY DEFINER insertion function with a 17-argument version
-- (with a default on the new parameter for safe compatibility)
DROP FUNCTION IF EXISTS submit_tenant_application(
    VARCHAR,
    VARCHAR,
    "InstitutionType",
    VARCHAR,
    TEXT,
    INTEGER,
    VARCHAR,
    VARCHAR,
    TEXT,
    VARCHAR,
    TEXT,
    VARCHAR,
    VARCHAR,
    TEXT,
    VARCHAR,
    VARCHAR
);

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
    p_source_ip_hash VARCHAR,
    p_institution_types "InstitutionType"[] DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_id UUID;
    v_types "InstitutionType"[];
BEGIN
    IF p_institution_types IS NULL OR cardinality(p_institution_types) = 0 THEN
        v_types := ARRAY[p_institution_type];
    ELSE
        v_types := p_institution_types;
    END IF;

    INSERT INTO "tenant_applications" (
        "id",
        "status",
        "name_bn",
        "name_en",
        "institution_type",
        "institution_types",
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
        v_types,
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

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
        GRANT EXECUTE ON FUNCTION submit_tenant_application(
            VARCHAR,
            VARCHAR,
            "InstitutionType",
            VARCHAR,
            TEXT,
            INTEGER,
            VARCHAR,
            VARCHAR,
            TEXT,
            VARCHAR,
            TEXT,
            VARCHAR,
            VARCHAR,
            TEXT,
            VARCHAR,
            VARCHAR,
            "InstitutionType"[]
        ) TO app_runtime;
    END IF;
END $$;
