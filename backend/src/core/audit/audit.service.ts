import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TenantDbService } from '../database/tenant-db.service.js';
import { appLogger } from '../logging/pino.logger.js';
import { redactSensitiveAuditData } from './audit-redactor.js';
import {
  type AuditEntryInput,
  type AuditLog,
  GENESIS_HASH,
  type HashChainVerificationResult,
} from './audit.types.js';
import { computeAuditLogHash } from './hash-chain.service.js';

@Injectable()
export class AuditService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Convenience wrapper that records an audit entry within a tenant transaction.
   */
  async log(entry: {
    tenantId: string;
    userId?: string | null;
    actorRole?: string | null;
    action: string;
    entityType: string;
    entityId?: string;
    oldValues?: Record<string, unknown> | null;
    newValues?: Record<string, unknown> | null;
    details?: Record<string, unknown>;
    metadata?: Record<string, unknown>;
    ipAddress?: string | null;
    userAgent?: string | null;
  }): Promise<AuditLog> {
    return this.tenantDb.run(entry.tenantId, async (tx) => {
      return this.record(tx, {
        tenantId: entry.tenantId,
        userId: entry.userId,
        actorRole: entry.actorRole,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? 'N/A',
        oldValues: entry.oldValues,
        newValues: entry.newValues ?? entry.details,
        ipAddress: entry.ipAddress,
        userAgent: entry.userAgent,
        metadata: entry.metadata,
      });
    });
  }

  /**
   * Records an immutable audit log entry in the SAME database transaction as the business operation.
   *
   * 1. Sensitive PII, secrets, and health information are automatically redacted before storage.
   * 2. The tenant's hash chain is extended: fetches latest sequence and previous hash.
   * 3. Computes a tamper-evident SHA-256 hash across the canonical payload.
   * 4. Persists the record using the provided transaction client.
   */
  async record(tx: Prisma.TransactionClient, entry: AuditEntryInput): Promise<AuditLog> {
    const redactedOld = redactSensitiveAuditData(entry.oldValues);
    const redactedNew = redactSensitiveAuditData(entry.newValues);

    // Acquire transaction-scoped advisory lock per tenant to serialize sequence number allocation
    // and prevent concurrent sequence collisions / hash chain branching.
    // Also ensure transaction-local tenant context is set for the entry tenant so that RLS
    // policies permit persisting and querying the tenant's immutable audit log chain.
    if (typeof tx.$executeRaw === 'function') {
      await tx.$executeRaw`
        SELECT
          pg_advisory_xact_lock(hashtext('audit_chain:' || ${entry.tenantId}::text)),
          set_config('app.tenant_id', ${entry.tenantId}, true);
      `;
    }

    // Look up the latest sequence and hash in the active transaction
    // If logging for the platform root tenant, ensure the system tenant row exists to prevent FK violation
    const PLATFORM_SYSTEM_UUID = '00000000-0000-0000-0000-000000000000';
    if (
      entry.tenantId === PLATFORM_SYSTEM_UUID &&
      typeof (tx as unknown as { tenant?: { upsert?: unknown } }).tenant?.upsert === 'function'
    ) {
      await (tx as unknown as { tenant: { upsert: (args: unknown) => Promise<unknown> } }).tenant.upsert({
        where: { id: PLATFORM_SYSTEM_UUID },
        update: {},
        create: {
          id: PLATFORM_SYSTEM_UUID,
          name: 'Smart Campus Platform System',
          nameBn: 'স্মার্ট ক্যাম্পাস প্ল্যাটফর্ম সিস্টেম',
          nameEn: 'Smart Campus Platform System',
          subdomain: 'platform-system',
          slug: 'platform-system',
          institutionType: 'SCHOOL',
          type: 'SCHOOL',
          plan: 'PREMIUM',
          status: 'ACTIVE',
        },
      });
    }

    const latest = await tx.auditLog.findFirst({
      where: { tenantId: entry.tenantId },
      orderBy: { sequenceNumber: 'desc' },
      select: {
        sequenceNumber: true,
        hash: true,
      },
    });

    const sequenceNumber = latest ? latest.sequenceNumber + 1n : 1n;
    const prevHash = latest?.hash ?? GENESIS_HASH;
    const createdAt = new Date();
    const createdAtIso = createdAt.toISOString();

    const hash = computeAuditLogHash({
      tenantId: entry.tenantId,
      sequenceNumber,
      prevHash,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      userId: entry.userId,
      actorRole: entry.actorRole,
      oldValues: redactedOld,
      newValues: redactedNew,
      createdAtIso,
    });

    const auditLog = await tx.auditLog.create({
      data: {
        tenantId: entry.tenantId,
        userId: entry.userId ?? null,
        actorRole: entry.actorRole ?? null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        oldValues: (redactedOld as Prisma.InputJsonValue) ?? undefined,
        newValues: (redactedNew as Prisma.InputJsonValue) ?? undefined,
        ipAddress: entry.ipAddress ?? null,
        userAgent: entry.userAgent ?? null,
        sequenceNumber,
        prevHash,
        hash,
        metadata: (entry.metadata as Prisma.InputJsonValue) ?? undefined,
        createdAt,
      },
    });

    appLogger.info(
      {
        audit: {
          tenantId: entry.tenantId,
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId,
          sequenceNumber: sequenceNumber.toString(),
          hash,
        },
      },
      `Audit record #${sequenceNumber.toString()} persisted for tenant ${entry.tenantId}: ${entry.action} on ${entry.entityType}:${entry.entityId}`,
    );

    return auditLog;
  }

  /**
   * Cryptographically verifies the integrity of the tenant's audit log hash chain.
   * Detects deletions, insertions, modifications, or sequence tampering.
   */
  async verifyTenantHashChain(tenantId: string): Promise<HashChainVerificationResult> {
    return this.tenantDb.runWithTenant(tenantId, async (tx) => {
      const records = await tx.auditLog.findMany({
        where: { tenantId },
        orderBy: { sequenceNumber: 'asc' },
      });

      if (records.length === 0) {
        return {
          isValid: true,
          totalRecords: 0,
          verifiedUpToSequence: 0n,
          latestHash: null,
        };
      }

      for (let i = 0; i < records.length; i++) {
        const record = records[i]!;
        const expectedSeq = BigInt(i + 1);

        // 1. Verify monotonic consecutive sequence
        if (record.sequenceNumber !== expectedSeq) {
          return {
            isValid: false,
            totalRecords: records.length,
            verifiedUpToSequence: i > 0 ? records[i - 1]!.sequenceNumber : 0n,
            latestHash: i > 0 ? records[i - 1]!.hash : null,
            error: {
              sequenceNumber: record.sequenceNumber,
              recordId: record.id,
              reason: `Sequence gap or ordering anomaly. Expected #${expectedSeq}, got #${record.sequenceNumber}`,
              expectedHash: '',
              actualHash: record.hash,
            },
          };
        }

        // 2. Verify previous hash pointer
        const expectedPrevHash = i === 0 ? GENESIS_HASH : records[i - 1]!.hash;
        if (record.prevHash !== expectedPrevHash) {
          return {
            isValid: false,
            totalRecords: records.length,
            verifiedUpToSequence: i > 0 ? records[i - 1]!.sequenceNumber : 0n,
            latestHash: i > 0 ? records[i - 1]!.hash : null,
            error: {
              sequenceNumber: record.sequenceNumber,
              recordId: record.id,
              reason: `Broken hash chain pointer at sequence #${record.sequenceNumber}`,
              expectedHash: expectedPrevHash,
              actualHash: record.prevHash ?? '',
            },
          };
        }

        // 3. Verify cryptographic payload hash
        const recomputedHash = computeAuditLogHash({
          tenantId: record.tenantId,
          sequenceNumber: record.sequenceNumber,
          prevHash: record.prevHash ?? GENESIS_HASH,
          action: record.action,
          entityType: record.entityType,
          entityId: record.entityId,
          userId: record.userId,
          actorRole: record.actorRole,
          oldValues: record.oldValues as Record<string, unknown> | null,
          newValues: record.newValues as Record<string, unknown> | null,
          createdAtIso: record.createdAt.toISOString(),
        });

        if (recomputedHash !== record.hash) {
          return {
            isValid: false,
            totalRecords: records.length,
            verifiedUpToSequence: i > 0 ? records[i - 1]!.sequenceNumber : 0n,
            latestHash: i > 0 ? records[i - 1]!.hash : null,
            error: {
              sequenceNumber: record.sequenceNumber,
              recordId: record.id,
              reason: `Cryptographic tamper detection: row payload does not match stored SHA-256 hash at sequence #${record.sequenceNumber}`,
              expectedHash: recomputedHash,
              actualHash: record.hash,
            },
          };
        }
      }

      const lastRecord = records[records.length - 1]!;
      return {
        isValid: true,
        totalRecords: records.length,
        verifiedUpToSequence: lastRecord.sequenceNumber,
        latestHash: lastRecord.hash,
      };
    });
  }
}
