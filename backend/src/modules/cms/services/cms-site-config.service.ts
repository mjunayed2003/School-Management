import { BadRequestException, Inject, Injectable, Optional } from '@nestjs/common';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import {
  CMS_TEMPLATE_CATALOG,
  type CmsTemplateKey,
  getDefaultTemplateForInstitutionType,
  getTemplateDefinition,
  isValidCmsTemplateKey,
} from '../cms-templates.catalog.js';
import type {
  CmsHeroSlide,
  CmsSectionVisibility,
  CmsSiteConfigPayload,
  CmsStatItem,
} from '../cms.types.js';
import type { UpdateSiteConfigDto } from '../dto/site-config.dto.js';
import { CmsCacheService } from './cms-cache.service.js';

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
const SAFE_IMAGE_URL_REGEX =
  /^(?:\/(?:uploads|branding\/assets|api\/v1\/cms)\/[A-Za-z0-9._/%-]+|https:\/\/[^\s"'<>]+)$/;

export const DEFAULT_SECTION_VISIBILITY: CmsSectionVisibility = {
  notices: true,
  news: true,
  gallery: true,
  staff: true,
  admissions: true,
  principalMessage: true,
  stats: true,
  portals: true,
};

function sanitizeOptionalText(value?: string | null): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function validateSafeUrl(value: string | null, fieldName: string): string | null {
  if (!value) return null;
  if (!SAFE_IMAGE_URL_REGEX.test(value)) {
    throw new BadRequestException(
      `${fieldName} must be a valid relative upload path or https:// URL`,
    );
  }
  return value;
}

function validateHexColor(value: string | null, fieldName: string): string | null {
  if (!value) return null;
  if (!HEX_COLOR_REGEX.test(value)) {
    throw new BadRequestException(`${fieldName} must be a valid 6-digit hex color`);
  }
  return value;
}

function normalizeVisibility(raw: unknown): CmsSectionVisibility {
  const input = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    notices:
      typeof input.notices === 'boolean' ? input.notices : DEFAULT_SECTION_VISIBILITY.notices,
    news: typeof input.news === 'boolean' ? input.news : DEFAULT_SECTION_VISIBILITY.news,
    gallery:
      typeof input.gallery === 'boolean' ? input.gallery : DEFAULT_SECTION_VISIBILITY.gallery,
    staff: typeof input.staff === 'boolean' ? input.staff : DEFAULT_SECTION_VISIBILITY.staff,
    admissions:
      typeof input.admissions === 'boolean'
        ? input.admissions
        : DEFAULT_SECTION_VISIBILITY.admissions,
    principalMessage:
      typeof input.principalMessage === 'boolean'
        ? input.principalMessage
        : DEFAULT_SECTION_VISIBILITY.principalMessage,
    stats: typeof input.stats === 'boolean' ? input.stats : DEFAULT_SECTION_VISIBILITY.stats,
    portals:
      typeof input.portals === 'boolean' ? input.portals : DEFAULT_SECTION_VISIBILITY.portals,
  };
}

function normalizeStats(raw: unknown): CmsStatItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 4)
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as Record<string, unknown>).value === 'string',
    )
    .map((item) => ({
      labelEn: String(item.labelEn ?? '')
        .trim()
        .slice(0, 60),
      labelBn:
        typeof item.labelBn === 'string' && item.labelBn.trim()
          ? item.labelBn.trim().slice(0, 60)
          : null,
      value: String(item.value ?? '')
        .trim()
        .slice(0, 30),
    }))
    .filter((item) => item.labelEn.length > 0 && item.value.length > 0);
}

function normalizeHeroSlides(raw: unknown, strict = false): CmsHeroSlide[] {
  if (!Array.isArray(raw)) return [];
  const result: CmsHeroSlide[] = [];
  for (const item of raw.slice(0, 5)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const rawUrl = typeof rec.imageUrl === 'string' ? rec.imageUrl.trim() : '';
    if (!rawUrl) continue;
    if (strict) {
      validateSafeUrl(rawUrl, 'heroSlides[].imageUrl');
    } else if (!SAFE_IMAGE_URL_REGEX.test(rawUrl)) {
      continue;
    }
    result.push({
      imageUrl: rawUrl,
      captionEn:
        typeof rec.captionEn === 'string' && rec.captionEn.trim()
          ? rec.captionEn.trim().slice(0, 200)
          : null,
      captionBn:
        typeof rec.captionBn === 'string' && rec.captionBn.trim()
          ? rec.captionBn.trim().slice(0, 200)
          : null,
    });
  }
  return result;
}

@Injectable()
export class CmsSiteConfigService {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(CmsCacheService) private readonly cacheService: CmsCacheService,
    @Optional() @Inject(AuditService) private readonly auditService?: AuditService,
  ) {}

  getTemplateCatalog() {
    return CMS_TEMPLATE_CATALOG;
  }

  buildSiteConfigPayload(
    record: {
      templateKey: string;
      primaryColor: string | null;
      accentColor: string | null;
      taglineEn: string | null;
      taglineBn: string | null;
      heroTitleEn: string | null;
      heroTitleBn: string | null;
      heroSubtitleEn: string | null;
      heroSubtitleBn: string | null;
      heroBannerUrl: string | null;
      heroSlides?: unknown;
      establishedYear: string | null;
      eiinNumber: string | null;
      schoolCode?: string | null;
      collegeCode?: string | null;
      chairmanNameEn?: string | null;
      chairmanNameBn?: string | null;
      chairmanTitleEn?: string | null;
      chairmanTitleBn?: string | null;
      chairmanPhotoUrl?: string | null;
      chairmanMessageEn?: string | null;
      chairmanMessageBn?: string | null;
      principalNameEn: string | null;
      principalNameBn: string | null;
      principalTitleEn: string | null;
      principalTitleBn: string | null;
      principalPhotoUrl: string | null;
      principalMessageEn: string | null;
      principalMessageBn: string | null;
      aboutBodyEn?: string | null;
      aboutBodyBn?: string | null;
      aboutImageUrl?: string | null;
      stats: unknown;
      sectionVisibility: unknown;
    } | null,
    institutionType?: string | null,
  ): CmsSiteConfigPayload {
    const resolvedKey: CmsTemplateKey =
      record && isValidCmsTemplateKey(record.templateKey)
        ? record.templateKey
        : getDefaultTemplateForInstitutionType(institutionType);
    const templateDef = getTemplateDefinition(resolvedKey);

    return {
      templateKey: resolvedKey,
      primaryColor: record?.primaryColor ?? templateDef.defaultPrimaryColor,
      accentColor: record?.accentColor ?? templateDef.defaultAccentColor,
      taglineEn: record?.taglineEn ?? null,
      taglineBn: record?.taglineBn ?? null,
      heroTitleEn: record?.heroTitleEn ?? null,
      heroTitleBn: record?.heroTitleBn ?? null,
      heroSubtitleEn: record?.heroSubtitleEn ?? null,
      heroSubtitleBn: record?.heroSubtitleBn ?? null,
      heroBannerUrl: record?.heroBannerUrl ?? null,
      heroSlides: normalizeHeroSlides(record?.heroSlides, false),
      establishedYear: record?.establishedYear ?? null,
      eiinNumber: record?.eiinNumber ?? null,
      schoolCode: record?.schoolCode ?? null,
      collegeCode: record?.collegeCode ?? null,
      chairmanNameEn: record?.chairmanNameEn ?? null,
      chairmanNameBn: record?.chairmanNameBn ?? null,
      chairmanTitleEn: record?.chairmanTitleEn ?? null,
      chairmanTitleBn: record?.chairmanTitleBn ?? null,
      chairmanPhotoUrl: record?.chairmanPhotoUrl ?? null,
      chairmanMessageEn: record?.chairmanMessageEn ?? null,
      chairmanMessageBn: record?.chairmanMessageBn ?? null,
      principalNameEn: record?.principalNameEn ?? null,
      principalNameBn: record?.principalNameBn ?? null,
      principalTitleEn: record?.principalTitleEn ?? null,
      principalTitleBn: record?.principalTitleBn ?? null,
      principalPhotoUrl: record?.principalPhotoUrl ?? null,
      principalMessageEn: record?.principalMessageEn ?? null,
      principalMessageBn: record?.principalMessageBn ?? null,
      aboutBodyEn: record?.aboutBodyEn ?? null,
      aboutBodyBn: record?.aboutBodyBn ?? null,
      aboutImageUrl: record?.aboutImageUrl ?? null,
      stats: normalizeStats(record?.stats),
      sectionVisibility: normalizeVisibility(record?.sectionVisibility),
    };
  }

  async getSiteConfig(tenantId: string): Promise<CmsSiteConfigPayload> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const [tenant, config] = await Promise.all([
        tx.tenant.findUnique({
          where: { id: tenantId },
          select: { institutionType: true },
        }),
        tx.cmsSiteConfig.findFirst({
          where: { tenantId },
        }),
      ]);

      return this.buildSiteConfigPayload(config, tenant?.institutionType);
    });
  }

  async updateSiteConfig(
    tenantId: string,
    actorId: string,
    dto: UpdateSiteConfigDto,
  ): Promise<CmsSiteConfigPayload> {
    if (!isValidCmsTemplateKey(dto.templateKey)) {
      throw new BadRequestException('Invalid website template selected');
    }

    const primaryColor = validateHexColor(sanitizeOptionalText(dto.primaryColor), 'primaryColor');
    const accentColor = validateHexColor(sanitizeOptionalText(dto.accentColor), 'accentColor');
    const heroBannerUrl = validateSafeUrl(sanitizeOptionalText(dto.heroBannerUrl), 'heroBannerUrl');
    const chairmanPhotoUrl = validateSafeUrl(
      sanitizeOptionalText(dto.chairmanPhotoUrl),
      'chairmanPhotoUrl',
    );
    const principalPhotoUrl = validateSafeUrl(
      sanitizeOptionalText(dto.principalPhotoUrl),
      'principalPhotoUrl',
    );
    const aboutImageUrl = validateSafeUrl(sanitizeOptionalText(dto.aboutImageUrl), 'aboutImageUrl');
    const heroSlides = normalizeHeroSlides(dto.heroSlides ?? [], true);
    const stats = normalizeStats(dto.stats ?? []);
    const sectionVisibility = normalizeVisibility(dto.sectionVisibility);

    const data = {
      templateKey: dto.templateKey,
      primaryColor,
      accentColor,
      taglineEn: sanitizeOptionalText(dto.taglineEn),
      taglineBn: sanitizeOptionalText(dto.taglineBn),
      heroTitleEn: sanitizeOptionalText(dto.heroTitleEn),
      heroTitleBn: sanitizeOptionalText(dto.heroTitleBn),
      heroSubtitleEn: sanitizeOptionalText(dto.heroSubtitleEn),
      heroSubtitleBn: sanitizeOptionalText(dto.heroSubtitleBn),
      heroBannerUrl,
      heroSlides: heroSlides as unknown as object,
      establishedYear: sanitizeOptionalText(dto.establishedYear),
      eiinNumber: sanitizeOptionalText(dto.eiinNumber),
      schoolCode: sanitizeOptionalText(dto.schoolCode),
      collegeCode: sanitizeOptionalText(dto.collegeCode),
      chairmanNameEn: sanitizeOptionalText(dto.chairmanNameEn),
      chairmanNameBn: sanitizeOptionalText(dto.chairmanNameBn),
      chairmanTitleEn: sanitizeOptionalText(dto.chairmanTitleEn),
      chairmanTitleBn: sanitizeOptionalText(dto.chairmanTitleBn),
      chairmanPhotoUrl,
      chairmanMessageEn: sanitizeOptionalText(dto.chairmanMessageEn),
      chairmanMessageBn: sanitizeOptionalText(dto.chairmanMessageBn),
      principalNameEn: sanitizeOptionalText(dto.principalNameEn),
      principalNameBn: sanitizeOptionalText(dto.principalNameBn),
      principalTitleEn: sanitizeOptionalText(dto.principalTitleEn),
      principalTitleBn: sanitizeOptionalText(dto.principalTitleBn),
      principalPhotoUrl,
      principalMessageEn: sanitizeOptionalText(dto.principalMessageEn),
      principalMessageBn: sanitizeOptionalText(dto.principalMessageBn),
      aboutBodyEn: sanitizeOptionalText(dto.aboutBodyEn),
      aboutBodyBn: sanitizeOptionalText(dto.aboutBodyBn),
      aboutImageUrl,
      stats: stats as unknown as object,
      sectionVisibility: sectionVisibility as unknown as object,
    };

    const saved = await this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.cmsSiteConfig.findFirst({
        where: { tenantId },
      });

      const record = existing
        ? await tx.cmsSiteConfig.update({
            where: { tenantId_id: { tenantId, id: existing.id } },
            data,
          })
        : await tx.cmsSiteConfig.create({
            data: {
              tenantId,
              ...data,
            },
          });

      // Append-only hash-chained audit log in the same transaction as the change
      if (this.auditService) {
        await this.auditService.record(tx, {
          tenantId,
          userId: actorId,
          action: 'CMS_SITE_CONFIG_UPDATED',
          entityType: 'cms_site_config',
          entityId: record.id,
          newValues: {
            templateKey: record.templateKey,
            primaryColor: record.primaryColor,
            accentColor: record.accentColor,
            heroSlidesCount: heroSlides.length,
            sectionVisibility: record.sectionVisibility,
          },
        });
      }

      return record;
    });

    this.cacheService.invalidate(tenantId);
    return this.buildSiteConfigPayload(saved);
  }
}
