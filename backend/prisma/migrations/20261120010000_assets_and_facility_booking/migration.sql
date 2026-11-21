-- ============================================================================
-- Migration: 20261120010000_assets_and_facility_booking
-- Tables 255-265: Asset Categories, Assets Register, Documents, Assignment History,
-- Verification Sessions & Records, Depreciation Entries, Disposal Requests,
-- Maintenance Requests & Work Orders, Preventive Schedules, Facility Room Bookings.
-- PostgreSQL btree_gist extension & Exclusion Constraint for Room Booking Overlaps.
-- Strict Multi-Tenant Forced Row Level Security (RLS) & app_runtime GRANTs.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 1. Create Enums
CREATE TYPE "AssetStatus" AS ENUM (
  'IN_USE',
  'IN_STORE',
  'UNDER_MAINTENANCE',
  'DISPOSED',
  'WRITTEN_OFF',
  'LOST'
);

CREATE TYPE "DepreciationMethod" AS ENUM (
  'STRAIGHT_LINE',
  'REDUCING_BALANCE',
  'NONE'
);

CREATE TYPE "AssetVerificationStatus" AS ENUM (
  'DRAFT',
  'IN_PROGRESS',
  'COMPLETED'
);

CREATE TYPE "AssetCondition" AS ENUM (
  'GOOD',
  'DAMAGED',
  'NEEDS_REPAIR'
);

CREATE TYPE "AssetDiscrepancy" AS ENUM (
  'MATCHED',
  'MISPLACED',
  'MISSING',
  'UNREGISTERED'
);

CREATE TYPE "AssetDisposalMethod" AS ENUM (
  'SCRAP',
  'SALE',
  'DONATION',
  'WRITE_OFF'
);

CREATE TYPE "AssetDisposalStatus" AS ENUM (
  'PENDING',
  'APPROVED',
  'REJECTED'
);

CREATE TYPE "MaintenancePriority" AS ENUM (
  'LOW',
  'MEDIUM',
  'HIGH',
  'URGENT'
);

CREATE TYPE "MaintenanceStatus" AS ENUM (
  'REQUESTED',
  'SCHEDULED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED'
);

CREATE TYPE "RoomBookingStatus" AS ENUM (
  'PENDING',
  'APPROVED',
  'REJECTED',
  'CANCELLED'
);

-- 255. Asset Categories
CREATE TABLE "asset_categories" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "code" VARCHAR(50) NOT NULL,
  "name" VARCHAR(150) NOT NULL,
  "name_bn" VARCHAR(150),
  "description" TEXT,
  "depreciation_method" "DepreciationMethod" NOT NULL DEFAULT 'STRAIGHT_LINE',
  "default_useful_life_months" INTEGER NOT NULL DEFAULT 60,
  "depreciation_rate_basis_points" INTEGER NOT NULL DEFAULT 2000,
  "depreciation_expense_account_id" UUID,
  "accumulated_depreciation_account_id" UUID,
  "asset_account_id" UUID,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "pk_asset_categories" PRIMARY KEY ("id"),
  CONSTRAINT "fk_asset_categories_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "uq_asset_categories_tenant_id" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "uq_asset_categories_tenant_code" UNIQUE ("tenant_id", "code")
);
CREATE INDEX "idx_asset_categories_tenant_active" ON "asset_categories"("tenant_id", "is_active");

-- 256. Asset Master Register
CREATE TABLE "assets" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "asset_tag" VARCHAR(100) NOT NULL,
  "name" VARCHAR(150) NOT NULL,
  "name_bn" VARCHAR(150),
  "category_id" UUID NOT NULL,
  "purchase_date" DATE NOT NULL,
  "purchase_cost_minor_units" BIGINT NOT NULL,
  "salvage_value_minor_units" BIGINT NOT NULL DEFAULT 0,
  "current_book_value_minor_units" BIGINT NOT NULL,
  "depreciation_method" "DepreciationMethod" NOT NULL DEFAULT 'STRAIGHT_LINE',
  "useful_life_months" INTEGER NOT NULL DEFAULT 60,
  "accumulated_depreciation_minor_units" BIGINT NOT NULL DEFAULT 0,
  "last_depreciation_date" DATE,
  "location_room_id" UUID,
  "location_description" VARCHAR(255),
  "custodian_user_id" UUID,
  "department" VARCHAR(100),
  "status" "AssetStatus" NOT NULL DEFAULT 'IN_USE',
  "serial_number" VARCHAR(100),
  "supplier" VARCHAR(150),
  "warranty_expiry_date" DATE,
  "insurance_expiry_date" DATE,
  "invoice_number" VARCHAR(100),
  "qr_code_data" TEXT,
  "notes" TEXT,
  "disposed_at" TIMESTAMPTZ(6),
  "disposal_proceeds_minor_units" BIGINT,
  "disposal_reason" TEXT,
  "disposal_approved_by_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "pk_assets" PRIMARY KEY ("id"),
  CONSTRAINT "fk_assets_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "fk_assets_category" FOREIGN KEY ("tenant_id", "category_id") REFERENCES "asset_categories"("tenant_id", "id") ON DELETE RESTRICT,
  CONSTRAINT "fk_assets_room" FOREIGN KEY ("tenant_id", "location_room_id") REFERENCES "timetable_rooms"("tenant_id", "id") ON DELETE SET NULL,
  CONSTRAINT "uq_assets_tenant_id" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "uq_assets_tenant_tag" UNIQUE ("tenant_id", "asset_tag")
);
CREATE INDEX "idx_assets_tenant_cat_status" ON "assets"("tenant_id", "category_id", "status");
CREATE INDEX "idx_assets_tenant_room" ON "assets"("tenant_id", "location_room_id");
CREATE INDEX "idx_assets_tenant_custodian" ON "assets"("tenant_id", "custodian_user_id");

-- 257. Asset Documents (File Security)
CREATE TABLE "asset_documents" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "asset_id" UUID NOT NULL,
  "file_name" VARCHAR(255) NOT NULL,
  "storage_key" VARCHAR(255) NOT NULL,
  "file_size_bytes" INTEGER NOT NULL,
  "mime_type" VARCHAR(100) NOT NULL,
  "checksum_sha256" VARCHAR(64) NOT NULL,
  "uploaded_by_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "pk_asset_documents" PRIMARY KEY ("id"),
  CONSTRAINT "fk_asset_documents_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "fk_asset_documents_asset" FOREIGN KEY ("tenant_id", "asset_id") REFERENCES "assets"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "uq_asset_documents_tenant_id" UNIQUE ("tenant_id", "id")
);
CREATE INDEX "idx_asset_documents_tenant_asset" ON "asset_documents"("tenant_id", "asset_id");

-- 258. Append-Only Asset Assignment & Transfer History
CREATE TABLE "asset_assignment_histories" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "asset_id" UUID NOT NULL,
  "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "from_custodian_user_id" UUID,
  "to_custodian_user_id" UUID,
  "from_room_id" UUID,
  "to_room_id" UUID,
  "reason" TEXT NOT NULL,
  "authorized_by_id" UUID NOT NULL,

  CONSTRAINT "pk_asset_assignment_histories" PRIMARY KEY ("id"),
  CONSTRAINT "fk_asset_assignment_histories_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "fk_asset_assignment_histories_asset" FOREIGN KEY ("tenant_id", "asset_id") REFERENCES "assets"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "uq_asset_assignment_histories_tenant_id" UNIQUE ("tenant_id", "id")
);
CREATE INDEX "idx_asset_assignment_histories_tenant_asset" ON "asset_assignment_histories"("tenant_id", "asset_id", "assigned_at");

-- 259. Periodic Asset Physical Verification (Stock-Take) Sessions
CREATE TABLE "asset_verification_sessions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "session_code" VARCHAR(50) NOT NULL,
  "title" VARCHAR(150) NOT NULL,
  "start_date" DATE NOT NULL,
  "end_date" DATE,
  "status" "AssetVerificationStatus" NOT NULL DEFAULT 'DRAFT',
  "conducted_by_id" UUID NOT NULL,
  "notes" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "pk_asset_verification_sessions" PRIMARY KEY ("id"),
  CONSTRAINT "fk_asset_verification_sessions_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "uq_asset_verification_sessions_tenant_id" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "uq_asset_verification_sessions_tenant_code" UNIQUE ("tenant_id", "session_code")
);
CREATE INDEX "idx_asset_verification_sessions_tenant_status" ON "asset_verification_sessions"("tenant_id", "status");

-- 260. Asset Verification Records & Discrepancies
CREATE TABLE "asset_verification_records" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "session_id" UUID NOT NULL,
  "asset_id" UUID NOT NULL,
  "scanned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "scanned_location_room_id" UUID,
  "scanned_custodian_user_id" UUID,
  "condition" "AssetCondition" NOT NULL DEFAULT 'GOOD',
  "discrepancy_status" "AssetDiscrepancy" NOT NULL DEFAULT 'MATCHED',
  "notes" TEXT,

  CONSTRAINT "pk_asset_verification_records" PRIMARY KEY ("id"),
  CONSTRAINT "fk_asset_verification_records_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "fk_asset_verification_records_session" FOREIGN KEY ("tenant_id", "session_id") REFERENCES "asset_verification_sessions"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "fk_asset_verification_records_asset" FOREIGN KEY ("tenant_id", "asset_id") REFERENCES "assets"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "uq_asset_verification_records_tenant_id" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "uq_asset_verification_records_session_asset" UNIQUE ("tenant_id", "session_id", "asset_id")
);
CREATE INDEX "idx_asset_verification_records_tenant_session_disc" ON "asset_verification_records"("tenant_id", "session_id", "discrepancy_status");

-- 261. Periodic Asset Depreciation Entries
CREATE TABLE "asset_depreciation_entries" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "asset_id" UUID NOT NULL,
  "period_date" DATE NOT NULL,
  "depreciation_amount_minor_units" BIGINT NOT NULL,
  "book_value_after_minor_units" BIGINT NOT NULL,
  "journal_entry_id" UUID,
  "calculated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "pk_asset_depreciation_entries" PRIMARY KEY ("id"),
  CONSTRAINT "fk_asset_depreciation_entries_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "fk_asset_depreciation_entries_asset" FOREIGN KEY ("tenant_id", "asset_id") REFERENCES "assets"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "fk_asset_depreciation_entries_journal" FOREIGN KEY ("tenant_id", "journal_entry_id") REFERENCES "journal_entries"("tenant_id", "id") ON DELETE SET NULL,
  CONSTRAINT "uq_asset_depreciation_entries_tenant_id" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "uq_asset_depreciation_entries_asset_period" UNIQUE ("tenant_id", "asset_id", "period_date")
);
CREATE INDEX "idx_asset_depreciation_entries_tenant_period" ON "asset_depreciation_entries"("tenant_id", "period_date");

-- 262. Asset Disposal Requests (Maker-Checker Approval)
CREATE TABLE "asset_disposal_requests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "asset_id" UUID NOT NULL,
  "requested_by_id" UUID NOT NULL,
  "disposal_method" "AssetDisposalMethod" NOT NULL,
  "proceeds_minor_units" BIGINT NOT NULL DEFAULT 0,
  "reason" TEXT NOT NULL,
  "status" "AssetDisposalStatus" NOT NULL DEFAULT 'PENDING',
  "reviewed_by_id" UUID,
  "reviewed_at" TIMESTAMPTZ(6),
  "journal_entry_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "pk_asset_disposal_requests" PRIMARY KEY ("id"),
  CONSTRAINT "fk_asset_disposal_requests_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "fk_asset_disposal_requests_asset" FOREIGN KEY ("tenant_id", "asset_id") REFERENCES "assets"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "fk_asset_disposal_requests_journal" FOREIGN KEY ("tenant_id", "journal_entry_id") REFERENCES "journal_entries"("tenant_id", "id") ON DELETE SET NULL,
  CONSTRAINT "uq_asset_disposal_requests_tenant_id" UNIQUE ("tenant_id", "id")
);
CREATE INDEX "idx_asset_disposal_requests_tenant_asset_status" ON "asset_disposal_requests"("tenant_id", "asset_id", "status");

-- 263. Asset Maintenance Requests & Work Orders
CREATE TABLE "asset_maintenance_requests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "asset_id" UUID NOT NULL,
  "request_number" VARCHAR(50) NOT NULL,
  "requested_by_id" UUID NOT NULL,
  "title" VARCHAR(150) NOT NULL,
  "description" TEXT NOT NULL,
  "priority" "MaintenancePriority" NOT NULL DEFAULT 'MEDIUM',
  "status" "MaintenanceStatus" NOT NULL DEFAULT 'REQUESTED',
  "assigned_technician" VARCHAR(150),
  "scheduled_date" DATE,
  "completed_date" DATE,
  "cost_parts_minor_units" BIGINT NOT NULL DEFAULT 0,
  "cost_labor_minor_units" BIGINT NOT NULL DEFAULT 0,
  "total_cost_minor_units" BIGINT NOT NULL DEFAULT 0,
  "resolution_notes" TEXT,
  "inventory_item_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "pk_asset_maintenance_requests" PRIMARY KEY ("id"),
  CONSTRAINT "fk_asset_maintenance_requests_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "fk_asset_maintenance_requests_asset" FOREIGN KEY ("tenant_id", "asset_id") REFERENCES "assets"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "uq_asset_maintenance_requests_tenant_id" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "uq_asset_maintenance_requests_tenant_number" UNIQUE ("tenant_id", "request_number")
);
CREATE INDEX "idx_asset_maintenance_requests_tenant_status" ON "asset_maintenance_requests"("tenant_id", "asset_id", "status");

-- 264. Preventive Maintenance Schedules
CREATE TABLE "asset_preventive_schedules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "asset_id" UUID,
  "category_id" UUID,
  "title" VARCHAR(150) NOT NULL,
  "frequency_days" INTEGER NOT NULL,
  "next_due_date" DATE NOT NULL,
  "last_performed_date" DATE,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "pk_asset_preventive_schedules" PRIMARY KEY ("id"),
  CONSTRAINT "fk_asset_preventive_schedules_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "fk_asset_preventive_schedules_asset" FOREIGN KEY ("tenant_id", "asset_id") REFERENCES "assets"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "fk_asset_preventive_schedules_category" FOREIGN KEY ("tenant_id", "category_id") REFERENCES "asset_categories"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "uq_asset_preventive_schedules_tenant_id" UNIQUE ("tenant_id", "id")
);
CREATE INDEX "idx_asset_preventive_schedules_tenant_due" ON "asset_preventive_schedules"("tenant_id", "next_due_date", "is_active");

-- 265. Facility / Room Bookings
CREATE TABLE "facility_room_bookings" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "room_id" UUID NOT NULL,
  "booking_reference" VARCHAR(50) NOT NULL,
  "booked_by_id" UUID NOT NULL,
  "purpose" VARCHAR(255) NOT NULL,
  "start_time" TIMESTAMPTZ(6) NOT NULL,
  "end_time" TIMESTAMPTZ(6) NOT NULL,
  "status" "RoomBookingStatus" NOT NULL DEFAULT 'APPROVED',
  "is_approval_required" BOOLEAN NOT NULL DEFAULT false,
  "approved_by_id" UUID,
  "rejection_reason" VARCHAR(255),
  "attendees_count" INTEGER,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "pk_facility_room_bookings" PRIMARY KEY ("id"),
  CONSTRAINT "fk_facility_room_bookings_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "fk_facility_room_bookings_room" FOREIGN KEY ("tenant_id", "room_id") REFERENCES "timetable_rooms"("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "uq_facility_room_bookings_tenant_id" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "uq_facility_room_bookings_tenant_ref" UNIQUE ("tenant_id", "booking_reference"),
  CONSTRAINT "chk_facility_booking_time_range" CHECK ("end_time" > "start_time")
);
CREATE INDEX "idx_facility_room_bookings_tenant_room_time" ON "facility_room_bookings"("tenant_id", "room_id", "start_time", "end_time");
CREATE INDEX "idx_facility_room_bookings_tenant_status" ON "facility_room_bookings"("tenant_id", "status", "start_time");

-- Database-Level Exclusion Constraint for Room Booking Conflict Detection
ALTER TABLE "facility_room_bookings"
  ADD CONSTRAINT "exclude_facility_room_booking_overlap"
  EXCLUDE USING gist (
    "tenant_id" WITH =,
    "room_id" WITH =,
    tstzrange("start_time", "end_time") WITH &&
  )
  WHERE ("status" IN ('PENDING', 'APPROVED'));

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) FORCED ON ALL 11 TABLES
-- ============================================================================

ALTER TABLE "asset_categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "asset_categories" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_asset_categories_isolation" ON "asset_categories"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "assets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "assets" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_assets_isolation" ON "assets"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "asset_documents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "asset_documents" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_asset_documents_isolation" ON "asset_documents"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "asset_assignment_histories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "asset_assignment_histories" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_asset_assignment_histories_isolation" ON "asset_assignment_histories"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "asset_verification_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "asset_verification_sessions" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_asset_verification_sessions_isolation" ON "asset_verification_sessions"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "asset_verification_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "asset_verification_records" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_asset_verification_records_isolation" ON "asset_verification_records"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "asset_depreciation_entries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "asset_depreciation_entries" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_asset_depreciation_entries_isolation" ON "asset_depreciation_entries"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "asset_disposal_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "asset_disposal_requests" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_asset_disposal_requests_isolation" ON "asset_disposal_requests"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "asset_maintenance_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "asset_maintenance_requests" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_asset_maintenance_requests_isolation" ON "asset_maintenance_requests"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "asset_preventive_schedules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "asset_preventive_schedules" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_asset_preventive_schedules_isolation" ON "asset_preventive_schedules"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "facility_room_bookings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "facility_room_bookings" FORCE ROW LEVEL SECURITY;
CREATE POLICY "p_facility_room_bookings_isolation" ON "facility_room_bookings"
  FOR ALL TO app_runtime
  USING ("tenant_id" = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK ("tenant_id" = current_setting('app.tenant_id', true)::uuid);

-- ============================================================================
-- GRANTS TO app_runtime
-- ============================================================================

GRANT ALL ON TABLE "asset_categories" TO app_runtime;
GRANT ALL ON TABLE "assets" TO app_runtime;
GRANT ALL ON TABLE "asset_documents" TO app_runtime;
GRANT ALL ON TABLE "asset_assignment_histories" TO app_runtime;
GRANT ALL ON TABLE "asset_verification_sessions" TO app_runtime;
GRANT ALL ON TABLE "asset_verification_records" TO app_runtime;
GRANT ALL ON TABLE "asset_depreciation_entries" TO app_runtime;
GRANT ALL ON TABLE "asset_disposal_requests" TO app_runtime;
GRANT ALL ON TABLE "asset_maintenance_requests" TO app_runtime;
GRANT ALL ON TABLE "asset_preventive_schedules" TO app_runtime;
GRANT ALL ON TABLE "facility_room_bookings" TO app_runtime;
