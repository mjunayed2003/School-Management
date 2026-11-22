-- ============================================================================
-- Reversible Down Migration: 20261121040000_reporting_and_gov_reports
-- Drops reporting and gov reports tables, types, policies and permissions.
-- ============================================================================

-- 1. Drop RLS Policies
DROP POLICY IF EXISTS "gov_report_templates_tenant_isolation" ON "gov_report_templates";
DROP POLICY IF EXISTS "report_exports_tenant_isolation" ON "report_exports";
DROP POLICY IF EXISTS "scheduled_reports_tenant_isolation" ON "scheduled_reports";
DROP POLICY IF EXISTS "report_definitions_tenant_isolation" ON "report_definitions";

-- 2. Drop Tables
DROP TABLE IF EXISTS "gov_report_templates" CASCADE;
DROP TABLE IF EXISTS "report_exports" CASCADE;
DROP TABLE IF EXISTS "scheduled_reports" CASCADE;
DROP TABLE IF EXISTS "report_definitions" CASCADE;

-- 3. Drop Enums
DROP TYPE IF EXISTS "GovReportType";
DROP TYPE IF EXISTS "ReportExportStatus";
DROP TYPE IF EXISTS "ScheduledReportStatus";
DROP TYPE IF EXISTS "ReportExportFormat";
DROP TYPE IF EXISTS "ReportScheduleFrequency";

-- 4. Clean up seeded permissions
DELETE FROM "permissions"
WHERE "code" IN (
  'report.view',
  'report.build',
  'report.export',
  'report.schedule',
  'report.sensitive',
  'gov.report.generate'
);
