-- Migration: 20261119050000_transport_management
-- Description: Transport Management module tables with Forced Row Level Security and app_runtime grants.

-- 1. Create Enums
CREATE TYPE "TransportVehicleType" AS ENUM ('BUS', 'MINIBUS', 'MICROBUS', 'VAN', 'OTHER');
CREATE TYPE "TransportVehicleStatus" AS ENUM ('ACTIVE', 'MAINTENANCE', 'OUT_OF_SERVICE');
CREATE TYPE "TransportStaffType" AS ENUM ('DRIVER', 'HELPER');
CREATE TYPE "TransportTripDirection" AS ENUM ('ROUND_TRIP', 'PICKUP_ONLY', 'DROP_ONLY');
CREATE TYPE "TransportTripType" AS ENUM ('MORNING_PICKUP', 'AFTERNOON_DROP', 'SPECIAL_EVENT');
CREATE TYPE "TransportTripStatus" AS ENUM ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
CREATE TYPE "TransportAttendanceEvent" AS ENUM ('BOARDED', 'ALIGHTED', 'MISSED', 'ABSENT');
CREATE TYPE "TransportScanMethod" AS ENUM ('RFID_TAP', 'BARCODE_SCAN', 'MANUAL', 'AUTO_GEOFENCE');
CREATE TYPE "TransportTrackerStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'REVOKED');
CREATE TYPE "TransportAlertType" AS ENUM ('SPEEDING', 'ROUTE_DEVIATION', 'LATE_ARRIVAL', 'GEOFENCE_EXIT', 'SOS');
CREATE TYPE "TransportAlertSeverity" AS ENUM ('INFO', 'WARNING', 'CRITICAL');

-- 2. Create Tables

-- 188. Transport Routes
CREATE TABLE "transport_routes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "name_bn" VARCHAR(150),
    "description" TEXT,
    "start_location" VARCHAR(200) NOT NULL,
    "end_location" VARCHAR(200) NOT NULL,
    "monthly_fee_minor_units" BIGINT NOT NULL DEFAULT 0,
    "fee_plan_id" UUID,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_routes_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "transport_routes_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "transport_routes_tenant_id_code_key" UNIQUE ("tenant_id", "code"),
    CONSTRAINT "transport_routes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 189. Transport Route Stops
CREATE TABLE "transport_stops" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "route_id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "name_bn" VARCHAR(150),
    "sequence" INTEGER NOT NULL DEFAULT 1,
    "latitude" DECIMAL(10,7) NOT NULL,
    "longitude" DECIMAL(10,7) NOT NULL,
    "pickup_time" VARCHAR(20),
    "drop_time" VARCHAR(20),
    "geofence_radius_meters" INTEGER NOT NULL DEFAULT 100,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_stops_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "transport_stops_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "transport_stops_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transport_stops_tenant_id_route_id_fkey" FOREIGN KEY ("tenant_id", "route_id") REFERENCES "transport_routes"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "transport_stops_tenant_id_route_id_sequence_idx" ON "transport_stops"("tenant_id", "route_id", "sequence");

-- 190. Transport Vehicles
CREATE TABLE "transport_vehicles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "registration_number" VARCHAR(50) NOT NULL,
    "vehicle_type" "TransportVehicleType" NOT NULL DEFAULT 'BUS',
    "capacity" INTEGER NOT NULL DEFAULT 40,
    "status" "TransportVehicleStatus" NOT NULL DEFAULT 'ACTIVE',
    "fitness_expiry_date" DATE NOT NULL,
    "insurance_expiry_date" DATE NOT NULL,
    "tax_token_expiry_date" DATE,
    "assigned_route_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_vehicles_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "transport_vehicles_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "transport_vehicles_tenant_id_registration_number_key" UNIQUE ("tenant_id", "registration_number"),
    CONSTRAINT "transport_vehicles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transport_vehicles_tenant_id_assigned_route_id_fkey" FOREIGN KEY ("tenant_id", "assigned_route_id") REFERENCES "transport_routes"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- 191. Transport Staff
CREATE TABLE "transport_staff" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID,
    "type" "TransportStaffType" NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "name_bn" VARCHAR(150),
    "phone" VARCHAR(30) NOT NULL,
    "license_number" VARCHAR(100),
    "license_expiry_date" DATE,
    "nid_cipher" TEXT,
    "driving_license_cipher" TEXT,
    "police_verification_cipher" TEXT,
    "medical_certificate_cipher" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_staff_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "transport_staff_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "transport_staff_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "transport_staff_tenant_id_type_is_active_idx" ON "transport_staff"("tenant_id", "type", "is_active");

-- 192. Transport Student Assignments
CREATE TABLE "transport_student_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "route_id" UUID NOT NULL,
    "pickup_stop_id" UUID NOT NULL,
    "drop_stop_id" UUID,
    "direction" "TransportTripDirection" NOT NULL DEFAULT 'ROUND_TRIP',
    "monthly_fee_minor_units" BIGINT NOT NULL DEFAULT 0,
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_student_assignments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "transport_student_assignments_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "transport_student_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transport_student_assignments_tenant_id_student_id_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transport_student_assignments_tenant_id_route_id_fkey" FOREIGN KEY ("tenant_id", "route_id") REFERENCES "transport_routes"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transport_student_assignments_tenant_id_pickup_stop_id_fkey" FOREIGN KEY ("tenant_id", "pickup_stop_id") REFERENCES "transport_stops"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transport_student_assignments_tenant_id_drop_stop_id_fkey" FOREIGN KEY ("tenant_id", "drop_stop_id") REFERENCES "transport_stops"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "transport_student_assignments_tenant_id_student_id_is_active_idx" ON "transport_student_assignments"("tenant_id", "student_id", "is_active");
CREATE INDEX "transport_student_assignments_tenant_id_route_id_idx" ON "transport_student_assignments"("tenant_id", "route_id");

-- 193. Transport Trips
CREATE TABLE "transport_trips" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "route_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "helper_id" UUID,
    "trip_type" "TransportTripType" NOT NULL,
    "status" "TransportTripStatus" NOT NULL DEFAULT 'SCHEDULED',
    "trip_date" DATE NOT NULL,
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "current_latitude" DECIMAL(10,7),
    "current_longitude" DECIMAL(10,7),
    "current_speed_kmh" DECIMAL(5,2),
    "last_ping_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_trips_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "transport_trips_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "transport_trips_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transport_trips_tenant_id_route_id_fkey" FOREIGN KEY ("tenant_id", "route_id") REFERENCES "transport_routes"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transport_trips_tenant_id_vehicle_id_fkey" FOREIGN KEY ("tenant_id", "vehicle_id") REFERENCES "transport_vehicles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transport_trips_tenant_id_driver_id_fkey" FOREIGN KEY ("tenant_id", "driver_id") REFERENCES "transport_staff"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transport_trips_tenant_id_helper_id_fkey" FOREIGN KEY ("tenant_id", "helper_id") REFERENCES "transport_staff"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "transport_trips_tenant_id_route_id_status_idx" ON "transport_trips"("tenant_id", "route_id", "status");
CREATE INDEX "transport_trips_tenant_id_status_trip_date_idx" ON "transport_trips"("tenant_id", "status", "trip_date");

-- 194. Transport Attendances
CREATE TABLE "transport_attendances" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "trip_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "stop_id" UUID NOT NULL,
    "event_type" "TransportAttendanceEvent" NOT NULL,
    "scan_method" "TransportScanMethod" NOT NULL DEFAULT 'MANUAL',
    "event_time" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "scanned_by_id" UUID,
    "notification_sent" BOOLEAN NOT NULL DEFAULT false,
    "notification_channel" VARCHAR(50),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_attendances_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "transport_attendances_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "transport_attendances_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transport_attendances_tenant_id_trip_id_fkey" FOREIGN KEY ("tenant_id", "trip_id") REFERENCES "transport_trips"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transport_attendances_tenant_id_student_id_fkey" FOREIGN KEY ("tenant_id", "student_id") REFERENCES "students"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transport_attendances_tenant_id_stop_id_fkey" FOREIGN KEY ("tenant_id", "stop_id") REFERENCES "transport_stops"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "transport_attendances_tenant_id_trip_id_student_id_event_type_idx" ON "transport_attendances"("tenant_id", "trip_id", "student_id", "event_type");

-- 195. Transport Trackers
CREATE TABLE "transport_trackers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "imei" VARCHAR(50) NOT NULL,
    "device_model" VARCHAR(100),
    "secret_cipher" TEXT NOT NULL,
    "secret_last_four" VARCHAR(8) NOT NULL,
    "status" "TransportTrackerStatus" NOT NULL DEFAULT 'ACTIVE',
    "last_ping_at" TIMESTAMPTZ(6),
    "last_latitude" DECIMAL(10,7),
    "last_longitude" DECIMAL(10,7),
    "last_speed_kmh" DECIMAL(5,2),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_trackers_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "transport_trackers_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "transport_trackers_tenant_id_vehicle_id_key" UNIQUE ("tenant_id", "vehicle_id"),
    CONSTRAINT "transport_trackers_tenant_id_imei_key" UNIQUE ("tenant_id", "imei"),
    CONSTRAINT "transport_trackers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transport_trackers_tenant_id_vehicle_id_fkey" FOREIGN KEY ("tenant_id", "vehicle_id") REFERENCES "transport_vehicles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 196. Transport Tracker Nonces
CREATE TABLE "transport_tracker_nonces" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "tracker_id" UUID NOT NULL,
    "nonce" VARCHAR(128) NOT NULL,
    "used_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_tracker_nonces_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "transport_tracker_nonces_tenant_id_tracker_id_nonce_key" UNIQUE ("tenant_id", "tracker_id", "nonce"),
    CONSTRAINT "transport_tracker_nonces_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transport_tracker_nonces_tenant_id_tracker_id_fkey" FOREIGN KEY ("tenant_id", "tracker_id") REFERENCES "transport_trackers"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "transport_tracker_nonces_used_at_idx" ON "transport_tracker_nonces"("used_at");

-- 197. Transport Location Trails
CREATE TABLE "transport_location_trails" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "trip_id" UUID,
    "latitude" DECIMAL(10,7) NOT NULL,
    "longitude" DECIMAL(10,7) NOT NULL,
    "speed_kmh" DECIMAL(5,2) NOT NULL,
    "heading" DECIMAL(5,2),
    "recorded_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_location_trails_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "transport_location_trails_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "transport_location_trails_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transport_location_trails_tenant_id_vehicle_id_fkey" FOREIGN KEY ("tenant_id", "vehicle_id") REFERENCES "transport_vehicles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transport_location_trails_tenant_id_trip_id_fkey" FOREIGN KEY ("tenant_id", "trip_id") REFERENCES "transport_trips"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "transport_location_trails_tenant_id_vehicle_id_recorded_at_idx" ON "transport_location_trails"("tenant_id", "vehicle_id", "recorded_at");
CREATE INDEX "transport_location_trails_recorded_at_idx" ON "transport_location_trails"("recorded_at");

-- 198. Transport Alerts
CREATE TABLE "transport_alerts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "trip_id" UUID,
    "alert_type" "TransportAlertType" NOT NULL,
    "severity" "TransportAlertSeverity" NOT NULL DEFAULT 'WARNING',
    "message" TEXT NOT NULL,
    "metadata" JSONB,
    "is_resolved" BOOLEAN NOT NULL DEFAULT false,
    "resolved_by_id" UUID,
    "resolved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_alerts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "transport_alerts_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "transport_alerts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transport_alerts_tenant_id_vehicle_id_fkey" FOREIGN KEY ("tenant_id", "vehicle_id") REFERENCES "transport_vehicles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "transport_alerts_tenant_id_trip_id_fkey" FOREIGN KEY ("tenant_id", "trip_id") REFERENCES "transport_trips"("tenant_id", "id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "transport_alerts_tenant_id_alert_type_is_resolved_idx" ON "transport_alerts"("tenant_id", "alert_type", "is_resolved");

-- 199. Transport Config
CREATE TABLE "transport_configs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "max_speed_kmh" INTEGER NOT NULL DEFAULT 60,
    "late_arrival_threshold_minutes" INTEGER NOT NULL DEFAULT 15,
    "trail_retention_days" INTEGER NOT NULL DEFAULT 7,
    "notify_guardians_on_boarding" BOOLEAN NOT NULL DEFAULT true,
    "notify_guardians_on_alighting" BOOLEAN NOT NULL DEFAULT true,
    "notify_guardians_on_alerts" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transport_configs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "transport_configs_tenant_id_key" UNIQUE ("tenant_id"),
    CONSTRAINT "transport_configs_tenant_id_id_key" UNIQUE ("tenant_id", "id"),
    CONSTRAINT "transport_configs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- ============================================================================
-- 3. Row-Level Security (RLS) Enablement & Policies
-- ============================================================================

ALTER TABLE "transport_routes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transport_routes" FORCE ROW LEVEL SECURITY;
CREATE POLICY "transport_routes_tenant_isolation" ON "transport_routes"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "transport_stops" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transport_stops" FORCE ROW LEVEL SECURITY;
CREATE POLICY "transport_stops_tenant_isolation" ON "transport_stops"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "transport_vehicles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transport_vehicles" FORCE ROW LEVEL SECURITY;
CREATE POLICY "transport_vehicles_tenant_isolation" ON "transport_vehicles"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "transport_staff" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transport_staff" FORCE ROW LEVEL SECURITY;
CREATE POLICY "transport_staff_tenant_isolation" ON "transport_staff"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "transport_student_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transport_student_assignments" FORCE ROW LEVEL SECURITY;
CREATE POLICY "transport_student_assignments_tenant_isolation" ON "transport_student_assignments"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "transport_trips" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transport_trips" FORCE ROW LEVEL SECURITY;
CREATE POLICY "transport_trips_tenant_isolation" ON "transport_trips"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "transport_attendances" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transport_attendances" FORCE ROW LEVEL SECURITY;
CREATE POLICY "transport_attendances_tenant_isolation" ON "transport_attendances"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "transport_trackers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transport_trackers" FORCE ROW LEVEL SECURITY;
CREATE POLICY "transport_trackers_tenant_isolation" ON "transport_trackers"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "transport_tracker_nonces" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transport_tracker_nonces" FORCE ROW LEVEL SECURITY;
CREATE POLICY "transport_tracker_nonces_tenant_isolation" ON "transport_tracker_nonces"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "transport_location_trails" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transport_location_trails" FORCE ROW LEVEL SECURITY;
CREATE POLICY "transport_location_trails_tenant_isolation" ON "transport_location_trails"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "transport_alerts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transport_alerts" FORCE ROW LEVEL SECURITY;
CREATE POLICY "transport_alerts_tenant_isolation" ON "transport_alerts"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

ALTER TABLE "transport_configs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transport_configs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "transport_configs_tenant_isolation" ON "transport_configs"
    FOR ALL
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- ============================================================================
-- 4. Grants to app_runtime role
-- ============================================================================

GRANT ALL ON TABLE "transport_routes" TO app_runtime;
GRANT ALL ON TABLE "transport_stops" TO app_runtime;
GRANT ALL ON TABLE "transport_vehicles" TO app_runtime;
GRANT ALL ON TABLE "transport_staff" TO app_runtime;
GRANT ALL ON TABLE "transport_student_assignments" TO app_runtime;
GRANT ALL ON TABLE "transport_trips" TO app_runtime;
GRANT ALL ON TABLE "transport_attendances" TO app_runtime;
GRANT ALL ON TABLE "transport_trackers" TO app_runtime;
GRANT ALL ON TABLE "transport_tracker_nonces" TO app_runtime;
GRANT ALL ON TABLE "transport_location_trails" TO app_runtime;
GRANT ALL ON TABLE "transport_alerts" TO app_runtime;
GRANT ALL ON TABLE "transport_configs" TO app_runtime;
