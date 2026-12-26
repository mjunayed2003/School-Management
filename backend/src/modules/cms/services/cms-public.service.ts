import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import {
  DEFAULT_ALLOWED_BASE_DOMAINS,
  TenantResolverService,
} from '../../../core/tenancy/tenant-resolver.service.js';
import {
  CmsContentStatus,
  type PublicAdmissionDetails,
  type PublicGalleryAlbumItem,
  type PublicNewsItem,
  type PublicNoticeItem,
  type PublicPageDetail,
  type PublicSiteMetadata,
  type PublicStaffItem,
} from '../cms.types.js';
import { CmsCacheService } from './cms-cache.service.js';
import { CmsDomainService } from './cms-domain.service.js';
import { CmsSiteConfigService } from './cms-site-config.service.js';

@Injectable()
export class CmsPublicService {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(TenantResolverService) private readonly tenantResolver: TenantResolverService,
    @Inject(CmsDomainService) private readonly domainService: CmsDomainService,
    @Inject(CmsCacheService) private readonly cacheService: CmsCacheService,
    @Optional()
    @Inject(CmsSiteConfigService)
    private readonly siteConfigService?: CmsSiteConfigService,
  ) {}

  /**
   * Resolves tenant ID strictly from verified Host (subdomain or verified custom domain).
   * Throws BadRequestException if host is unverified or unknown.
   */
  async resolveTenantIdFromHost(hostHeader?: string): Promise<string> {
    if (!hostHeader) {
      throw new BadRequestException('Host header is required for public tenant resolution');
    }

    const cleanHost = hostHeader.split(':')[0]?.toLowerCase().trim() ?? '';
    if (!cleanHost) {
      throw new BadRequestException('Invalid Host header');
    }

    // 1. Check if cleanHost is a subdomain of an allowed base domain
    const isBaseDomainMatch =
      typeof this.tenantResolver.isAllowedBaseDomain === 'function'
        ? this.tenantResolver.isAllowedBaseDomain(cleanHost)
        : DEFAULT_ALLOWED_BASE_DOMAINS.some(
            (base) => cleanHost === base || cleanHost.endsWith(`.${base}`),
          );

    if (isBaseDomainMatch) {
      const slugOrSubdomain = this.tenantResolver.resolveSlugFromHost(cleanHost);
      if (!slugOrSubdomain) {
        throw new BadRequestException(
          `Pre-login tenant resolution rejected: Root apex domain '${cleanHost}' has no tenant context`,
        );
      }

      const tenantId = await this.tenantDb.runPlatform(
        {
          reason: `Resolve tenant by subdomain '${slugOrSubdomain}'`,
          actorId: 'cms-public-resolver',
        },
        async (tx) => {
          const tenant = await tx.tenant.findFirst({
            where: {
              OR: [{ subdomain: slugOrSubdomain }, { slug: slugOrSubdomain }],
              deletedAt: null,
            },
            select: { id: true },
          });
          return tenant ? tenant.id : null;
        },
      );

      if (!tenantId) {
        throw new NotFoundException(`Tenant with subdomain '${slugOrSubdomain}' not found`);
      }

      return tenantId;
    }

    // 2. Custom Domain Resolution: Must be verified and active!
    const customTenantId = await this.domainService.resolveTenantByCustomDomain(cleanHost);
    if (!customTenantId) {
      throw new BadRequestException(
        `Host '${cleanHost}' is unverified or unrecognized. Custom domains must be verified via DNS TXT record.`,
      );
    }

    return customTenantId;
  }

  /**
   * Returns public site metadata, navigation structure, branding, and contact.
   */
  async getPublicSiteMetadata(tenantId: string): Promise<PublicSiteMetadata> {
    const cacheKey = 'site:metadata';
    const cached = this.cacheService.get<PublicSiteMetadata>(tenantId, cacheKey);
    if (cached) return cached;

    const result = await this.tenantDb.run(tenantId, async (tx) => {
      const tenant = await tx.tenant.findUnique({
        where: { id: tenantId },
        select: {
          id: true,
          name: true,
          nameBn: true,
          nameEn: true,
          subdomain: true,
          type: true,
          institutionType: true,
        },
      });

      if (!tenant) throw new NotFoundException('Tenant not found');

      const branding = await tx.tenantBranding.findFirst({
        where: { tenantId, deletedAt: null },
      });

      const contact = await tx.cmsContactInfo.findFirst({
        where: { tenantId },
      });

      const navPages = await tx.cmsPage.findMany({
        where: {
          tenantId,
          status: CmsContentStatus.PUBLISHED,
          isNavMenu: true,
          deletedAt: null,
          OR: [{ scheduledAt: null }, { scheduledAt: { lte: new Date() } }],
        },
        select: {
          slug: true,
          title: true,
          titleBn: true,
          orderIndex: true,
        },
        orderBy: { orderIndex: 'asc' },
      });

      const admission = await tx.cmsAdmissionInfo.findFirst({
        where: { tenantId, status: CmsContentStatus.PUBLISHED, deletedAt: null },
        select: { isAdmissionOpen: true },
      });

      const rawSiteConfig = tx.cmsSiteConfig?.findFirst
        ? await tx.cmsSiteConfig.findFirst({
            where: { tenantId },
          })
        : null;

      const configBuilder =
        this.siteConfigService ?? new CmsSiteConfigService(this.tenantDb, this.cacheService);
      const siteConfig = configBuilder.buildSiteConfigPayload(
        rawSiteConfig,
        tenant.institutionType,
      );

      return {
        tenantId: tenant.id,
        name: tenant.name || tenant.nameEn || tenant.nameBn,
        nameBn: tenant.nameBn,
        nameEn: tenant.nameEn,
        nameAr: branding?.institutionNameAr ?? null,
        subdomain: tenant.subdomain,
        institutionType: tenant.institutionType,
        logoUrl: branding?.logoPath
          ? `/branding/assets/${encodeURIComponent(branding.logoPath)}`
          : null,
        faviconUrl: branding?.faviconPath
          ? `/branding/assets/${encodeURIComponent(branding.faviconPath)}`
          : null,
        primaryColor: siteConfig.primaryColor || branding?.primaryColor || '#2E7D32',
        secondaryColor: branding?.secondaryColor ?? '#F3F4F6',
        siteConfig,
        contact: contact
          ? {
              phone: contact.phone,
              email: contact.email,
              address: contact.address,
              addressBn: contact.addressBn,
              officeHours: contact.officeHours,
              mapEmbedUrl: contact.mapEmbedUrl,
              socialLinks: contact.socialLinks as Record<string, unknown> | null,
            }
          : null,
        navigationPages: navPages,
        isAdmissionOpen: admission?.isAdmissionOpen ?? false,
      };
    });

    this.cacheService.set(tenantId, cacheKey, result, 300);
    return result;
  }

  /**
   * Retrieves a published CMS page by slug.
   * Unpublished drafts or future-scheduled pages throw NotFoundException.
   */
  async getPublicPageBySlug(tenantId: string, slug: string): Promise<PublicPageDetail> {
    const cacheKey = `page:${slug}`;
    const cached = this.cacheService.get<PublicPageDetail>(tenantId, cacheKey);
    if (cached) return cached;

    const result = await this.tenantDb.run(tenantId, async (tx) => {
      const now = new Date();
      const page = await tx.cmsPage.findFirst({
        where: {
          tenantId,
          slug,
          status: CmsContentStatus.PUBLISHED,
          deletedAt: null,
          OR: [{ scheduledAt: null }, { scheduledAt: { lte: now } }],
        },
        select: {
          slug: true,
          title: true,
          titleBn: true,
          content: true,
          excerpt: true,
          featuredImage: true,
          seoTitle: true,
          seoDescription: true,
          updatedAt: true,
        },
      });

      if (!page) {
        throw new NotFoundException(`Page '${slug}' not found or not published`);
      }

      return page;
    });

    this.cacheService.set(tenantId, cacheKey, result, 300);
    return result;
  }

  /**
   * Lists published news articles.
   */
  async listPublicNews(tenantId: string, category?: string): Promise<PublicNewsItem[]> {
    const cacheKey = `news:list:${category ?? 'all'}`;
    const cached = this.cacheService.get<PublicNewsItem[]>(tenantId, cacheKey);
    if (cached) return cached;

    const result = await this.tenantDb.run(tenantId, async (tx) => {
      const now = new Date();
      return tx.cmsNews.findMany({
        where: {
          tenantId,
          status: CmsContentStatus.PUBLISHED,
          deletedAt: null,
          ...(category ? { category } : {}),
          OR: [{ scheduledAt: null }, { scheduledAt: { lte: now } }],
        },
        select: {
          id: true,
          slug: true,
          title: true,
          titleBn: true,
          summary: true,
          featuredImage: true,
          category: true,
          publishedAt: true,
          viewCount: true,
        },
        orderBy: { publishedAt: 'desc' },
      });
    });

    this.cacheService.set(tenantId, cacheKey, result, 300);
    return result;
  }

  /**
   * Retrieves single published news article by slug.
   */
  async getPublicNewsBySlug(tenantId: string, slug: string): Promise<PublicNewsItem> {
    const cacheKey = `news:slug:${slug}`;
    const cached = this.cacheService.get<PublicNewsItem>(tenantId, cacheKey);
    if (cached) return cached;

    const result = await this.tenantDb.run(tenantId, async (tx) => {
      const now = new Date();
      const news = await tx.cmsNews.findFirst({
        where: {
          tenantId,
          slug,
          status: CmsContentStatus.PUBLISHED,
          deletedAt: null,
          OR: [{ scheduledAt: null }, { scheduledAt: { lte: now } }],
        },
        select: {
          id: true,
          slug: true,
          title: true,
          titleBn: true,
          summary: true,
          content: true,
          featuredImage: true,
          category: true,
          publishedAt: true,
          viewCount: true,
        },
      });

      if (!news) {
        throw new NotFoundException(`News article '${slug}' not found or not published`);
      }

      // Increment view count asynchronously
      await tx.cmsNews.update({
        where: { id: news.id },
        data: { viewCount: { increment: 1 } },
      });

      return news;
    });

    this.cacheService.set(tenantId, cacheKey, result, 300);
    return result;
  }

  /**
   * Lists public notices ONLY. Internal notices are strictly omitted.
   */
  async listPublicNotices(tenantId: string): Promise<PublicNoticeItem[]> {
    const cacheKey = 'notices:public';
    const cached = this.cacheService.get<PublicNoticeItem[]>(tenantId, cacheKey);
    if (cached) return cached;

    const result = await this.tenantDb.run(tenantId, async (tx) => {
      const notices = await tx.notice.findMany({
        where: {
          tenantId,
          isPublic: true,
          status: 'PUBLISHED',
          deletedAt: null,
        },
        select: {
          id: true,
          title: true,
          body: true,
          isRichText: true,
          publishedAt: true,
          isPinned: true,
          attachments: {
            select: {
              fileName: true,
              fileSize: true,
              mimeType: true,
              storageKey: true,
            },
          },
        },
        orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
      });

      return notices;
    });

    this.cacheService.set(tenantId, cacheKey, result, 300);
    return result;
  }

  /**
   * Lists published gallery albums and their items.
   */
  async listPublicGallery(tenantId: string): Promise<PublicGalleryAlbumItem[]> {
    const cacheKey = 'gallery:albums';
    const cached = this.cacheService.get<PublicGalleryAlbumItem[]>(tenantId, cacheKey);
    if (cached) return cached;

    const result = await this.tenantDb.run(tenantId, async (tx) => {
      const albums = await tx.cmsGalleryAlbum.findMany({
        where: {
          tenantId,
          status: CmsContentStatus.PUBLISHED,
          deletedAt: null,
        },
        select: {
          id: true,
          title: true,
          titleBn: true,
          description: true,
          coverImage: true,
          items: {
            where: { deletedAt: null },
            select: {
              id: true,
              caption: true,
              captionBn: true,
              mediaUrl: true,
              thumbnailUrl: true,
              mediaType: true,
            },
            orderBy: { orderIndex: 'asc' },
          },
        },
        orderBy: [{ orderIndex: 'asc' }, { createdAt: 'desc' }],
      });

      return albums.map((a) => ({
        id: a.id,
        title: a.title,
        titleBn: a.titleBn,
        description: a.description,
        coverImage: a.coverImage,
        itemsCount: a.items.length,
        items: a.items,
      }));
    });

    this.cacheService.set(tenantId, cacheKey, result, 300);
    return result;
  }

  /**
   * Lists public staff directory.
   * GUARANTEE: Returns ONLY name, designation, department, photo, bio.
   * NEVER returns phone numbers, emails, NIDs, or salary information!
   */
  async listPublicStaff(tenantId: string): Promise<PublicStaffItem[]> {
    const cacheKey = 'staff:public';
    const cached = this.cacheService.get<PublicStaffItem[]>(tenantId, cacheKey);
    if (cached) return cached;

    const result = await this.tenantDb.run(tenantId, async (tx) => {
      return tx.cmsStaffProfile.findMany({
        where: {
          tenantId,
          isPublic: true,
          status: CmsContentStatus.PUBLISHED,
          deletedAt: null,
        },
        select: {
          id: true,
          name: true,
          nameBn: true,
          designation: true,
          designationBn: true,
          department: true,
          photoUrl: true,
          bio: true,
        },
        orderBy: [{ orderIndex: 'asc' }, { name: 'asc' }],
      });
    });

    this.cacheService.set(tenantId, cacheKey, result, 300);
    return result;
  }

  /**
   * Retrieves public admission guidelines, criteria, and link to admission form.
   */
  async getPublicAdmissionInfo(tenantId: string): Promise<PublicAdmissionDetails> {
    const cacheKey = 'admission:public';
    const cached = this.cacheService.get<PublicAdmissionDetails>(tenantId, cacheKey);
    if (cached) return cached;

    const result = await this.tenantDb.run(tenantId, async (tx) => {
      const admission = await tx.cmsAdmissionInfo.findFirst({
        where: {
          tenantId,
          status: CmsContentStatus.PUBLISHED,
          deletedAt: null,
        },
        select: {
          academicSession: true,
          headline: true,
          headlineBn: true,
          guidelines: true,
          eligibilityCriteria: true,
          importantDates: true,
          feeStructureOverview: true,
          applyUrl: true,
          isAdmissionOpen: true,
        },
      });

      if (!admission) {
        return {
          academicSession: '2026-2027',
          headline: 'ভর্তি তথ্য ও নির্দেশিকা',
          headlineBn: 'ভর্তি তথ্য ও নির্দেশিকা',
          guidelines: '<p>বর্তমানে কোনো ভর্তি বিজ্ঞপ্তি প্রকাশিত হয়নি।</p>',
          eligibilityCriteria: '<p>বিস্তারিত তথ্যের জন্য যোগাযোগ করুন।</p>',
          importantDates: [],
          feeStructureOverview: null,
          applyUrl: '/admissions',
          isAdmissionOpen: false,
        };
      }

      return {
        academicSession: admission.academicSession,
        headline: admission.headline,
        headlineBn: admission.headlineBn,
        guidelines: admission.guidelines,
        eligibilityCriteria: admission.eligibilityCriteria,
        importantDates:
          (admission.importantDates as Array<{ event: string; date: string; note?: string }>) ?? [],
        feeStructureOverview: admission.feeStructureOverview,
        applyUrl: admission.applyUrl,
        isAdmissionOpen: admission.isAdmissionOpen,
      };
    });

    this.cacheService.set(tenantId, cacheKey, result, 300);
    return result;
  }

  /**
   * Generates standard XML sitemap for SEO crawlers.
   */
  async generateSitemapXml(tenantId: string, hostHeader: string): Promise<string> {
    const protocol = hostHeader.includes('localhost') ? 'http' : 'https';
    const baseUrl = `${protocol}://${hostHeader}`;

    return this.tenantDb.run(tenantId, async (tx) => {
      const now = new Date();
      const pages = await tx.cmsPage.findMany({
        where: {
          tenantId,
          status: CmsContentStatus.PUBLISHED,
          deletedAt: null,
          OR: [{ scheduledAt: null }, { scheduledAt: { lte: now } }],
        },
        select: { slug: true, updatedAt: true },
      });

      const newsList = await tx.cmsNews.findMany({
        where: {
          tenantId,
          status: CmsContentStatus.PUBLISHED,
          deletedAt: null,
          OR: [{ scheduledAt: null }, { scheduledAt: { lte: now } }],
        },
        select: { slug: true, updatedAt: true },
      });

      const staticUrls = [
        { loc: `${baseUrl}/`, priority: '1.0', changefreq: 'daily' },
        { loc: `${baseUrl}/news`, priority: '0.8', changefreq: 'daily' },
        { loc: `${baseUrl}/notices`, priority: '0.8', changefreq: 'daily' },
        { loc: `${baseUrl}/gallery`, priority: '0.7', changefreq: 'weekly' },
        { loc: `${baseUrl}/staff`, priority: '0.7', changefreq: 'monthly' },
        { loc: `${baseUrl}/admissions-info`, priority: '0.9', changefreq: 'weekly' },
        { loc: `${baseUrl}/contact`, priority: '0.6', changefreq: 'monthly' },
      ];

      const pageUrls = pages.map((p) => ({
        loc: `${baseUrl}/pages/${p.slug}`,
        lastmod: p.updatedAt.toISOString().split('T')[0],
        priority: '0.8',
        changefreq: 'weekly',
      }));

      const newsUrls = newsList.map((n) => ({
        loc: `${baseUrl}/news/${n.slug}`,
        lastmod: n.updatedAt.toISOString().split('T')[0],
        priority: '0.7',
        changefreq: 'monthly',
      }));

      const allUrls = [...staticUrls, ...pageUrls, ...newsUrls];

      const urlEntries = allUrls
        .map(
          (u) => `  <url>
    <loc>${u.loc}</loc>
    ${'lastmod' in u && u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`,
        )
        .join('\n');

      return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlEntries}
</urlset>`;
    });
  }
}
