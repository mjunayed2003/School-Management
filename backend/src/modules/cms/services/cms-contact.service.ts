import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { UpdateContactInfoDto } from '../dto/contact.dto.js';
import { isAllowedIframeUrl } from '../utils/html-sanitizer.js';
import { CmsCacheService } from './cms-cache.service.js';

const SAFE_HTTPS_URL_RE = /^https:\/\/[^\s"'<>]{3,300}$/i;
const SAFE_WHATSAPP_RE = /^\+?[0-9\s-]{6,25}$/;

function sanitizeSocialLinks(raw?: Record<string, unknown>): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const cleaned: Record<string, string> = {};

  for (const key of ['facebook', 'youtube', 'website'] as const) {
    const val = raw[key];
    if (typeof val === 'string' && val.trim()) {
      const trimmed = val.trim();
      if (!SAFE_HTTPS_URL_RE.test(trimmed)) {
        throw new BadRequestException(`${key} link must be a valid https:// URL`);
      }
      cleaned[key] = trimmed;
    }
  }

  if (typeof raw.whatsapp === 'string' && raw.whatsapp.trim()) {
    const wa = raw.whatsapp.trim();
    if (!SAFE_WHATSAPP_RE.test(wa) && !SAFE_HTTPS_URL_RE.test(wa)) {
      throw new BadRequestException(
        'WhatsApp must be a valid phone number (e.g. +88017XXXXXXXX) or https://wa.me/ link',
      );
    }
    cleaned.whatsapp = wa;
  }

  return cleaned;
}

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

    const sanitizedSocialLinks = sanitizeSocialLinks(dto.socialLinks);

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
            socialLinks: (sanitizedSocialLinks as object) ?? undefined,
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
            socialLinks: (sanitizedSocialLinks as object) ?? undefined,
          },
        });
      }

      this.cacheService.invalidate(tenantId);
      return record;
    });
  }
}
