import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CmsContentStatus, CustomDomainStatus } from '../cms.types.js';
import { CmsCacheService } from '../services/cms-cache.service.js';
import { CmsDomainService } from '../services/cms-domain.service.js';
import { CmsPageService } from '../services/cms-page.service.js';
import { CmsPublicService } from '../services/cms-public.service.js';
import { isAllowedIframeUrl, sanitizeCmsRichText } from '../utils/html-sanitizer.js';

describe('CMS Security and Invariants Test Suite', () => {
  const tenantA = '11111111-1111-1111-1111-111111111111';
  const tenantB = '22222222-2222-2222-2222-222222222222';
  const authorId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const approverId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

  // In-memory mock storage
  let pages: any[] = [];
  let pageVersions: any[] = [];
  let customDomains: any[] = [];
  let notices: any[] = [];
  let staffProfiles: any[] = [];
  let tenants: any[] = [];
  let contactInfos: any[] = [];
  let brandings: any[] = [];
  let admissionInfos: any[] = [];

  let mockTenantDb: any;
  let mockTenantResolver: any;
  let cacheService: CmsCacheService;
  let domainService: CmsDomainService;
  let pageService: CmsPageService;
  let publicService: CmsPublicService;

  beforeEach(() => {
    pages = [];
    pageVersions = [];
    customDomains = [];
    notices = [];
    staffProfiles = [];
    contactInfos = [];
    brandings = [];
    admissionInfos = [];

    tenants = [
      {
        id: tenantA,
        name: 'Dhaka Ideal School',
        nameBn: 'ঢাকা আইডিয়াল স্কুল',
        nameEn: 'Dhaka Ideal School',
        subdomain: 'dhaka-ideal',
        slug: 'dhaka-ideal',
        institutionType: 'SCHOOL',
      },
      {
        id: tenantB,
        name: 'Chittagong Model College',
        nameBn: 'চট্টগ্রাম মডেল কলেজ',
        nameEn: 'Chittagong Model College',
        subdomain: 'ctg-model',
        slug: 'ctg-model',
        institutionType: 'COLLEGE',
      },
    ];

    mockTenantDb = {
      run: vi.fn().mockImplementation(async (tenantId: string, callback: any) => {
        const tx = {
          cmsPage: {
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return (
                pages.find((p) => {
                  if (p.tenantId !== tenantId) return false;
                  if (where.deletedAt === null && p.deletedAt !== null) return false;
                  if (where.id && p.id !== where.id) return false;
                  if (where.slug && p.slug !== where.slug) return false;
                  if (where.status && p.status !== where.status) return false;
                  if (where.OR) {
                    const scheduledMatch = where.OR.some((cond: any) => {
                      if (cond.scheduledAt === null) return p.scheduledAt === null;
                      if (cond.scheduledAt?.lte)
                        return p.scheduledAt && p.scheduledAt <= cond.scheduledAt.lte;
                      return false;
                    });
                    if (!scheduledMatch) return false;
                  }
                  return true;
                }) || null
              );
            }),
            findMany: vi.fn().mockImplementation(async ({ where }: any) => {
              return pages.filter((p) => {
                if (p.tenantId !== tenantId) return false;
                if (where.deletedAt === null && p.deletedAt !== null) return false;
                if (where.status && p.status !== where.status) return false;
                return true;
              });
            }),
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const newPage = { id: `page-${pages.length + 1}`, ...data, deletedAt: null };
              pages.push(newPage);
              return newPage;
            }),
            update: vi.fn().mockImplementation(async ({ where, data }: any) => {
              const idx = pages.findIndex(
                (p) => p.id === (where.tenantId_id?.id || where.id) && p.tenantId === tenantId,
              );
              if (idx === -1) throw new Error('Not found');
              pages[idx] = { ...pages[idx], ...data };
              return pages[idx];
            }),
          },
          cmsPageVersion: {
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const newVer = { id: `ver-${pageVersions.length + 1}`, ...data };
              pageVersions.push(newVer);
              return newVer;
            }),
            findMany: vi.fn().mockImplementation(async ({ where }: any) => {
              return pageVersions.filter(
                (v) => v.tenantId === tenantId && v.pageId === where.pageId,
              );
            }),
          },
          cmsCustomDomain: {
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return (
                customDomains.find((d) => {
                  if (d.tenantId !== tenantId) return false;
                  if (where.id && d.id !== where.id) return false;
                  if (where.deletedAt === null && d.deletedAt !== null) return false;
                  return true;
                }) || null
              );
            }),
            findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
              return customDomains.find((d) => d.domain === where.domain) || null;
            }),
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const newD = { id: `dom-${customDomains.length + 1}`, ...data, deletedAt: null };
              customDomains.push(newD);
              return newD;
            }),
            update: vi.fn().mockImplementation(async ({ where, data }: any) => {
              const idx = customDomains.findIndex(
                (d) => d.id === (where.tenantId_id?.id || where.id) && d.tenantId === tenantId,
              );
              if (idx === -1) throw new Error('Not found');
              customDomains[idx] = { ...customDomains[idx], ...data };
              return customDomains[idx];
            }),
          },
          notice: {
            findMany: vi.fn().mockImplementation(async ({ where }: any) => {
              return notices.filter((n) => {
                if (n.tenantId !== tenantId) return false;
                if (where.isPublic !== undefined && n.isPublic !== where.isPublic) return false;
                if (where.status && n.status !== where.status) return false;
                if (where.deletedAt === null && n.deletedAt !== null) return false;
                return true;
              });
            }),
          },
          cmsStaffProfile: {
            findMany: vi.fn().mockImplementation(async ({ where }: any) => {
              return staffProfiles
                .filter((s) => {
                  if (s.tenantId !== tenantId) return false;
                  if (where.isPublic !== undefined && s.isPublic !== where.isPublic) return false;
                  if (where.status && s.status !== where.status) return false;
                  if (where.deletedAt === null && s.deletedAt !== null) return false;
                  return true;
                })
                .map((s) => ({
                  id: s.id,
                  name: s.name,
                  nameBn: s.nameBn,
                  designation: s.designation,
                  designationBn: s.designationBn,
                  department: s.department,
                  photoUrl: s.photoUrl,
                  bio: s.bio,
                }));
            }),
          },
          cmsContactInfo: {
            findFirst: vi
              .fn()
              .mockImplementation(
                async () => contactInfos.find((c) => c.tenantId === tenantId) || null,
              ),
          },
          tenant: {
            findUnique: vi
              .fn()
              .mockImplementation(
                async ({ where }: any) => tenants.find((t) => t.id === where.id) || null,
              ),
          },
          tenantBranding: {
            findFirst: vi
              .fn()
              .mockImplementation(
                async () => brandings.find((b) => b.tenantId === tenantId) || null,
              ),
          },
          cmsAdmissionInfo: {
            findFirst: vi
              .fn()
              .mockImplementation(
                async () => admissionInfos.find((a) => a.tenantId === tenantId) || null,
              ),
          },
        };
        return callback(tx);
      }),

      runPlatform: vi.fn().mockImplementation(async (_meta: any, callback: any) => {
        const tx = {
          tenant: {
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return (
                tenants.find((t) => {
                  if (where.OR) {
                    return where.OR.some(
                      (cond: any) => cond.subdomain === t.subdomain || cond.slug === t.slug,
                    );
                  }
                  return true;
                }) || null
              );
            }),
          },
          cmsCustomDomain: {
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return (
                customDomains.find((d) => {
                  if (where.domain && d.domain !== where.domain) return false;
                  if (where.verificationStatus && d.verificationStatus !== where.verificationStatus)
                    return false;
                  if (where.isActive !== undefined && d.isActive !== where.isActive) return false;
                  return true;
                }) || null
              );
            }),
          },
        };
        return callback(tx);
      }),
    };

    mockTenantResolver = {
      isAllowedBaseDomain: vi.fn().mockImplementation((host: string) => {
        return host.endsWith('.softdhara.com') || host === 'softdhara.com';
      }),
      resolveSlugFromHost: vi.fn().mockImplementation((host: string) => {
        if (host.includes('dhaka-ideal')) return 'dhaka-ideal';
        if (host.includes('ctg-model')) return 'ctg-model';
        return null;
      }),
    };

    cacheService = new CmsCacheService();
    domainService = new CmsDomainService(mockTenantDb);
    pageService = new CmsPageService(mockTenantDb, cacheService);
    publicService = new CmsPublicService(
      mockTenantDb,
      mockTenantResolver,
      domainService,
      cacheService,
    );
  });

  describe('1. XSS Payloads Sanitization', () => {
    it('strips script tags and inner javascript execution payloads completely', () => {
      const malicious = '<p>Welcome</p><script>alert("XSS-ATTACK")</script><b>Student Portal</b>';
      const clean = sanitizeCmsRichText(malicious);
      expect(clean).not.toContain('<script>');
      expect(clean).not.toContain('alert');
      expect(clean).toContain('<p>Welcome</p>');
      expect(clean).toContain('<b>Student Portal</b>');
    });

    it('strips malicious onerror, onload, and onmouseover attributes from allowed tags', () => {
      const payload =
        '<img src="https://example.com/logo.png" onerror="stealTokens()" onload="maliciousRun()" />';
      const clean = sanitizeCmsRichText(payload);
      expect(clean).not.toContain('onerror');
      expect(clean).not.toContain('onload');
      expect(clean).not.toContain('stealTokens');
      expect(clean).toContain('src="https://example.com/logo.png"');
    });

    it('strips javascript: and data: pseudo-protocols from links', () => {
      const evilLink = '<a href="javascript:alert(document.cookie)">Click here for scholarship</a>';
      const clean = sanitizeCmsRichText(evilLink);
      expect(clean).not.toContain('javascript:');
      expect(clean).not.toContain('alert');
    });

    it('excises unauthorized iframes and embeds while preserving platform-allowlisted map providers', () => {
      const rogueIframe = '<iframe src="https://evil-phishing-site.com/steal-login"></iframe>';
      const cleanRogue = sanitizeCmsRichText(rogueIframe);
      expect(cleanRogue).toBe('');

      const safeGoogleMap =
        '<iframe src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3" width="600" height="450"></iframe>';
      const cleanMap = sanitizeCmsRichText(safeGoogleMap);
      expect(cleanMap).toContain('src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3"');
      expect(cleanMap).toContain('sandbox="allow-scripts allow-same-origin"');
    });

    it('validates allowed iframe URLs strictly against allowlist', () => {
      expect(isAllowedIframeUrl('https://www.google.com/maps/embed?id=123')).toBe(true);
      expect(isAllowedIframeUrl('https://maps.google.com/maps?q=dhaka')).toBe(true);
      expect(isAllowedIframeUrl('https://www.openstreetmap.org/export/embed.html?bbox=1')).toBe(
        true,
      );
      expect(isAllowedIframeUrl('https://malicious-maps.com/embed')).toBe(false);
      expect(isAllowedIframeUrl('http://insecure-google.com/maps/embed')).toBe(false);
    });
  });

  describe('2. Unpublished Content Never Public', () => {
    it('refuses to serve DRAFT pages on public endpoint', async () => {
      await pageService.createPage(tenantA, authorId, {
        slug: 'draft-page',
        title: 'Draft Curriculum',
        content: '<p>This is a secret draft.</p>',
        status: CmsContentStatus.DRAFT,
      });

      await expect(publicService.getPublicPageBySlug(tenantA, 'draft-page')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('refuses to serve PENDING_APPROVAL pages on public endpoint', async () => {
      await pageService.createPage(tenantA, authorId, {
        slug: 'pending-page',
        title: 'Pending Review',
        content: '<p>Under review by principal.</p>',
        status: CmsContentStatus.PENDING_APPROVAL,
      });

      await expect(publicService.getPublicPageBySlug(tenantA, 'pending-page')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('refuses to serve pages scheduled for future publishing until scheduled time arrives', async () => {
      const tomorrow = new Date(Date.now() + 86400000);
      await pageService.createPage(tenantA, authorId, {
        slug: 'future-release',
        title: 'Exam Routine 2027',
        content: '<p>Will be published tomorrow.</p>',
        status: CmsContentStatus.PUBLISHED,
        scheduledAt: tomorrow.toISOString(),
      });

      await expect(publicService.getPublicPageBySlug(tenantA, 'future-release')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('serves PUBLISHED pages immediately when not scheduled or when schedule is in past', async () => {
      await pageService.createPage(tenantA, authorId, {
        slug: 'about-us',
        title: 'About Our School',
        content: '<p>Welcome to Dhaka Ideal.</p>',
        status: CmsContentStatus.PUBLISHED,
      });

      const page = await publicService.getPublicPageBySlug(tenantA, 'about-us');
      expect(page.title).toBe('About Our School');
      expect(page.content).toContain('Welcome to Dhaka Ideal');
    });
  });

  describe('3. Private Data Never Appears on Public Pages', () => {
    const plantedStudentSecret = 'STUDENT_SECRET_NID_199827364512999';
    const plantedSalarySecret = 'SALARY_MINOR_UNITS_8500000';
    const plantedInternalNotice = 'CONFIDENTIAL_DISCIPLINARY_MEETING_MINUTES';

    beforeEach(() => {
      // Planted internal notice (isPublic: false)
      notices.push(
        {
          id: 'n-internal',
          tenantId: tenantA,
          title: 'Internal Notice',
          body: plantedInternalNotice,
          isPublic: false,
          status: 'PUBLISHED',
          deletedAt: null,
          isPinned: false,
          publishedAt: new Date(),
          attachments: [],
        },
        {
          id: 'n-public',
          tenantId: tenantA,
          title: 'Annual Sports Day Notice',
          body: '<p>All parents are invited to the sports day.</p>',
          isPublic: true,
          status: 'PUBLISHED',
          deletedAt: null,
          isPinned: true,
          publishedAt: new Date(),
          attachments: [],
        },
      );

      // Staff profile with planted salary/private phone in non-public fields
      staffProfiles.push(
        {
          id: 'staff-1',
          tenantId: tenantA,
          name: 'Professor Rahman',
          designation: 'Principal',
          department: 'Science',
          photoUrl: 'https://cdn.school.edu/rahman.jpg',
          bio: 'Ph.D. in Physics',
          isPublic: true,
          status: CmsContentStatus.PUBLISHED,
          deletedAt: null,
          privateSalary: plantedSalarySecret,
          privateNid: plantedStudentSecret,
        },
        {
          id: 'staff-hidden',
          tenantId: tenantA,
          name: 'Security Officer Khan',
          designation: 'Guard',
          isPublic: false,
          status: CmsContentStatus.PUBLISHED,
          deletedAt: null,
        },
      );
    });

    it('scans public notices response and verifies zero leaked internal notices or secret strings', async () => {
      const publicNotices = await publicService.listPublicNotices(tenantA);
      const serialized = JSON.stringify(publicNotices);

      expect(serialized).not.toContain(plantedInternalNotice);
      expect(serialized).toContain('Annual Sports Day Notice');
      expect(publicNotices.length).toBe(1);
    });

    it('scans staff directory response and verifies only name/designation/photo/bio are exposed', async () => {
      const publicStaff = await publicService.listPublicStaff(tenantA);
      const serialized = JSON.stringify(publicStaff);

      expect(serialized).not.toContain(plantedSalarySecret);
      expect(serialized).not.toContain(plantedStudentSecret);
      expect(serialized).not.toContain('Security Officer Khan'); // Hidden staff excluded

      expect(publicStaff.length).toBe(1);
      const member = publicStaff[0]!;
      expect(member.name).toBe('Professor Rahman');
      expect(member.designation).toBe('Principal');
      expect((member as any).privateSalary).toBeUndefined();
      expect((member as any).privateNid).toBeUndefined();
    });
  });

  describe('4. Custom Domain Verification & Security', () => {
    it('refuses unverified custom domains on public resolver', async () => {
      // Register custom domain in PENDING state
      await domainService.registerDomain(tenantA, 'custom-unverified.com');

      await expect(publicService.resolveTenantIdFromHost('custom-unverified.com')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('activates and serves content only after DNS TXT record verification succeeds', async () => {
      const domainRecord = await domainService.registerDomain(tenantA, 'idealcollege.edu.bd');
      const expectedToken = domainRecord.verificationToken;

      // Verification with matching TXT record
      const verified = await domainService.verifyDomainDns(
        tenantA,
        domainRecord.id,
        `v=spf1 include:_spf.google.com ~all ${expectedToken}`,
      );

      expect(verified.verificationStatus).toBe(CustomDomainStatus.VERIFIED);
      expect(verified.isActive).toBe(true);

      // Now host resolution succeeds!
      const resolvedTenantId = await publicService.resolveTenantIdFromHost('idealcollege.edu.bd');
      expect(resolvedTenantId).toBe(tenantA);
    });

    it('marks domain as FAILED and refuses service if DNS TXT token does not match', async () => {
      const domainRecord = await domainService.registerDomain(tenantA, 'failed-school.edu.bd');

      await expect(
        domainService.verifyDomainDns(
          tenantA,
          domainRecord.id,
          'v=spf1 include:_spf.google.com ~all WRONG_TOKEN',
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(publicService.resolveTenantIdFromHost('failed-school.edu.bd')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('5. Host Routing & Cross-Tenant Isolation', () => {
    beforeEach(async () => {
      // Tenant A page
      await pageService.createPage(tenantA, authorId, {
        slug: 'campus-tour',
        title: 'Tenant A Campus Tour',
        content: '<p>Welcome to Tenant A campus.</p>',
        status: CmsContentStatus.PUBLISHED,
      });

      // Tenant B page
      await pageService.createPage(tenantB, authorId, {
        slug: 'madrasa-rules',
        title: 'Tenant B Rules',
        content: '<p>Welcome to Tenant B rules.</p>',
        status: CmsContentStatus.PUBLISHED,
      });
    });

    it('never serves Tenant A content on Tenant B host', async () => {
      const hostA = 'dhaka-ideal.softdhara.com';
      const resolvedTenantA = await publicService.resolveTenantIdFromHost(hostA);
      expect(resolvedTenantA).toBe(tenantA);

      const hostB = 'ctg-model.softdhara.com';
      const resolvedTenantB = await publicService.resolveTenantIdFromHost(hostB);
      expect(resolvedTenantB).toBe(tenantB);

      // Requesting Tenant A's slug under Tenant B's tenant context throws NotFoundException
      await expect(
        publicService.getPublicPageBySlug(resolvedTenantB, 'campus-tour'),
      ).rejects.toThrow(NotFoundException);

      // Requesting Tenant B's slug under Tenant A's tenant context throws NotFoundException
      await expect(
        publicService.getPublicPageBySlug(resolvedTenantA, 'madrasa-rules'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('6. Cache Invalidation on Unpublish', () => {
    it('invalidates cache immediately when a page is unpublished or archived', async () => {
      const page = await pageService.createPage(tenantA, authorId, {
        slug: 'sports-schedule',
        title: 'Sports Schedule',
        content: '<p>Cricket tournament schedule.</p>',
        status: CmsContentStatus.PUBLISHED,
      });

      // First query: populates cache
      const cachedResult = await publicService.getPublicPageBySlug(tenantA, 'sports-schedule');
      expect(cachedResult.title).toBe('Sports Schedule');

      // Verify it is cached in cacheService
      const inCache = cacheService.get(tenantA, 'page:sports-schedule');
      expect(inCache).not.toBeNull();

      // Now unpublish the page (set status to ARCHIVED)
      await pageService.publishPage(tenantA, page.id, approverId, {
        status: CmsContentStatus.ARCHIVED,
      });

      // Cache should be completely cleared for tenantA
      const afterUnpublishCache = cacheService.get(tenantA, 'page:sports-schedule');
      expect(afterUnpublishCache).toBeNull();

      // Subsequent query must hit the DB and throw NotFoundException
      await expect(publicService.getPublicPageBySlug(tenantA, 'sports-schedule')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('soft-deletes pages and prevents cross-tenant deletion', async () => {
      const page = await pageService.createPage(tenantA, authorId, {
        slug: 'temp-notice-page',
        title: 'Temporary Page',
        content: '<p>To be removed.</p>',
        status: CmsContentStatus.PUBLISHED,
      });

      await expect(pageService.deletePage(tenantB, page.id)).rejects.toThrow(NotFoundException);

      await pageService.deletePage(tenantA, page.id);
      await expect(publicService.getPublicPageBySlug(tenantA, 'temp-notice-page')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
