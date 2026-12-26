import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CmsCacheService } from '../services/cms-cache.service.js';
import { CmsSiteConfigService } from '../services/cms-site-config.service.js';

describe('CMS Multi-Template & Site Config Security Suite', () => {
  const tenantA = '11111111-1111-4111-8111-111111111111';
  const tenantB = '22222222-2222-4222-8222-222222222222';
  const principalA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

  let configs: Array<Record<string, unknown>> = [];
  let auditLogs: Array<Record<string, unknown>> = [];
  let tenants: Array<{ id: string; institutionType: string }> = [];
  let cacheService: CmsCacheService;
  let siteConfigService: CmsSiteConfigService;

  beforeEach(() => {
    configs = [];
    auditLogs = [];
    tenants = [
      { id: tenantA, institutionType: 'MADRASA' },
      { id: tenantB, institutionType: 'KG' },
    ];

    const mockTenantDb = {
      run: vi
        .fn()
        .mockImplementation(
          async (tenantId: string, callback: (tx: unknown) => Promise<unknown>) => {
            const tx = {
              tenant: {
                findUnique: vi
                  .fn()
                  .mockImplementation(async ({ where }: { where: { id: string } }) => {
                    return tenants.find((t) => t.id === where.id) ?? null;
                  }),
              },
              cmsSiteConfig: {
                findFirst: vi
                  .fn()
                  .mockImplementation(async ({ where }: { where: { tenantId: string } }) => {
                    return (
                      configs.find(
                        (c) => c.tenantId === tenantId && c.tenantId === where.tenantId,
                      ) ?? null
                    );
                  }),
                create: vi
                  .fn()
                  .mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
                    const created = { id: `cfg-${configs.length + 1}`, ...data };
                    configs.push(created);
                    return created;
                  }),
                update: vi
                  .fn()
                  .mockImplementation(
                    async ({
                      where,
                      data,
                    }: {
                      where: { tenantId_id: { tenantId: string; id: string } };
                      data: Record<string, unknown>;
                    }) => {
                      const idx = configs.findIndex(
                        (c) => c.tenantId === tenantId && c.id === where.tenantId_id.id,
                      );
                      if (idx === -1) throw new Error('Config not found');
                      configs[idx] = { ...configs[idx], ...data };
                      return configs[idx];
                    },
                  ),
              },
              auditLog: {
                create: vi
                  .fn()
                  .mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
                    auditLogs.push({ ...data, txTenantId: tenantId });
                    return data;
                  }),
              },
            };
            return callback(tx);
          },
        ),
    };

    const mockAuditService = {
      record: vi.fn().mockImplementation(async (_tx: unknown, entry: Record<string, unknown>) => {
        auditLogs.push(entry);
        return entry;
      }),
    };

    cacheService = new CmsCacheService();
    siteConfigService = new CmsSiteConfigService(
      mockTenantDb as never,
      cacheService,
      mockAuditService as never,
    );
  });

  it('returns all 5 demo website templates in the catalog', () => {
    const catalog = siteConfigService.getTemplateCatalog();
    expect(catalog).toHaveLength(5);
    expect(catalog.map((t) => t.key)).toEqual([
      'modern-campus',
      'classic-academic',
      'madrasa-heritage',
      'vibrant-kg',
      'tech-polytechnic',
    ]);
  });

  it('selects institution-appropriate default template before customization', async () => {
    const madrasaCfg = await siteConfigService.getSiteConfig(tenantA);
    const kgCfg = await siteConfigService.getSiteConfig(tenantB);

    expect(madrasaCfg.templateKey).toBe('madrasa-heritage');
    expect(kgCfg.templateKey).toBe('vibrant-kg');
  });

  it('allows principal to update homepage data, switch templates without data loss, writes audit log, and purges cache', async () => {
    cacheService.set(tenantA, 'site:metadata', { cached: true }, 300);

    const saved = await siteConfigService.updateSiteConfig(tenantA, principalA, {
      templateKey: 'classic-academic',
      primaryColor: '#1E3A8A',
      accentColor: '#B45309',
      heroTitleEn: 'Dhaka Model High School',
      heroTitleBn: 'ঢাকা মডেল হাই স্কুল',
      principalNameEn: 'Prof. Karim',
      principalMessageBn: 'স্বাগতম আমাদের বিদ্যালয়ে।',
      heroBannerUrl: '/uploads/tenant-a/cms/site/banner.webp',
      principalPhotoUrl: 'https://cdn.example.com/principal.webp',
      stats: [{ labelEn: 'Students', labelBn: 'শিক্ষার্থী', value: '1,450+' }],
      sectionVisibility: { notices: true, principalMessage: true, gallery: false },
    });

    expect(saved.templateKey).toBe('classic-academic');
    expect(saved.heroTitleBn).toBe('ঢাকা মডেল হাই স্কুল');
    expect(saved.stats).toHaveLength(1);
    expect(saved.sectionVisibility.gallery).toBe(false);

    // Cache invalidated immediately
    expect(cacheService.get(tenantA, 'site:metadata')).toBeNull();

    // Audit log written in the same transaction
    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0]?.action).toBe('CMS_SITE_CONFIG_UPDATED');
    expect(auditLogs[0]?.entityType).toBe('cms_site_config');
    expect(auditLogs[0]?.userId).toBe(principalA);
    expect(auditLogs[0]?.tenantId).toBe(tenantA);

    // Cross-tenant isolation: Tenant B remains untouched
    const tenantBCfg = await siteConfigService.getSiteConfig(tenantB);
    expect(tenantBCfg.templateKey).toBe('vibrant-kg');
    expect(tenantBCfg.heroTitleEn).toBeNull();
  });

  it('rejects unknown template keys (allowlist enforcement)', async () => {
    await expect(
      siteConfigService.updateSiteConfig(tenantA, principalA, {
        templateKey: 'malicious-template' as never,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects invalid hex colors', async () => {
    await expect(
      siteConfigService.updateSiteConfig(tenantA, principalA, {
        templateKey: 'modern-campus',
        primaryColor: 'red; background:url(javascript:alert(1))',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects unsafe javascript: and data: URLs for banner and principal photo', async () => {
    await expect(
      siteConfigService.updateSiteConfig(tenantA, principalA, {
        templateKey: 'modern-campus',
        heroBannerUrl: 'javascript:alert(1)',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      siteConfigService.updateSiteConfig(tenantA, principalA, {
        templateKey: 'modern-campus',
        principalPhotoUrl: 'data:image/svg+xml,<svg onload=alert(1)>',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
