-- CreateEnum
CREATE TYPE "ImportEntityType" AS ENUM ('STUDENT', 'TEACHER', 'GUARDIAN');

-- CreateEnum
CREATE TYPE "ImportFileType" AS ENUM ('CSV', 'XLSX');

-- CreateEnum
CREATE TYPE "ImportBatchStatus" AS ENUM ('UPLOADED', 'VALIDATED', 'COMMITTED', 'ROLLED_BACK', 'FAILED');

-- CreateTable
CREATE TABLE "import_batches" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "batch_number" VARCHAR(50) NOT NULL,
    "entity_type" "ImportEntityType" NOT NULL,
    "file_type" "ImportFileType" NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "status" "ImportBatchStatus" NOT NULL DEFAULT 'UPLOADED',
    "total_rows" INTEGER NOT NULL DEFAULT 0,
    "valid_rows" INTEGER NOT NULL DEFAULT 0,
    "invalid_rows" INTEGER NOT NULL DEFAULT 0,
    "validation_errors" JSONB,
    "created_entity_ids" JSONB,
    "raw_file_storage_path" VARCHAR(500),
    "rollback_window_hours" INTEGER NOT NULL DEFAULT 24,
    "committed_at" TIMESTAMPTZ(6),
    "committed_by_id" UUID,
    "rolled_back_at" TIMESTAMPTZ(6),
    "rolled_back_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "import_batches_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "import_batches_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "import_batches_tenant_id_batch_number_key" UNIQUE ("tenant_id", "batch_number"),
    CONSTRAINT "import_batches_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "import_batches_tenant_id_idx" ON "import_batches"("tenant_id");
CREATE INDEX "import_batches_tenant_id_entity_type_idx" ON "import_batches"("tenant_id", "entity_type");
CREATE INDEX "import_batches_tenant_id_status_idx" ON "import_batches"("tenant_id", "status");

-- Security: Row-Level Security (RLS) enforcement
ALTER TABLE "import_batches" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "import_batches" FORCE ROW LEVEL SECURITY;

CREATE POLICY "import_batches_tenant_isolation_policy" ON "import_batches"
    FOR ALL
    USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- Security: Grants to app_runtime (non-superuser DML role)
GRANT SELECT, INSERT, UPDATE, DELETE ON "import_batches" TO app_runtime;

