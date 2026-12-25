-- Fix plan_upgrade_requests RLS policy so platform queries (where app.tenant_id is '')
-- do not fail with `invalid input syntax for type uuid: ""` and super admin platform
-- tasks with app.is_platform = 'true' can review pending plan upgrade requests.

DROP POLICY IF EXISTS "tenant_isolation_plan_requests" ON "plan_upgrade_requests";
CREATE POLICY "tenant_isolation_plan_requests" ON "plan_upgrade_requests"
  FOR ALL
  USING (
    (current_setting('app.is_platform', true) = 'true')
    OR ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  )
  WITH CHECK (
    (current_setting('app.is_platform', true) = 'true')
    OR ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  );
