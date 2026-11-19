import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

@Injectable()
export class TransportRetentionService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Scheduled cleanup job: Permanently deletes location trail points older than
   * the configured retention window (default 7 days) and expired nonces older than 24 hours.
   */
  async cleanOldTrails(tenantId: string, customRetentionDays?: number) {
    return this.tenantDb.run(tenantId, async (tx) => {
      let retentionDays = customRetentionDays;
      if (!retentionDays) {
        const config = await tx.transportConfig.findUnique({ where: { tenantId } });
        retentionDays = config?.trailRetentionDays ?? 7;
      }

      const cutoffDate = new Date(Date.now() - retentionDays * 24 * 3600 * 1000);
      const nonceCutoff = new Date(Date.now() - 24 * 3600 * 1000);

      const deletedTrails = await tx.transportLocationTrail.deleteMany({
        where: {
          tenantId,
          recordedAt: { lt: cutoffDate },
        },
      });

      const deletedNonces = await tx.transportTrackerNonce.deleteMany({
        where: {
          tenantId,
          usedAt: { lt: nonceCutoff },
        },
      });

      return {
        deletedTrailsCount: deletedTrails.count,
        deletedNoncesCount: deletedNonces.count,
        cutoffDate,
      };
    });
  }

  /**
   * Historical location trail query for authorized fleet supervisors.
   * STRICT PRIVACY: Guardians and drivers are strictly forbidden from viewing trails.
   */
  async getHistoricalTrail(
    tenantId: string,
    vehicleId: string,
    startTime: Date,
    endTime: Date,
    principal: AuthenticatedPrincipal,
  ) {
    if (
      principal.role !== 'SUPER_ADMIN' &&
      principal.role !== 'ADMIN' &&
      !principal.permissions?.includes('transport.manage')
    ) {
      throw new ForbiddenException(
        'Access denied: Historical GPS trails are strictly restricted to fleet supervisors.',
      );
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const trails = await tx.transportLocationTrail.findMany({
        where: {
          tenantId,
          vehicleId,
          recordedAt: {
            gte: startTime,
            lte: endTime,
          },
        },
        orderBy: { recordedAt: 'asc' },
        take: 1000,
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'transport.trail.viewed',
        entityType: 'TransportLocationTrail',
        entityId: vehicleId,
        details: { startTime, endTime, resultCount: trails.length },
      });

      return trails;
    });
  }
}
