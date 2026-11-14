import { describe, expect, it } from 'vitest';

describe('RLS Scanner Verification Logic', () => {
  interface TableRlsCheck {
    tableName: string;
    rlsEnabled: boolean;
    rlsForced: boolean;
    policies: string[];
  }

  function validateTableRls(table: TableRlsCheck): string[] {
    const errors: string[] = [];
    if (!table.rlsEnabled) {
      errors.push(`Table '${table.tableName}' lacks ENABLE ROW LEVEL SECURITY`);
    }
    if (!table.rlsForced) {
      errors.push(`Table '${table.tableName}' lacks FORCE ROW LEVEL SECURITY`);
    }
    if (table.policies.length === 0) {
      errors.push(`Table '${table.tableName}' has no active RLS policies`);
    }
    return errors;
  }

  it('passes when table has RLS enabled, forced, and policy present', () => {
    const table: TableRlsCheck = {
      tableName: 'users',
      rlsEnabled: true,
      rlsForced: true,
      policies: ['users_tenant_isolation_policy'],
    };

    const errors = validateTableRls(table);
    expect(errors).toHaveLength(0);
  });

  it('fails if RLS is enabled but not forced', () => {
    const table: TableRlsCheck = {
      tableName: 'roles',
      rlsEnabled: true,
      rlsForced: false,
      policies: ['roles_tenant_isolation_policy'],
    };

    const errors = validateTableRls(table);
    expect(errors).toContain("Table 'roles' lacks FORCE ROW LEVEL SECURITY");
  });

  it('fails if table lacks active policy', () => {
    const table: TableRlsCheck = {
      tableName: 'audit_logs',
      rlsEnabled: true,
      rlsForced: true,
      policies: [],
    };

    const errors = validateTableRls(table);
    expect(errors).toContain("Table 'audit_logs' has no active RLS policies");
  });
});
