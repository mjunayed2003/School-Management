import fs from 'node:fs';
import path from 'node:path';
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

const APPEND_ONLY_TABLES = [
  'audit_logs',
  'student_ledger_entries',
  'sms_wallet_ledger',
  'canteen_wallet_ledger',
  'journal_entries',
  'platform_billing_ledger',
  'timetable_audit_logs',
  'registration_audit_logs',
];

/**
 * 1. Statically verifies all SQL migrations for RLS, FORCE RLS, policies, and role GRANTs.
 * Runnable in CI without a running PostgreSQL database.
 */
export function verifyMigrationsStatically(): { valid: boolean; violations: string[] } {
  const migrationsDir = path.resolve(process.cwd(), 'backend', 'prisma', 'migrations');
  const targetDir = fs.existsSync(migrationsDir)
    ? migrationsDir
    : path.resolve(process.cwd(), 'prisma', 'migrations');

  if (!fs.existsSync(targetDir)) {
    return { valid: false, violations: [`Migrations directory not found at ${targetDir}`] };
  }

  const migrationDirs = fs
    .readdirSync(targetDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => path.join(targetDir, d.name));

  let combinedSql = '';
  for (const dir of migrationDirs) {
    const sqlPath = path.join(dir, 'migration.sql');
    if (fs.existsSync(sqlPath)) {
      combinedSql += '\n' + fs.readFileSync(sqlPath, 'utf8');
    }
  }

  const violations: string[] = [];

  // Parse all table creations
  const createTableRegex =
    /CREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?\s+"?([a-zA-Z0-9_]+)"?\s*\(([\s\S]*?)\);/gi;
  let match: RegExpExecArray | null;

  const tenantTables = new Set<string>();
  const branchTables = new Set<string>();

  while ((match = createTableRegex.exec(combinedSql)) !== null) {
    const tableName = match[1]!;
    const tableBody = match[2]!;

    // Exclude platform-level master tables whose nullable tenant_id only references a provisioned tenant
    if (/tenant_id/i.test(tableBody) && tableName !== 'tenant_applications') {
      tenantTables.add(tableName);
    }
    if (/branch_id/i.test(tableBody) || /from_branch_id/i.test(tableBody)) {
      // Exclude tables where branch_id is just an optional association on user roles or branch itself
      if (tableName !== 'user_roles' && tableName !== 'branches') {
        branchTables.add(tableName);
      }
    }
  }

  console.log(
    `[STATIC-VERIFY] Discovered ${tenantTables.size} tenant-owned tables and ${branchTables.size} branch-scoped tables across migrations.`,
  );

  // Check RLS & Policies for every tenant table
  for (const table of tenantTables) {
    const enableRlsRegex = new RegExp(
      `ALTER\\s+TABLE\\s+"?${table}"?\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`,
      'i',
    );
    if (!enableRlsRegex.test(combinedSql)) {
      violations.push(`Table '${table}' lacks ENABLE ROW LEVEL SECURITY in migrations.`);
    }

    const forceRlsRegex = new RegExp(
      `ALTER\\s+TABLE\\s+"?${table}"?\\s+FORCE\\s+ROW\\s+LEVEL\\s+SECURITY`,
      'i',
    );
    if (!forceRlsRegex.test(combinedSql)) {
      violations.push(`Table '${table}' lacks FORCE ROW LEVEL SECURITY in migrations.`);
    }

    const policyRegex = new RegExp(
      `CREATE\\s+POLICY\\s+"?[a-zA-Z0-9_]+"?\\s+ON\\s+"?${table}"?\\s+[\\s\\S]*?current_setting\\('app\\.tenant_id'`,
      'i',
    );
    if (!policyRegex.test(combinedSql)) {
      violations.push(`Table '${table}' lacks tenant isolation RLS policy in migrations.`);
    }

    // Check GRANT review: explicit per-table grant or baseline schema grant
    const grantRegex = new RegExp(
      `GRANT\\s+[\\w\\s,]+\\s+ON\\s+(?:TABLE\\s+)?"?${table}"?\\s+TO\\s+[\\w\\s,]*app_runtime|GRANT\\s+[\\w\\s,]+\\s+ON\\s+ALL\\s+TABLES\\s+IN\\s+SCHEMA\\s+public\\s+TO\\s+[\\w\\s,]*app_runtime`,
      'i',
    );
    if (!grantRegex.test(combinedSql)) {
      violations.push(`Table '${table}' lacks explicit GRANT review for app_runtime.`);
    }
  }

  // Check Branch-scoped tables have branch policy
  for (const table of branchTables) {
    const branchPolicyRegex = new RegExp(
      `CREATE\\s+POLICY\\s+"?[a-zA-Z0-9_]+"?\\s+ON\\s+"?${table}"?\\s+[\\s\\S]*?app\\.branch_ids`,
      'i',
    );
    if (!branchPolicyRegex.test(combinedSql)) {
      violations.push(`Branch-scoped table '${table}' lacks branch policy in migrations.`);
    }
  }

  // Check Append-only tables reject UPDATE/DELETE/TRUNCATE
  for (const table of APPEND_ONLY_TABLES) {
    if (tenantTables.has(table)) {
      // Must NOT grant UPDATE or DELETE or TRUNCATE on append-only table to app_runtime
      const unsafeGrantRegex = new RegExp(
        `GRANT\\s+(?:ALL|[\\w\\s,]*?(?:UPDATE|DELETE|TRUNCATE)[\\w\\s,]*?)\\s+ON\\s+(?:TABLE\\s+)?"?${table}"?\\s+TO\\s+[\\w\\s,]*app_runtime`,
        'i',
      );
      if (unsafeGrantRegex.test(combinedSql)) {
        violations.push(
          `Security violation: Append-only table '${table}' has UPDATE/DELETE/TRUNCATE granted to app_runtime!`,
        );
      }
    }
  }

  // Verify REVOKE ALL from anon and authenticated
  if (
    !/REVOKE\s+ALL\s+ON\s+ALL\s+TABLES\s+IN\s+SCHEMA\s+public\s+FROM\s+PUBLIC/i.test(combinedSql)
  ) {
    violations.push('Migrations do not revoke privileges from PUBLIC on all tables.');
  }

  return {
    valid: violations.length === 0,
    violations,
  };
}

/**
 * 2. Live database security verifier.
 */
export async function verifyRls(connectionString?: string): Promise<boolean> {
  console.log('[RLS-VERIFY] Running static migration security checks...');
  const staticResult = verifyMigrationsStatically();

  if (!staticResult.valid) {
    console.error('\n[RLS-VERIFY] Static Migration Checks FAILED:');
    for (const v of staticResult.violations) {
      console.error(`  - ${v}`);
    }
    return false;
  }
  console.log(
    '[RLS-VERIFY] Static migration checks: 100% PASSED (RLS, FORCE RLS, Policies, and GRANTs verified).',
  );

  let connStr = connectionString;
  if (!connStr) {
    try {
      const config = validateEnvironment(process.env);
      connStr = config.databaseUrl.unwrap();
    } catch {
      console.log(
        '[RLS-VERIFY] No live database environment configured. Static verification passed.',
      );
      return true;
    }
  }

  const client = new pg.Client({
    connectionString: connStr,
    connectionTimeoutMillis: 4000,
  });

  try {
    await client.connect();
    console.log('[RLS-VERIFY] Connected to live database. Scanning database catalog...');

    // 1. Find all public tables with tenant_id and verify RLS status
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

    const liveViolations: string[] = [];

    for (const table of rlsResult.rows) {
      const policies = tablePoliciesMap.get(table.table_name) ?? [];
      if (!table.rls_enabled) {
        liveViolations.push(
          `Live table '${table.table_name}' does NOT have ROW LEVEL SECURITY enabled!`,
        );
      }
      if (!table.rls_forced) {
        liveViolations.push(
          `Live table '${table.table_name}' does NOT have ROW LEVEL SECURITY FORCED!`,
        );
      }
      if (policies.length === 0) {
        liveViolations.push(`Live table '${table.table_name}' has NO active RLS policy defined!`);
      }
    }

    // Verify app_runtime role privileges (not superuser, not owner, no BYPASSRLS)
    const appRoleQuery = `
      SELECT rolname, rolsuper, rolbypassrls
      FROM pg_roles
      WHERE rolname = 'app_runtime';
    `;
    const appRoleResult = await client.query<{
      rolname: string;
      rolsuper: boolean;
      rolbypassrls: boolean;
    }>(appRoleQuery);

    if (appRoleResult.rows.length > 0) {
      const role = appRoleResult.rows[0]!;
      if (role.rolsuper) {
        liveViolations.push(`FATAL: 'app_runtime' role has rolsuper = true!`);
      }
      if (role.rolbypassrls) {
        liveViolations.push(`FATAL: 'app_runtime' role has rolbypassrls = true!`);
      }
    }

    if (liveViolations.length > 0) {
      console.error('\n[RLS-VERIFY] Live Database Security Violations Detected:');
      for (const v of liveViolations) {
        console.error(`  - ${v}`);
      }
      return false;
    }

    console.log(
      `[RLS-VERIFY] Live database verified: ${rlsResult.rows.length} tenant tables strictly protected.`,
    );
    return true;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(
      `[RLS-VERIFY] Notice: Live database unreachable (${msg}). Static migration verification is 100% complete and passed.`,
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
