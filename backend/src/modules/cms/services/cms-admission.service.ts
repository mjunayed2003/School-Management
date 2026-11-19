import { Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { CmsContentStatus } from '../cms.types.js';
import type { UpdateAdmissionInfoDto } from '../dto/admission.dto.js';
import { sanitizeCmsRichText } from '../utils/html-sanitizer.js';
import { CmsCacheService } from './cms-cache.service.js';

@Injectable()
export class CmsAdmissionService {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(CmsCacheService) private readonly cacheService: CmsCacheService,
  ) {}

  async getAdmissionInfo(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.cmsAdmissionInfo.findFirst({
        where: { tenantId, deletedAt: null },
      });
    });
  }

  async updateAdmissionInfo(tenantId: string, dto: UpdateAdmissionInfoDto) {
    const sanitizedGuidelines = sanitizeCmsRichText(dto.guidelines);
    const sanitizedEligibility = sanitizeCmsRichText(dto.eligibilityCriteria);
    const sanitizedFee = dto.feeStructureOverview
      ? sanitizeCmsRichText(dto.feeStructureOverview)
      : null;

    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.cmsAdmissionInfo.findFirst({
        where: { tenantId, deletedAt: null },
      });

      let record;
      if (existing) {
        record = await tx.cmsAdmissionInfo.update({
          where: { tenantId_id: { tenantId, id: existing.id } },
          data: {
            academicSession: dto.academicSession,
            headline: dto.headline,
            headlineBn: dto.headlineBn ?? null,
            guidelines: sanitizedGuidelines,
            eligibilityCriteria: sanitizedEligibility,
            importantDates: dto.importantDates ?? [],
            feeStructureOverview: sanitizedFee,
            applyUrl: dto.applyUrl ?? '/admissions',
            isAdmissionOpen: dto.isAdmissionOpen ?? true,
            status: dto.status ?? CmsContentStatus.PUBLISHED,
          },
        });
      } else {
        record = await tx.cmsAdmissionInfo.create({
          data: {
            tenantId,
            academicSession: dto.academicSession,
            headline: dto.headline,
            headlineBn: dto.headlineBn ?? null,
            guidelines: sanitizedGuidelines,
            eligibilityCriteria: sanitizedEligibility,
            importantDates: dto.importantDates ?? [],
            feeStructureOverview: sanitizedFee,
            applyUrl: dto.applyUrl ?? '/admissions',
            isAdmissionOpen: dto.isAdmissionOpen ?? true,
            status: dto.status ?? CmsContentStatus.PUBLISHED,
            publishedAt: new Date(),
          },
        });
      }

      this.cacheService.invalidate(tenantId);
      return record;
    });
  }
}
