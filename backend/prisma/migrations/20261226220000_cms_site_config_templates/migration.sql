-- CreateTable: cms_site_config (Public Website Template & Principal Customization Config)
CREATE TABLE "cms_site_config" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "template_key" VARCHAR(40) NOT NULL DEFAULT 'modern-campus',
    "primary_color" VARCHAR(20),
    "accent_color" VARCHAR(20),
    "tagline_en" VARCHAR(200),
    "tagline_bn" VARCHAR(200),
    "hero_title_en" VARCHAR(255),
    "hero_title_bn" VARCHAR(255),
    "hero_subtitle_en" TEXT,
    "hero_subtitle_bn" TEXT,
    "hero_banner_url" VARCHAR(500),
    "established_year" VARCHAR(20),
    "eiin_number" VARCHAR(50),
    "principal_name_en" VARCHAR(150),
    "principal_name_bn" VARCHAR(150),
    "principal_title_en" VARCHAR(120),
    "principal_title_bn" VARCHAR(120),
    "principal_photo_url" VARCHAR(500),
    "principal_message_en" TEXT,
    "principal_message_bn" TEXT,
    "stats" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "section_visibility" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cms_site_config_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cms_site_config_tenant_id_key" UNIQUE ("tenant_id"),
    CONSTRAINT "cms_site_config_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "cms_site_config_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Enforce Tenant Isolation via Row Level Security (FORCE RLS)
ALTER TABLE "cms_site_config" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cms_site_config" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_isolation_cms_site_config" ON "cms_site_config";
CREATE POLICY "tenant_isolation_cms_site_config" ON "cms_site_config"
    FOR ALL
    USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- Least-privilege DML grants for app_runtime
REVOKE ALL ON TABLE "cms_site_config" FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "cms_site_config" TO app_runtime;
