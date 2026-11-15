-- ==============================================================================
-- Migration: 20261115090000_field_encryption_and_blind_indices
-- Description:
-- 1. Alter users table to support encrypted sensitive fields and deterministic blind indices:
--    - phone: Convert to TEXT for AES-256-GCM ciphertext bundles
--    - phone_bidx: VARCHAR(64) for HMAC-SHA256 blind index
--    - nid: TEXT for encrypted National ID
--    - nid_bidx: VARCHAR(64) for HMAC-SHA256 blind index
--    - birth_reg_no: TEXT for encrypted Birth Registration Number
--    - birth_reg_no_bidx: VARCHAR(64) for HMAC-SHA256 blind index
-- 2. Create tenant-scoped composite indices for fast exact-match lookup on blind indices.
-- 3. Grant DML privileges to app_runtime role.
-- ==============================================================================

-- 1. Alter Users Table
ALTER TABLE "users"
  ALTER COLUMN "phone" TYPE TEXT,
  ADD COLUMN IF NOT EXISTS "phone_bidx" VARCHAR(64),
  ADD COLUMN IF NOT EXISTS "nid" TEXT,
  ADD COLUMN IF NOT EXISTS "nid_bidx" VARCHAR(64),
  ADD COLUMN IF NOT EXISTS "birth_reg_no" TEXT,
  ADD COLUMN IF NOT EXISTS "birth_reg_no_bidx" VARCHAR(64);

-- 2. Create Tenant-Scoped Blind Index Lookup Indices
CREATE INDEX IF NOT EXISTS "users_tenant_id_phone_bidx_idx" ON "users"("tenant_id", "phone_bidx");
CREATE INDEX IF NOT EXISTS "users_tenant_id_nid_bidx_idx" ON "users"("tenant_id", "nid_bidx");
CREATE INDEX IF NOT EXISTS "users_tenant_id_birth_reg_no_bidx_idx" ON "users"("tenant_id", "birth_reg_no_bidx");

-- 3. Explicit Grants for app_runtime Role
GRANT SELECT, INSERT, UPDATE, DELETE ON "users" TO app_runtime;

