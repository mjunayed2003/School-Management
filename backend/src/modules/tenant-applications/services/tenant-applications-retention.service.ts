import { Inject, Injectable } from '@nestjs/common';
import { TenantApplicationStatus } from '@prisma/client';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { appLogger } from '../../../core/logging/pino.logger.js';
import {
  APPLICATION_AUDIT_ACTIONS,
  TENANT_APPLICATION_CONSTANTS,
} from '../tenant-applications.constants.js';

const PLATFORM_TENANT_ID = '00000000-0000-0000-0000-000000000000';

@Injectable()
export class TenantApplicationsRetentionService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Anonymizes rejected and spam applications older than the retention threshold.
   * Clears contact PII, raw messages, source IP hashes, and internal notes.
   */
  async anonymizeExpiredApplications(
    retentionDays: number = TENANT_APPLICATION_CONSTANTS.RETENTION_ANONYMIZE_DAYS,
  ): Promise<{ anonymizedCount: number }> {
    const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

    return this.tenantDb.runPlatform(
      { actorId: 'system_retention', reason: 'Scheduled data retention anonymization' },
      async (tx) => {
        const expiredApps = await tx.tenantApplication.findMany({
          where: {
            status: { in: [TenantApplicationStatus.REJECTED, TenantApplicationStatus.SPAM] },
            createdAt: { lte: cutoffDate },
            nameEn: { not: '[ANONYMIZED]' },
          },
          select: { id: true },
        });

        if (expiredApps.length === 0) {
          return { anonymizedCount: 0 };
        }

        const ids = expiredApps.map((a) => a.id);

        // 1. Wipe notes for expired applications
        await tx.tenantApplicationNote.deleteMany({
          where: { applicationId: { in: ids } },
        });

        // 2. Anonymize application records
        const updateResult = await tx.tenantApplication.updateMany({
          where: { id: { in: ids } },
          data: {
            nameBn: '[ANONYMIZED]',
            nameEn: '[ANONYMIZED]',
            district: '[ANONYMIZED]',
            address: null,
            studentCountEstimate: 0,
            contactName: '[ANONYMIZED]',
            contactRole: '[ANONYMIZED]',
            contactPhoneEncrypted: '[ANONYMIZED]',
            contactPhoneBidx: '[ANONYMIZED]',
            contactEmailEncrypted: '[ANONYMIZED]',
            contactEmailBidx: '[ANONYMIZED]',
            message: null,
            sourceIpHash: '[ANONYMIZED]',
          },
        });

        await this.auditService.record(tx, {
          tenantId: PLATFORM_TENANT_ID,
          userId: 'system_retention',
          action: APPLICATION_AUDIT_ACTIONS.ANONYMIZED,
          entityType: 'TenantApplication',
          entityId: 'BATCH',
          newValues: {
            anonymizedCount: updateResult.count,
            cutoffDate: cutoffDate.toISOString(),
          },
        });

        appLogger.info(
          { anonymizedCount: updateResult.count, cutoffDate },
          '[TenantApplicationsRetention] Anonymized expired rejected/spam applications',
        );

        return { anonymizedCount: updateResult.count };
      },
    );
  }
}
