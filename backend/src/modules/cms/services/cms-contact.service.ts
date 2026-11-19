import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { UpdateContactInfoDto } from '../dto/contact.dto.js';
import { isAllowedIframeUrl } from '../utils/html-sanitizer.js';
import { CmsCacheService } from './cms-cache.service.js';

@Injectable()
export class CmsContactService {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(CmsCacheService) private readonly cacheService: CmsCacheService,
  ) {}

  async getContactInfo(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.cmsContactInfo.findFirst({
        where: { tenantId },
      });
    });
  }

  async updateContactInfo(tenantId: string, dto: UpdateContactInfoDto) {
    if (dto.mapEmbedUrl && !isAllowedIframeUrl(dto.mapEmbedUrl)) {
      throw new BadRequestException(
        'Map embed URL must be from an allowed map provider (Google Maps or OpenStreetMap)',
      );
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.cmsContactInfo.findFirst({
        where: { tenantId },
      });

      let record;
      if (existing) {
        record = await tx.cmsContactInfo.update({
          where: { tenantId_id: { tenantId, id: existing.id } },
          data: {
            phone: dto.phone,
            alternatePhone: dto.alternatePhone ?? null,
            email: dto.email,
            address: dto.address,
            addressBn: dto.addressBn ?? null,
            mapEmbedUrl: dto.mapEmbedUrl ?? null,
            officeHours: dto.officeHours ?? null,
            socialLinks: (dto.socialLinks as object) ?? undefined,
          },
        });
      } else {
        record = await tx.cmsContactInfo.create({
          data: {
            tenantId,
            phone: dto.phone,
            alternatePhone: dto.alternatePhone ?? null,
            email: dto.email,
            address: dto.address,
            addressBn: dto.addressBn ?? null,
            mapEmbedUrl: dto.mapEmbedUrl ?? null,
            officeHours: dto.officeHours ?? null,
            socialLinks: (dto.socialLinks as object) ?? undefined,
          },
        });
      }

      this.cacheService.invalidate(tenantId);
      return record;
    });
  }
}
