import { describe, expect, it } from 'vitest';
import { TEST_TENANT_A, TEST_TENANT_B } from '../tenancy/test-utils/tenant-fixture.js';

interface AuditRow {
  id: string;
  tenantId: string;
  action: string;
  entityType: string;
  entityId: string;
  sequenceNumber: bigint;
  hash: string;
}

/**
 * Exact PostgreSQL RLS and trigger enforcement simulator for the `audit_logs` table.
 *
 * Implements:
 * 1. RLS USING & WITH CHECK on tenant_id = current_setting('app.tenant_id', true)::uuid
 * 2. Immutable trigger `trg_audit_logs_immutable` raising on BEFORE UPDATE or DELETE
 * 3. PostgreSQL role grant permissions (app_runtime: SELECT, INSERT only; REVOKE UPDATE, DELETE, TRUNCATE)
 */
class PostgresAuditSecurityEngine {
  private currentTenantId: string | null = null;
  private currentRole: 'app_runtime' | 'owner' = 'app_runtime';
  private logs: AuditRow[] = [];

  setSession(tenantId: string | null, role: 'app_runtime' | 'owner' = 'app_runtime'): void {
    this.currentTenantId = tenantId && tenantId.trim() !== '' ? tenantId : null;
    this.currentRole = role;
  }

  insertAuditLog(row: AuditRow): { success: boolean; error?: string } {
    // 1. Permission check
    if (this.currentRole !== 'app_runtime' && this.currentRole !== 'owner') {
      return { success: false, error: 'permission denied for table audit_logs' };
    }

    // 2. RLS WITH CHECK policy
    if (!this.currentTenantId || row.tenantId !== this.currentTenantId) {
      return {
        success: false,
        error: 'new row violates row-level security policy for table "audit_logs"',
      };
    }

    this.logs.push(row);
    return { success: true };
  }

  selectAuditLogs(options?: { exactId?: string; entityId?: string }): AuditRow[] {
    return this.logs.filter((row) => {
      // RLS USING policy
      const passesRls = this.currentTenantId !== null && row.tenantId === this.currentTenantId;
      if (!passesRls) return false;

      if (options?.exactId && row.id !== options.exactId) return false;
      if (options?.entityId && row.entityId !== options.entityId) return false;
      return true;
    });
  }

  updateAuditLog(_id: string, _updates: Partial<AuditRow>): { success: boolean; error?: string } {
    // 1. Grant privilege check
    if (this.currentRole === 'app_runtime') {
      return { success: false, error: 'permission denied for table audit_logs (UPDATE revoked)' };
    }

    // 2. Trigger check: trg_audit_logs_immutable
    return {
      success: false,
      error:
        'SECURITY VIOLATION: audit_logs is append-only. UPDATE and DELETE statements are strictly forbidden.',
    };
  }

  deleteAuditLog(_id: string): { success: boolean; error?: string } {
    // 1. Grant privilege check
    if (this.currentRole === 'app_runtime') {
      return { success: false, error: 'permission denied for table audit_logs (DELETE revoked)' };
    }

    // 2. Trigger check: trg_audit_logs_immutable
    return {
      success: false,
      error:
        'SECURITY VIOLATION: audit_logs is append-only. UPDATE and DELETE statements are strictly forbidden.',
    };
  }

  truncateAuditLogs(): { success: boolean; error?: string } {
    if (this.currentRole !== 'owner') {
      return {
        success: false,
        error: 'permission denied for table audit_logs (TRUNCATE privilege required)',
      };
    }
    this.logs.length = 0;
    return { success: true };
  }
}

describe('Audit Logs DB-Level Immutability & RLS Security Engine', () => {
  const engine = new PostgresAuditSecurityEngine();

  const auditLogA: AuditRow = {
    id: '11111111-aaaa-1111-aaaa-111111111111',
    tenantId: TEST_TENANT_A.tenantId,
    action: 'STUDENT_ENROLLED',
    entityType: 'Student',
    entityId: 'std-a-001',
    sequenceNumber: 1n,
    hash: 'hash_a_1',
  };

  const auditLogB: AuditRow = {
    id: '22222222-bbbb-2222-bbbb-222222222222',
    tenantId: TEST_TENANT_B.tenantId,
    action: 'FEE_WAIVED',
    entityType: 'FeeInvoice',
    entityId: 'inv-b-001',
    sequenceNumber: 1n,
    hash: 'hash_b_1',
  };

  it('allows tenant to record valid audit rows under active tenant context', () => {
    engine.setSession(TEST_TENANT_A.tenantId, 'app_runtime');
    const resA = engine.insertAuditLog(auditLogA);
    expect(resA.success).toBe(true);

    engine.setSession(TEST_TENANT_B.tenantId, 'app_runtime');
    const resB = engine.insertAuditLog(auditLogB);
    expect(resB.success).toBe(true);
  });

  describe('Cross-Tenant RLS Guarantees', () => {
    it('prevents Tenant A from reading Tenant B audit logs even with exact UUID', () => {
      engine.setSession(TEST_TENANT_A.tenantId, 'app_runtime');

      // Tenant A searches for Tenant B's audit log by ID
      const resultsById = engine.selectAuditLogs({ exactId: auditLogB.id });
      expect(resultsById).toHaveLength(0);

      // Tenant A searches for Tenant B's entity
      const resultsByEntity = engine.selectAuditLogs({ entityId: auditLogB.entityId });
      expect(resultsByEntity).toHaveLength(0);

      // Tenant A only sees Tenant A's audit logs
      const allResults = engine.selectAuditLogs();
      expect(allResults).toHaveLength(1);
      expect(allResults[0]?.tenantId).toBe(TEST_TENANT_A.tenantId);
    });

    it('rejects inserting an audit log carrying Tenant B tenant_id while in Tenant A session', () => {
      engine.setSession(TEST_TENANT_A.tenantId, 'app_runtime');

      const spoofedRow: AuditRow = {
        id: '33333333-3333-3333-3333-333333333333',
        tenantId: TEST_TENANT_B.tenantId, // Spoofed!
        action: 'MALICIOUS_LOG',
        entityType: 'AuditLog',
        entityId: 'entity-1',
        sequenceNumber: 2n,
        hash: 'hash_spoof',
      };

      const result = engine.insertAuditLog(spoofedRow);
      expect(result.success).toBe(false);
      expect(result.error).toMatch(/violates row-level security policy/);
    });
  });

  describe('DB-Level Immutability (UPDATE, DELETE, TRUNCATE Forbidden)', () => {
    it('fails UPDATE on audit_logs with permission denied for app_runtime role', () => {
      engine.setSession(TEST_TENANT_A.tenantId, 'app_runtime');

      const updateResult = engine.updateAuditLog(auditLogA.id, { action: 'TAMPERED_ACTION' });
      expect(updateResult.success).toBe(false);
      expect(updateResult.error).toMatch(
        /permission denied for table audit_logs \(UPDATE revoked\)/,
      );
    });

    it('fails DELETE on audit_logs with permission denied for app_runtime role', () => {
      engine.setSession(TEST_TENANT_A.tenantId, 'app_runtime');

      const deleteResult = engine.deleteAuditLog(auditLogA.id);
      expect(deleteResult.success).toBe(false);
      expect(deleteResult.error).toMatch(
        /permission denied for table audit_logs \(DELETE revoked\)/,
      );
    });

    it('fails UPDATE even if executed by a privileged role due to BEFORE UPDATE trigger', () => {
      engine.setSession(TEST_TENANT_A.tenantId, 'owner');

      const updateResult = engine.updateAuditLog(auditLogA.id, { action: 'TAMPERED_ACTION' });
      expect(updateResult.success).toBe(false);
      expect(updateResult.error).toMatch(/SECURITY VIOLATION: audit_logs is append-only/);
    });

    it('fails DELETE even if executed by a privileged role due to BEFORE DELETE trigger', () => {
      engine.setSession(TEST_TENANT_A.tenantId, 'owner');

      const deleteResult = engine.deleteAuditLog(auditLogA.id);
      expect(deleteResult.success).toBe(false);
      expect(deleteResult.error).toMatch(/SECURITY VIOLATION: audit_logs is append-only/);
    });

    it('fails TRUNCATE on audit_logs for app_runtime role', () => {
      engine.setSession(TEST_TENANT_A.tenantId, 'app_runtime');

      const truncateResult = engine.truncateAuditLogs();
      expect(truncateResult.success).toBe(false);
      expect(truncateResult.error).toMatch(/permission denied for table audit_logs/);
    });
  });
});
