-- AlterTable: Add hero_slides, chairman profile, school/college codes, and about section to cms_site_config
ALTER TABLE "cms_site_config"
    ADD COLUMN IF NOT EXISTS "hero_slides" JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS "school_code" VARCHAR(50),
    ADD COLUMN IF NOT EXISTS "college_code" VARCHAR(50),
    ADD COLUMN IF NOT EXISTS "chairman_name_en" VARCHAR(150),
    ADD COLUMN IF NOT EXISTS "chairman_name_bn" VARCHAR(150),
    ADD COLUMN IF NOT EXISTS "chairman_title_en" VARCHAR(120),
    ADD COLUMN IF NOT EXISTS "chairman_title_bn" VARCHAR(120),
    ADD COLUMN IF NOT EXISTS "chairman_photo_url" VARCHAR(500),
    ADD COLUMN IF NOT EXISTS "chairman_message_en" TEXT,
    ADD COLUMN IF NOT EXISTS "chairman_message_bn" TEXT,
    ADD COLUMN IF NOT EXISTS "about_body_en" TEXT,
    ADD COLUMN IF NOT EXISTS "about_body_bn" TEXT,
    ADD COLUMN IF NOT EXISTS "about_image_url" VARCHAR(500);
