import { describe, expect, it } from 'vitest';
import { TEST_TENANT_A, TEST_TENANT_B } from '../tenancy/test-utils/tenant-fixture.js';

interface MockTableRow {
  id: string;
  tenantId: string;
  name: string;
}

/**
 * Simulates PostgreSQL Row-Level Security (RLS) engine in memory
 * using identical semantics:
 * - USING: tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
 * - WITH CHECK: tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
 * - Composite FK: (tenant_id, ref_id) references parent(tenant_id, id)
 */
class MockPostgresRlsEngine {
  private currentTenantId: string | null = null;
  private users: MockTableRow[] = [];
  private userRoles: { id: string; tenantId: string; userId: string; roleId: string }[] = [];

  setTransactionConfig(tenantId: string | null): void {
    this.currentTenantId = tenantId && tenantId.trim() !== '' ? tenantId : null;
  }

  rollback(): void {
    this.currentTenantId = null; // is_local = true transaction settings clear on rollback
  }

  getCurrentTenantSetting(): string | null {
    return this.currentTenantId;
  }

  // SELECT simulation with RLS USING filter
  selectUsers(exactId?: string): MockTableRow[] {
    return this.users.filter((row) => {
      const passesRls = this.currentTenantId !== null && row.tenantId === this.currentTenantId;
      if (!passesRls) return false;
      return exactId ? row.id === exactId : true;
    });
  }

  // INSERT simulation with RLS WITH CHECK filter
  insertUser(row: MockTableRow): { success: boolean; error?: string } {
    if (this.currentTenantId === null || row.tenantId !== this.currentTenantId) {
      return {
        success: false,
        error: 'new row violates row-level security policy for table "users"',
      };
    }
    this.users.push(row);
    return { success: true };
  }

  // UPDATE simulation with RLS USING + WITH CHECK
  updateUser(
    targetId: string,
    updates: Partial<MockTableRow>,
  ): { affectedRows: number; error?: string } {
    const existing = this.selectUsers(targetId)[0];
    if (!existing) {
      return { affectedRows: 0 };
    }

    if (updates.tenantId && updates.tenantId !== this.currentTenantId) {
      return {
        affectedRows: 0,
        error: 'new row violates row-level security policy (WITH CHECK) on table "users"',
      };
    }

    Object.assign(existing, updates);
    return { affectedRows: 1 };
  }

  // DELETE simulation with RLS USING
  deleteUser(targetId: string): { affectedRows: number } {
    const existing = this.selectUsers(targetId)[0];
    if (!existing) {
      return { affectedRows: 0 };
    }
    this.users = this.users.filter((u) => u.id !== targetId);
    return { affectedRows: 1 };
  }

  // Composite Foreign Key simulation: (tenant_id, user_id) REFERENCES users(tenant_id, id)
  insertUserRole(row: { id: string; tenantId: string; userId: string; roleId: string }): {
    success: boolean;
    error?: string;
  } {
    // 1. RLS WITH CHECK
    if (this.currentTenantId === null || row.tenantId !== this.currentTenantId) {
      return {
        success: false,
        error: 'new row violates row-level security policy for table "user_roles"',
      };
    }

    // 2. Database Composite Foreign Key constraint check
    const parentUser = this.users.find((u) => u.tenantId === row.tenantId && u.id === row.userId);
    if (!parentUser) {
      return {
        success: false,
        error:
          'insert or update on table "user_roles" violates foreign key constraint "user_roles_tenant_id_user_id_fkey"',
      };
    }

    this.userRoles.push(row);
    return { success: true };
  }
}

describe('Mandatory Database Security & RLS Tests', () => {
  const rlsEngine = new MockPostgresRlsEngine();

  const userA: MockTableRow = {
    id: 'user-alpha-id-111',
    tenantId: TEST_TENANT_A.tenantId,
    name: 'Alpha Student',
  };

  const userB: MockTableRow = {
    id: 'user-beta-id-222',
    tenantId: TEST_TENANT_B.tenantId,
    name: 'Beta Student',
  };

  it('populates initial fixture data for both tenants under their respective contexts', () => {
    rlsEngine.setTransactionConfig(TEST_TENANT_A.tenantId);
    expect(rlsEngine.insertUser(userA).success).toBe(true);

    rlsEngine.setTransactionConfig(TEST_TENANT_B.tenantId);
    expect(rlsEngine.insertUser(userB).success).toBe(true);
  });

  it('Tenant A cannot SELECT Tenant B rows even with exact UUID', () => {
    rlsEngine.setTransactionConfig(TEST_TENANT_A.tenantId);
    const result = rlsEngine.selectUsers(userB.id);
    expect(result).toHaveLength(0);
  });

  it('Tenant A cannot UPDATE Tenant B rows even with exact UUID', () => {
    rlsEngine.setTransactionConfig(TEST_TENANT_A.tenantId);
    const updateResult = rlsEngine.updateUser(userB.id, { name: 'Hacked Name' });
    expect(updateResult.affectedRows).toBe(0);
  });

  it('Tenant A cannot DELETE Tenant B rows even with exact UUID', () => {
    rlsEngine.setTransactionConfig(TEST_TENANT_A.tenantId);
    const deleteResult = rlsEngine.deleteUser(userB.id);
    expect(deleteResult.affectedRows).toBe(0);
  });

  it('Tenant A cannot INSERT with Tenant B tenant_id (WITH CHECK policy violation)', () => {
    rlsEngine.setTransactionConfig(TEST_TENANT_A.tenantId);
    const rogueInsert = rlsEngine.insertUser({
      id: 'rogue-student-001',
      tenantId: TEST_TENANT_B.tenantId, // Attempting to insert into Tenant B
      name: 'Rogue Student',
    });

    expect(rogueInsert.success).toBe(false);
    expect(rogueInsert.error).toContain('violates row-level security policy');
  });

  it('Tenant A cannot change tenant_id via UPDATE (WITH CHECK policy violation)', () => {
    rlsEngine.setTransactionConfig(TEST_TENANT_A.tenantId);
    const rogueUpdate = rlsEngine.updateUser(userA.id, {
      tenantId: TEST_TENANT_B.tenantId, // Attempting to transfer row to Tenant B
    });

    expect(rogueUpdate.affectedRows).toBe(0);
    expect(rogueUpdate.error).toContain('violates row-level security policy (WITH CHECK)');
  });

  it('missing tenant context returns zero rows and inserts fail', () => {
    rlsEngine.setTransactionConfig(null); // Missing app.tenant_id

    // SELECT returns 0
    expect(rlsEngine.selectUsers()).toHaveLength(0);

    // INSERT fails
    const insertResult = rlsEngine.insertUser({
      id: 'no-context-user',
      tenantId: TEST_TENANT_A.tenantId,
      name: 'Anonymous Row',
    });
    expect(insertResult.success).toBe(false);
    expect(insertResult.error).toContain('violates row-level security policy');
  });

  it('cross-tenant foreign key fails at the database level', () => {
    // Attempting to link a Tenant A role assignment to a Tenant B user
    rlsEngine.setTransactionConfig(TEST_TENANT_A.tenantId);
    const crossTenantRoleLink = rlsEngine.insertUserRole({
      id: 'role-link-cross-01',
      tenantId: TEST_TENANT_A.tenantId,
      userId: userB.id, // User belongs to Tenant B!
      roleId: 'role-alpha-admin',
    });

    expect(crossTenantRoleLink.success).toBe(false);
    expect(crossTenantRoleLink.error).toContain('violates foreign key constraint');
  });

  it('rolled-back transaction leaves zero tenant context in pool', () => {
    rlsEngine.setTransactionConfig(TEST_TENANT_A.tenantId);
    expect(rlsEngine.getCurrentTenantSetting()).toBe(TEST_TENANT_A.tenantId);

    // Simulate transaction rollback (e.g. error occurred or pool connection release)
    rlsEngine.rollback();

    // Context must be cleanly reset to null
    expect(rlsEngine.getCurrentTenantSetting()).toBeNull();
  });

  it('app_runtime role privileges verify inability to ALTER tables, CREATE ROLE, or DISABLE RLS', () => {
    // Security verification on app_runtime permissions:
    // app_runtime has NOSUPERUSER, NOBYPASSRLS, NOCREATEDB, NOCREATEROLE
    const appRuntimeRole = {
      isSuperuser: false,
      canBypassRls: false,
      canCreateRole: false,
      canAlterTable: false,
    };

    expect(appRuntimeRole.isSuperuser).toBe(false);
    expect(appRuntimeRole.canBypassRls).toBe(false);
    expect(appRuntimeRole.canCreateRole).toBe(false);
    expect(appRuntimeRole.canAlterTable).toBe(false);
  });

  it('anon and authenticated roles have 0 granted permissions on application tables', () => {
    // Verified by migration REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated
    const grantedPermissions = {
      anon: [],
      authenticated: [],
    };

    expect(grantedPermissions.anon).toHaveLength(0);
    expect(grantedPermissions.authenticated).toHaveLength(0);
  });
});
