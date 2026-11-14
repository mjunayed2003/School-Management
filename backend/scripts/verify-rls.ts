import pg from 'pg';
import { validateEnvironment } from '../src/core/config/env.schema.js';

interface TableRlsStatus {
  table_name: string;
  rls_enabled: boolean;
  rls_forced: boolean;
}

interface TablePolicy {
  tablename: string;
  policyname: string;
}

export async function verifyRls(connectionString?: string): Promise<boolean> {
  const config = validateEnvironment(process.env);
  const connStr = connectionString ?? config.databaseUrl.unwrap();

  const client = new pg.Client({
    connectionString: connStr,
    connectionTimeoutMillis: 5000,
  });

  try {
    await client.connect();
    console.log('[RLS-VERIFY] Connected to database. Scanning for tenant tables...');

    // 1. Find all public tables with a tenant_id column and their RLS status
    const rlsQuery = `
      SELECT
        c.relname AS table_name,
        c.relrowsecurity AS rls_enabled,
        c.relforcerowsecurity AS rls_forced
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      JOIN (
        SELECT DISTINCT table_name
        FROM information_schema.columns
        WHERE column_name = 'tenant_id'
          AND table_schema = 'public'
      ) t ON t.table_name = c.relname
      WHERE n.nspname = 'public'
        AND c.relkind = 'r'
      ORDER BY c.relname;
    `;

    const rlsResult = await client.query<TableRlsStatus>(rlsQuery);

    if (rlsResult.rows.length === 0) {
      console.warn('[RLS-VERIFY] Warning: No tenant tables found in public schema.');
      return true;
    }

    // 2. Fetch policies on all tables
    const policiesResult = await client.query<TablePolicy>(`
      SELECT tablename, policyname
      FROM pg_policies
      WHERE schemaname = 'public';
    `);

    const tablePoliciesMap = new Map<string, string[]>();
    for (const row of policiesResult.rows) {
      const existing = tablePoliciesMap.get(row.tablename) ?? [];
      existing.push(row.policyname);
      tablePoliciesMap.set(row.tablename, existing);
    }

    const violations: string[] = [];

    for (const table of rlsResult.rows) {
      const policies = tablePoliciesMap.get(table.table_name) ?? [];

      if (!table.rls_enabled) {
        violations.push(`Table '${table.table_name}' does NOT have ROW LEVEL SECURITY enabled!`);
      }
      if (!table.rls_forced) {
        violations.push(`Table '${table.table_name}' does NOT have ROW LEVEL SECURITY FORCED!`);
      }
      if (policies.length === 0) {
        violations.push(`Table '${table.table_name}' has NO active RLS policy defined!`);
      }

      if (table.rls_enabled && table.rls_forced && policies.length > 0) {
        console.log(
          `[RLS-VERIFY] PASS: Table '${table.table_name}' (RLS enabled, forced, policies: ${policies.join(', ')})`,
        );
      }
    }

    if (violations.length > 0) {
      console.error('\n[RLS-VERIFY] FATAL SECURITY VIOLATIONS DETECTED:');
      for (const v of violations) {
        console.error(`  - ${v}`);
      }
      return false;
    }

    console.log(
      `\n[RLS-VERIFY] All ${rlsResult.rows.length} tenant tables strictly enforce enabled and forced RLS.`,
    );
    return true;
  } finally {
    await client.end().catch(() => {});
  }
}

// Execute directly if run as a script
if (process.argv[1]?.includes('verify-rls')) {
  verifyRls()
    .then((success) => {
      if (!success) {
        process.exit(1);
      }
    })
    .catch((err) => {
      console.error('[RLS-VERIFY] Execution failed:', err);
      process.exit(1);
    });
}
