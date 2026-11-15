import type { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TenantDbService } from '../../database/tenant-db.service.js';
import { AuditService } from '../audit.service.js';
import { type AuditLog, GENESIS_HASH } from '../audit.types.js';

describe('AuditService & Transactional Hash Chain Verification', () => {
  const tenantId = 'e82b7931-50e5-4d7a-a634-8c8a7719be42';

  let auditService: AuditService;
  let inMemoryAuditDb: AuditLog[];
  let mockTenantDb: TenantDbService;
  let fakeTx: Prisma.TransactionClient;

  beforeEach(() => {
    inMemoryAuditDb = [];

    fakeTx = {
      auditLog: {
        findFirst: vi.fn(async ({ where }: { where: { tenantId: string } }) => {
          const tenantRows = inMemoryAuditDb.filter((r) => r.tenantId === where.tenantId);
          if (tenantRows.length === 0) return null;
          return tenantRows[tenantRows.length - 1] ?? null;
        }),
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const row = {
            id: `audit-${inMemoryAuditDb.length + 1}`,
            ...data,
          } as AuditLog;
          inMemoryAuditDb.push(row);
          return row;
        }),
        findMany: vi.fn(async ({ where }: { where: { tenantId: string } }) => {
          return inMemoryAuditDb.filter((r) => r.tenantId === where.tenantId);
        }),
      },
    } as unknown as Prisma.TransactionClient;

    mockTenantDb = {
      runWithTenant: vi.fn(async (_tenant, handler) => handler(fakeTx)),
    } as unknown as TenantDbService;

    auditService = new AuditService(mockTenantDb);
  });

  it('records audit log in the same transaction as the business operation', async () => {
    let businessRowCreated = false;
    let auditRowCreated = false;

    // Simulated business transaction
    const simulatedTx = {
      student: {
        create: async () => {
          businessRowCreated = true;
          return { id: 'std-505' };
        },
      },
      auditLog: {
        findFirst: vi.fn(async () => null),
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          auditRowCreated = true;
          return { id: 'aud-001', ...data } as AuditLog;
        }),
      },
    } as unknown as Prisma.TransactionClient;

    // Execute business change and audit write in same tx
    await (
      simulatedTx as unknown as { student: { create: () => Promise<unknown> } }
    ).student.create();
    await auditService.record(simulatedTx, {
      tenantId,
      action: 'STUDENT_ENROLLED',
      entityType: 'Student',
      entityId: 'std-505',
    });

    expect(businessRowCreated).toBe(true);
    expect(auditRowCreated).toBe(true);
  });

  it('audit row rolls back when the business change throws an error and transaction aborts', async () => {
    const stagedChanges: string[] = [];

    // Transaction runner that simulates rollback on failure
    const executeInTransaction = async (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) => {
      const rollbackSnapshot = [...stagedChanges];
      const txMock = {
        auditLog: {
          findFirst: vi.fn(async () => null),
          create: vi.fn(async () => {
            stagedChanges.push('AUDIT_RECORD_INSERTED');
            return {} as AuditLog;
          }),
        },
      } as unknown as Prisma.TransactionClient;

      try {
        await fn(txMock);
      } catch (err) {
        // Rollback state
        stagedChanges.length = 0;
        stagedChanges.push(...rollbackSnapshot);
        throw err;
      }
    };

    // Business change fails after audit is staged
    await expect(
      executeInTransaction(async (tx) => {
        await auditService.record(tx, {
          tenantId,
          action: 'PAYMENT_RECEIVED',
          entityType: 'FeeInvoice',
          entityId: 'inv-101',
        });
        expect(stagedChanges).toContain('AUDIT_RECORD_INSERTED');

        // Simulate database constraint failure
        throw new Error('Deadlock or constraint violation: transaction rollback');
      }),
    ).rejects.toThrowError(/transaction rollback/);

    // Verify all staged changes, including the audit row, were rolled back
    expect(stagedChanges).toHaveLength(0);
  });

  it('verifies a valid hash chain with consecutive sequences and correct hashes', async () => {
    // Record sequence #1
    const row1 = await auditService.record(fakeTx, {
      tenantId,
      action: 'TENANT_INITIALIZED',
      entityType: 'Tenant',
      entityId: tenantId,
    });

    // Record sequence #2
    const row2 = await auditService.record(fakeTx, {
      tenantId,
      action: 'ROLE_CREATED',
      entityType: 'Role',
      entityId: 'role-01',
    });

    expect(row1.sequenceNumber).toBe(1n);
    expect(row1.prevHash).toBe(GENESIS_HASH);

    expect(row2.sequenceNumber).toBe(2n);
    expect(row2.prevHash).toBe(row1.hash);

    const verification = await auditService.verifyTenantHashChain(tenantId);
    expect(verification.isValid).toBe(true);
    expect(verification.totalRecords).toBe(2);
    expect(verification.verifiedUpToSequence).toBe(2n);
    expect(verification.latestHash).toBe(row2.hash);
  });

  it('tampering with a stored audit row payload breaks the hash chain', async () => {
    // Populate two records
    await auditService.record(fakeTx, {
      tenantId,
      action: 'GRADE_SUBMITTED',
      entityType: 'Exam',
      entityId: 'exam-01',
      newValues: { marks: 75 },
    });

    await auditService.record(fakeTx, {
      tenantId,
      action: 'GRADE_SUBMITTED',
      entityType: 'Exam',
      entityId: 'exam-02',
      newValues: { marks: 85 },
    });

    // Malicious attacker or rogue DB admin alters row 1 in the database
    inMemoryAuditDb[0]!.action = 'GRADE_TAMPERED';

    const verification = await auditService.verifyTenantHashChain(tenantId);
    expect(verification.isValid).toBe(false);
    expect(verification.error).toBeDefined();
    expect(verification.error?.sequenceNumber).toBe(1n);
    expect(verification.error?.reason).toMatch(/Cryptographic tamper detection/);
  });

  it('tampering with a hash chain pointer (prev_hash) breaks the chain', async () => {
    await auditService.record(fakeTx, {
      tenantId,
      action: 'FEE_WAIVED',
      entityType: 'Fee',
      entityId: 'fee-01',
    });

    await auditService.record(fakeTx, {
      tenantId,
      action: 'FEE_WAIVED',
      entityType: 'Fee',
      entityId: 'fee-02',
    });

    // Attacker modifies row 2's prevHash
    inMemoryAuditDb[1]!.prevHash =
      'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff';

    const verification = await auditService.verifyTenantHashChain(tenantId);
    expect(verification.isValid).toBe(false);
    expect(verification.error?.sequenceNumber).toBe(2n);
    expect(verification.error?.reason).toMatch(/Broken hash chain pointer/);
  });

  it('deleting an audit record produces a sequence gap and breaks the chain', async () => {
    await auditService.record(fakeTx, {
      tenantId,
      action: 'EVENT_A',
      entityType: 'Event',
      entityId: 'ev-1',
    });

    await auditService.record(fakeTx, {
      tenantId,
      action: 'EVENT_B',
      entityType: 'Event',
      entityId: 'ev-2',
    });

    await auditService.record(fakeTx, {
      tenantId,
      action: 'EVENT_C',
      entityType: 'Event',
      entityId: 'ev-3',
    });

    // Attacker deletes record 2 (leaving 1 and 3)
    inMemoryAuditDb.splice(1, 1);

    const verification = await auditService.verifyTenantHashChain(tenantId);
    expect(verification.isValid).toBe(false);
    expect(verification.error?.reason).toMatch(/Sequence gap or ordering anomaly/);
  });
});
