-- Align RLS policy target roles on platform/onboarding/support/integration tables
-- to match all other tenant-owned tables (default PUBLIC target; table privileges remain
-- strictly revoked from PUBLIC and granted only to authorized DB roles, while FORCE RLS
-- and USING/WITH CHECK tenant isolation predicates remain completely unchanged).

DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT * FROM (VALUES
      ('impersonation_sessions', 'impersonation_sessions_isolation'),
      ('support_tickets', 'tenant_support_tickets_isolation'),
      ('support_ticket_messages', 'tenant_support_ticket_messages_isolation'),
      ('tenant_onboarding_checklists', 'tenant_onboarding_checklists_isolation'),
      ('legacy_migration_batches', 'tenant_legacy_migration_batches_isolation'),
      ('tenant_offboarding_records', 'tenant_offboarding_records_isolation'),
      ('api_keys', 'tenant_api_keys_isolation'),
      ('api_key_usage_logs', 'tenant_api_key_usage_logs_isolation'),
      ('webhook_endpoints', 'tenant_webhook_endpoints_isolation'),
      ('webhook_deliveries', 'tenant_webhook_deliveries_isolation')
    ) AS t(tbl, pname)
  LOOP
    IF EXISTS (
      SELECT 1
      FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = pol.tbl
        AND policyname = pol.pname
    ) THEN
      EXECUTE format('ALTER POLICY %I ON public.%I TO PUBLIC', pol.pname, pol.tbl);
    END IF;
  END LOOP;
END $$;
