import * as fs from 'node:fs';
import * as path from 'node:path';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { UpdateRecruitmentConfigDto } from '../dto/recruitment-config.dto.js';
import type { RecruitmentConfigDetail } from '../recruitment.types.js';

@Injectable()
export class RecruitmentRetentionService {
  private readonly logger = new Logger(RecruitmentRetentionService.name);
  private readonly storageRoot: string;

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {
    this.storageRoot = path.resolve(process.cwd(), 'uploads');
  }

  async getConfig(tenantId: string): Promise<RecruitmentConfigDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      let config = await tx.recruitmentConfig.findFirst({
        where: { tenantId },
      });

      if (!config) {
        config = await tx.recruitmentConfig.create({
          data: {
            tenantId,
            retentionMonths: 12,
            autoAnonymize: true,
            maxCvSizeBytes: 5242880,
          },
        });
      }

      return {
        id: config.id,
        tenantId: config.tenantId,
        retentionMonths: config.retentionMonths,
        autoAnonymize: config.autoAnonymize,
        maxCvSizeBytes: config.maxCvSizeBytes,
        allowedMimeTypes: config.allowedMimeTypes as string[] | null,
      };
    });
  }

  async updateConfig(
    tenantId: string,
    dto: UpdateRecruitmentConfigDto,
  ): Promise<RecruitmentConfigDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.recruitmentConfig.findFirst({
        where: { tenantId },
      });

      let updated;
      if (existing) {
        updated = await tx.recruitmentConfig.update({
          where: { tenantId_id: { tenantId, id: existing.id } },
          data: {
            retentionMonths: dto.retentionMonths ?? existing.retentionMonths,
            autoAnonymize: dto.autoAnonymize !== undefined ? dto.autoAnonymize : existing.autoAnonymize,
            maxCvSizeBytes: dto.maxCvSizeBytes ?? existing.maxCvSizeBytes,
            allowedMimeTypes: dto.allowedMimeTypes !== undefined ? (dto.allowedMimeTypes as any) : existing.allowedMimeTypes,
          },
        });
      } else {
        updated = await tx.recruitmentConfig.create({
          data: {
            tenantId,
            retentionMonths: dto.retentionMonths ?? 12,
            autoAnonymize: dto.autoAnonymize ?? true,
            maxCvSizeBytes: dto.maxCvSizeBytes ?? 5242880,
            allowedMimeTypes: (dto.allowedMimeTypes as any) ?? null,
          },
        });
      }

      return {
        id: updated.id,
        tenantId: updated.tenantId,
        retentionMonths: updated.retentionMonths,
        autoAnonymize: updated.autoAnonymize,
        maxCvSizeBytes: updated.maxCvSizeBytes,
        allowedMimeTypes: updated.allowedMimeTypes as string[] | null,
      };
    });
  }

  async anonymizeExpiredApplicants(tenantId: string): Promise<{ anonymizedCount: number }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const config = await this.getConfig(tenantId);
      const retentionMonths = config.retentionMonths || 12;

      const cutoffDate = new Date();
      cutoffDate.setMonth(cutoffDate.getMonth() - retentionMonths);

      // Find candidates older than cutoff date that are NOT hired and NOT already anonymized
      const expiredCandidates = await tx.recruitmentApplicant.findMany({
        where: {
          tenantId,
          createdAt: { lt: cutoffDate },
          stage: { not: 'HIRED' },
          isAnonymized: false,
        },
      });

      if (expiredCandidates.length === 0) {
        return { anonymizedCount: 0 };
      }

      const cvDir = path.join(this.storageRoot, tenantId, 'recruitment-cvs');

      for (const cand of expiredCandidates) {
        // 1. Purge CV file from disk if present
        try {
          const filePath = path.join(cvDir, cand.cvStorageKey);
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        } catch (err: any) {
          this.logger.warn(`Failed to delete CV file for expired applicant ${cand.id}: ${err.message}`);
        }

        // 2. Redact PII in database
        await tx.recruitmentApplicant.update({
          where: { tenantId_id: { tenantId, id: cand.id } },
          data: {
            name: '[ANONYMIZED APPLICANT]',
            email: 'redacted@anonymized.local',
            phoneCipher: 'ANONYMIZED',
            phoneBidx: 'ANONYMIZED',
            coverLetter: null,
            cvFileName: 'PURGED.pdf',
            isAnonymized: true,
            anonymizedAt: new Date(),
          },
        });

        // 3. Purge confidential interview notes
        await tx.recruitmentInterviewNote.deleteMany({
          where: { tenantId, applicantId: cand.id },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: 'SYSTEM_JOB',
        actorRole: 'SYSTEM',
        action: 'RECRUITMENT_APPLICANTS_ANONYMIZED_RETENTION',
        entityType: 'RecruitmentApplicant',
        entityId: 'batch',
        newValues: { anonymizedCount: expiredCandidates.length, retentionMonths },
      });

      return { anonymizedCount: expiredCandidates.length };
    });
  }
}
