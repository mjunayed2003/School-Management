import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { CmsContentStatus } from '../cms.types.js';
import type { CreatePageDto, PublishPageDto, UpdatePageDto } from '../dto/page.dto.js';
import { sanitizeCmsRichText } from '../utils/html-sanitizer.js';
import { CmsCacheService } from './cms-cache.service.js';

@Injectable()
export class CmsPageService {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(CmsCacheService) private readonly cacheService: CmsCacheService,
  ) {}

  /**
   * Creates a new CMS page in DRAFT status and records its first version snapshot.
   */
  async createPage(tenantId: string, authorId: string, dto: CreatePageDto) {
    const sanitizedContent = sanitizeCmsRichText(dto.content);

    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.cmsPage.findFirst({
        where: { tenantId, slug: dto.slug, deletedAt: null },
      });

      if (existing) {
        throw new ConflictException(`A page with slug '${dto.slug}' already exists`);
      }

      const scheduledDate = dto.scheduledAt ? new Date(dto.scheduledAt) : null;
      const initialStatus = dto.status ?? CmsContentStatus.DRAFT;
      const publishedDate = initialStatus === CmsContentStatus.PUBLISHED ? new Date() : null;

      const page = await tx.cmsPage.create({
        data: {
          tenantId,
          slug: dto.slug,
          title: dto.title,
          titleBn: dto.titleBn ?? null,
          content: sanitizedContent,
          excerpt: dto.excerpt ?? null,
          featuredImage: dto.featuredImage ?? null,
          status: initialStatus,
          scheduledAt: scheduledDate,
          publishedAt: publishedDate,
          authorId,
          seoTitle: dto.seoTitle ?? null,
          seoDescription: dto.seoDescription ?? null,
          seoKeywords: dto.seoKeywords ?? [],
          orderIndex: dto.orderIndex ?? 0,
          isNavMenu: dto.isNavMenu ?? true,
          version: 1,
        },
      });

      // Version 1 snapshot
      await tx.cmsPageVersion.create({
        data: {
          tenantId,
          pageId: page.id,
          versionNumber: 1,
          title: page.title,
          titleBn: page.titleBn,
          content: page.content,
          excerpt: page.excerpt,
          authorId,
          changeSummary: 'Initial creation',
        },
      });

      this.cacheService.invalidate(tenantId);
      return page;
    });
  }

  /**
   * Updates an existing CMS page, increments version, and records an immutable version history snapshot.
   */
  async updatePage(tenantId: string, pageId: string, authorId: string, dto: UpdatePageDto) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const page = await tx.cmsPage.findFirst({
        where: { id: pageId, tenantId, deletedAt: null },
      });

      if (!page) {
        throw new NotFoundException('CMS page not found');
      }

      const newContent =
        dto.content !== undefined ? sanitizeCmsRichText(dto.content) : page.content;
      const nextVersionNumber = page.version + 1;

      const updatedPage = await tx.cmsPage.update({
        where: { tenantId_id: { tenantId, id: pageId } },
        data: {
          title: dto.title ?? page.title,
          titleBn: dto.titleBn !== undefined ? dto.titleBn : page.titleBn,
          content: newContent,
          excerpt: dto.excerpt !== undefined ? dto.excerpt : page.excerpt,
          featuredImage: dto.featuredImage !== undefined ? dto.featuredImage : page.featuredImage,
          scheduledAt:
            dto.scheduledAt !== undefined
              ? dto.scheduledAt
                ? new Date(dto.scheduledAt)
                : null
              : page.scheduledAt,
          seoTitle: dto.seoTitle !== undefined ? dto.seoTitle : page.seoTitle,
          seoDescription:
            dto.seoDescription !== undefined ? dto.seoDescription : page.seoDescription,
          seoKeywords: dto.seoKeywords ?? page.seoKeywords,
          orderIndex: dto.orderIndex ?? page.orderIndex,
          isNavMenu: dto.isNavMenu ?? page.isNavMenu,
          version: nextVersionNumber,
        },
      });

      // Record version history snapshot
      await tx.cmsPageVersion.create({
        data: {
          tenantId,
          pageId: page.id,
          versionNumber: nextVersionNumber,
          title: updatedPage.title,
          titleBn: updatedPage.titleBn,
          content: updatedPage.content,
          excerpt: updatedPage.excerpt,
          authorId,
          changeSummary: dto.changeSummary ?? `Updated version ${nextVersionNumber}`,
        },
      });

      this.cacheService.invalidate(tenantId);
      return updatedPage;
    });
  }

  /**
   * Draft and publish workflow: Approve, publish, schedule, or reject page.
   */
  async publishPage(tenantId: string, pageId: string, approverId: string, dto: PublishPageDto) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const page = await tx.cmsPage.findFirst({
        where: { id: pageId, tenantId, deletedAt: null },
      });

      if (!page) {
        throw new NotFoundException('CMS page not found');
      }

      const now = new Date();
      const scheduledDate = dto.scheduledAt ? new Date(dto.scheduledAt) : page.scheduledAt;

      let publishedDate = page.publishedAt;
      if (dto.status === CmsContentStatus.PUBLISHED && !publishedDate) {
        publishedDate = now;
      }

      const updated = await tx.cmsPage.update({
        where: { tenantId_id: { tenantId, id: pageId } },
        data: {
          status: dto.status,
          scheduledAt: scheduledDate,
          publishedAt: dto.status === CmsContentStatus.PUBLISHED ? publishedDate : null,
          approvedById: approverId,
          approvedAt: now,
          rejectionReason: dto.rejectionReason ?? null,
        },
      });

      // Cache invalidation on publish / unpublish
      this.cacheService.invalidate(tenantId);
      return updated;
    });
  }

  /**
   * Retrieves page version history for audit and rollback.
   */
  async getPageVersions(tenantId: string, pageId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.cmsPageVersion.findMany({
        where: { tenantId, pageId },
        orderBy: { versionNumber: 'desc' },
      });
    });
  }

  /**
   * Retrieves single page by ID.
   */
  async getPageById(tenantId: string, pageId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const page = await tx.cmsPage.findFirst({
        where: { id: pageId, tenantId, deletedAt: null },
        include: { versions: { orderBy: { versionNumber: 'desc' }, take: 5 } },
      });
      if (!page) throw new NotFoundException('Page not found');
      return page;
    });
  }

  /**
   * Lists all pages for staff management.
   */
  async listPages(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.cmsPage.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: [{ orderIndex: 'asc' }, { createdAt: 'desc' }],
      });
    });
  }

  /**
   * Soft-deletes a CMS page and invalidates tenant cache.
   */
  async deletePage(tenantId: string, pageId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.cmsPage.findFirst({
        where: { id: pageId, tenantId, deletedAt: null },
      });
      if (!existing) {
        throw new NotFoundException('CMS page not found');
      }
      const deleted = await tx.cmsPage.update({
        where: { tenantId_id: { tenantId, id: pageId } },
        data: { deletedAt: new Date(), status: CmsContentStatus.ARCHIVED },
      });
      this.cacheService.invalidate(tenantId);
      return deleted;
    });
  }
}
