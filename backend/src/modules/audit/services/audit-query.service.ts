import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuditLog, HashChainVerificationResult } from '../../../core/audit/audit.types.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuditQueryDto } from '../dto/audit-query.dto.js';

export type SerializedAuditLog = Omit<AuditLog, 'sequenceNumber'> & {
  sequenceNumber: number;
};

export interface PaginatedAuditResult {
  data: SerializedAuditLog[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

@Injectable()
export class AuditQueryService {
  private readonly MAX_EXPORT_LIMIT = 500; // Hard export limit

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Queries paginated and filtered audit logs for the authenticated tenant.
   * Hard page size limit of 100 enforced.
   */
  async queryAuditLogs(tenantId: string, query: AuditQueryDto): Promise<PaginatedAuditResult> {
    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(Math.max(1, Number(query?.limit) || 20), 100);
    const skip = (page - 1) * limit;

    return this.tenantDb.runWithTenant(tenantId, async (tx) => {
      const where: Prisma.AuditLogWhereInput = {
        tenantId,
      };

      if (query.action) {
        where.action = query.action;
      }
      if (query.entityType) {
        where.entityType = query.entityType;
      }
      if (query.entityId) {
        where.entityId = query.entityId;
      }
      if (query.userId) {
        where.userId = query.userId;
      }

      if (query.startDate || query.endDate) {
        where.createdAt = {};
        if (query.startDate) {
          where.createdAt.gte = new Date(query.startDate);
        }
        if (query.endDate) {
          where.createdAt.lte = new Date(query.endDate);
        }
      }

      const [records, total] = await Promise.all([
        tx.auditLog.findMany({
          where,
          orderBy: { sequenceNumber: 'desc' },
          skip,
          take: limit,
        }),
        tx.auditLog.count({ where }),
      ]);

      return {
        data: records.map((r) => ({
          ...r,
          sequenceNumber: Number(r.sequenceNumber),
        })),
        meta: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      };
    });
  }

  /**
   * Exports up to 500 audit log records and records an AUDIT_LOGS_EXPORTED audit entry
   * in the SAME transaction.
   */
  async exportAuditLogs(
    tenantId: string,
    actor: {
      actorId: string;
      actorRole: string;
      ipAddress?: string | undefined;
      userAgent?: string | undefined;
    },
    query: AuditQueryDto,
  ): Promise<{ records: SerializedAuditLog[]; count: number }> {
    return this.tenantDb.runWithTenant(tenantId, async (tx) => {
      const where: Prisma.AuditLogWhereInput = {
        tenantId,
      };

      if (query.action) where.action = query.action;
      if (query.entityType) where.entityType = query.entityType;
      if (query.entityId) where.entityId = query.entityId;
      if (query.userId) where.userId = query.userId;

      if (query.startDate || query.endDate) {
        where.createdAt = {};
        if (query.startDate) where.createdAt.gte = new Date(query.startDate);
        if (query.endDate) where.createdAt.lte = new Date(query.endDate);
      }

      const records = await tx.auditLog.findMany({
        where,
        orderBy: { sequenceNumber: 'desc' },
        take: this.MAX_EXPORT_LIMIT,
      });

      // Self-auditing: Exporting audit trail is recorded in the immutable audit log!
      await this.auditService.record(tx, {
        tenantId,
        userId: actor.actorId,
        actorRole: actor.actorRole,
        action: 'AUDIT_LOGS_EXPORTED',
        entityType: 'AuditLog',
        entityId: tenantId,
        ipAddress: actor.ipAddress ?? null,
        userAgent: actor.userAgent ?? null,
        metadata: {
          exportedCount: records.length,
          queryFilters: {
            action: query.action,
            entityType: query.entityType,
            entityId: query.entityId,
            startDate: query.startDate,
            endDate: query.endDate,
          },
        },
      });

      return {
        records: records.map((r) => ({
          ...r,
          sequenceNumber: Number(r.sequenceNumber),
        })),
        count: records.length,
      };
    });
  }

  /**
   * Verifies the cryptographic tamper-evident hash chain for the given tenant.
   */
  async verifyChain(tenantId: string): Promise<HashChainVerificationResult> {
    return this.auditService.verifyTenantHashChain(tenantId);
  }
}
