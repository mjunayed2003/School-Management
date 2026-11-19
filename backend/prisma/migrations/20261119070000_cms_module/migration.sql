-- Migration: 20261119070000_cms_module
-- Description: Content Management System (CMS) tables with Forced Row Level Security and app_runtime grants.

-- 1. Create Enums
CREATE TYPE "CmsContentStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "CustomDomainStatus" AS ENUM ('PENDING', 'VERIFIED', 'FAILED', 'REVOKED');
CREATE TYPE "CmsMediaType" AS ENUM ('IMAGE', 'VIDEO');

-- 2. Create Tables

-- 213. CMS Pages
CREATE TABLE "cms_pages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "title_bn" VARCHAR(255),
    "content" TEXT NOT NULL,
    "excerpt" TEXT,
    "featured_image" VARCHAR(500),
    "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
    "scheduled_at" TIMESTAMPTZ(6),
    "published_at" TIMESTAMPTZ(6),
    "author_id" UUID NOT NULL,
    "approved_by_id" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "rejection_reason" TEXT,
    "seo_title" VARCHAR(255),
    "seo_description" TEXT,
    "seo_keywords" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "version" INTEGER NOT NULL DEFAULT 1,
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "is_nav_menu" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "cms_pages_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cms_pages_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "cms_pages_tenant_id_slug_key" UNIQUE ("tenant_id", "slug"),
    CONSTRAINT "cms_pages_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "cms_pages_tenant_id_status_published_at_idx" ON "cms_pages"("tenant_id", "status", "published_at");

-- 214. CMS Page Versions
CREATE TABLE "cms_page_versions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "page_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "title_bn" VARCHAR(255),
    "content" TEXT NOT NULL,
    "excerpt" TEXT,
    "author_id" UUID NOT NULL,
    "change_summary" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cms_page_versions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cms_page_versions_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "cms_page_versions_tenant_id_page_id_version_number_key" UNIQUE ("tenant_id", "page_id", "version_number"),
    CONSTRAINT "cms_page_versions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "cms_page_versions_tenant_id_page_id_fkey" FOREIGN KEY ("tenant_id", "page_id") REFERENCES "cms_pages"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 215. CMS News
CREATE TABLE "cms_news" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "slug" VARCHAR(150) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "title_bn" VARCHAR(255),
    "summary" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "featured_image" VARCHAR(500),
    "category" VARCHAR(60) NOT NULL DEFAULT 'GENERAL',
    "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
    "scheduled_at" TIMESTAMPTZ(6),
    "published_at" TIMESTAMPTZ(6),
    "author_id" UUID NOT NULL,
    "approved_by_id" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "rejection_reason" TEXT,
    "seo_title" VARCHAR(255),
    "seo_description" TEXT,
    "view_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "cms_news_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cms_news_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "cms_news_tenant_id_slug_key" UNIQUE ("tenant_id", "slug"),
    CONSTRAINT "cms_news_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "cms_news_tenant_id_status_published_at_idx" ON "cms_news"("tenant_id", "status", "published_at");

-- 216. CMS Gallery Albums
CREATE TABLE "cms_gallery_albums" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "title_bn" VARCHAR(255),
    "description" TEXT,
    "cover_image" VARCHAR(500),
    "status" "CmsContentStatus" NOT NULL DEFAULT 'DRAFT',
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "cms_gallery_albums_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cms_gallery_albums_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "cms_gallery_albums_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "cms_gallery_albums_tenant_id_status_order_index_idx" ON "cms_gallery_albums"("tenant_id", "status", "order_index");

-- 217. CMS Gallery Items
CREATE TABLE "cms_gallery_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "album_id" UUID NOT NULL,
    "caption" VARCHAR(255),
    "caption_bn" VARCHAR(255),
    "media_url" VARCHAR(500) NOT NULL,
    "thumbnail_url" VARCHAR(500),
    "media_type" "CmsMediaType" NOT NULL DEFAULT 'IMAGE',
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "cms_gallery_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cms_gallery_items_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "cms_gallery_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "cms_gallery_items_tenant_id_album_id_fkey" FOREIGN KEY ("tenant_id", "album_id") REFERENCES "cms_gallery_albums"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "cms_gallery_items_tenant_id_album_id_order_index_idx" ON "cms_gallery_items"("tenant_id", "album_id", "order_index");

-- 218. CMS Staff Profiles
CREATE TABLE "cms_staff_profiles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "name_bn" VARCHAR(150),
    "designation" VARCHAR(120) NOT NULL,
    "designation_bn" VARCHAR(120),
    "department" VARCHAR(100),
    "photo_url" VARCHAR(500),
    "bio" TEXT,
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "status" "CmsContentStatus" NOT NULL DEFAULT 'PUBLISHED',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "cms_staff_profiles_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cms_staff_profiles_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "cms_staff_profiles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "cms_staff_profiles_tenant_id_is_public_order_index_idx" ON "cms_staff_profiles"("tenant_id", "is_public", "order_index");

-- 219. CMS Admission Information
CREATE TABLE "cms_admission_info" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "academic_session" VARCHAR(50) NOT NULL,
    "headline" VARCHAR(255) NOT NULL,
    "headline_bn" VARCHAR(255),
    "guidelines" TEXT NOT NULL,
    "eligibility_criteria" TEXT NOT NULL,
    "important_dates" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "fee_structure_overview" TEXT,
    "apply_url" VARCHAR(255) NOT NULL DEFAULT '/admissions',
    "is_admission_open" BOOLEAN NOT NULL DEFAULT false,
    "status" "CmsContentStatus" NOT NULL DEFAULT 'PUBLISHED',
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "cms_admission_info_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cms_admission_info_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "cms_admission_info_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 220. CMS Contact Information
CREATE TABLE "cms_contact_info" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "phone" VARCHAR(50) NOT NULL,
    "alternate_phone" VARCHAR(50),
    "email" VARCHAR(120) NOT NULL,
    "address" TEXT NOT NULL,
    "address_bn" TEXT,
    "map_embed_url" VARCHAR(1000),
    "office_hours" VARCHAR(150),
    "social_links" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cms_contact_info_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cms_contact_info_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "cms_contact_info_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 221. CMS Custom Domains
CREATE TABLE "cms_custom_domains" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "domain" VARCHAR(255) NOT NULL,
    "verification_token" VARCHAR(100) NOT NULL,
    "verification_status" "CustomDomainStatus" NOT NULL DEFAULT 'PENDING',
    "verified_at" TIMESTAMPTZ(6),
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "ssl_status" VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    "last_checked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "cms_custom_domains_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cms_custom_domains_domain_key" UNIQUE ("domain"),
    CONSTRAINT "cms_custom_domains_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "cms_custom_domains_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "cms_custom_domains_tenant_id_verification_status_is_active_idx" ON "cms_custom_domains"("tenant_id", "verification_status", "is_active");

-- 3. Row Level Security & Isolation Policies

ALTER TABLE "cms_pages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cms_pages" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_cms_pages" ON "cms_pages"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "cms_page_versions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cms_page_versions" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_cms_page_versions" ON "cms_page_versions"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "cms_news" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cms_news" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_cms_news" ON "cms_news"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "cms_gallery_albums" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cms_gallery_albums" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_cms_gallery_albums" ON "cms_gallery_albums"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "cms_gallery_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cms_gallery_items" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_cms_gallery_items" ON "cms_gallery_items"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "cms_staff_profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cms_staff_profiles" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_cms_staff_profiles" ON "cms_staff_profiles"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "cms_admission_info" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cms_admission_info" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_cms_admission_info" ON "cms_admission_info"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "cms_contact_info" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cms_contact_info" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_cms_contact_info" ON "cms_contact_info"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "cms_custom_domains" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cms_custom_domains" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_cms_custom_domains" ON "cms_custom_domains"
    FOR ALL TO app_runtime
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- 4. Grants to app_runtime
GRANT ALL ON TABLE "cms_pages" TO app_runtime;
GRANT ALL ON TABLE "cms_page_versions" TO app_runtime;
GRANT ALL ON TABLE "cms_news" TO app_runtime;
GRANT ALL ON TABLE "cms_gallery_albums" TO app_runtime;
GRANT ALL ON TABLE "cms_gallery_items" TO app_runtime;
GRANT ALL ON TABLE "cms_staff_profiles" TO app_runtime;
GRANT ALL ON TABLE "cms_admission_info" TO app_runtime;
GRANT ALL ON TABLE "cms_contact_info" TO app_runtime;
GRANT ALL ON TABLE "cms_custom_domains" TO app_runtime;
