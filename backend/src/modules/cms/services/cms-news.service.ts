import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { CmsContentStatus } from '../cms.types.js';
import type { CreateNewsDto, PublishNewsDto, UpdateNewsDto } from '../dto/news.dto.js';
import { sanitizeCmsRichText } from '../utils/html-sanitizer.js';
import { CmsCacheService } from './cms-cache.service.js';

@Injectable()
export class CmsNewsService {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(CmsCacheService) private readonly cacheService: CmsCacheService,
  ) {}

  async createNews(tenantId: string, authorId: string, dto: CreateNewsDto) {
    const sanitizedContent = sanitizeCmsRichText(dto.content);
    const sanitizedSummary = sanitizeCmsRichText(dto.summary);

    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.cmsNews.findFirst({
        where: { tenantId, slug: dto.slug, deletedAt: null },
      });

      if (existing) {
        throw new ConflictException(`News with slug '${dto.slug}' already exists`);
      }

      const scheduledDate = dto.scheduledAt ? new Date(dto.scheduledAt) : null;
      const initialStatus = dto.status ?? CmsContentStatus.DRAFT;
      const publishedDate = initialStatus === CmsContentStatus.PUBLISHED ? new Date() : null;

      const news = await tx.cmsNews.create({
        data: {
          tenantId,
          slug: dto.slug,
          title: dto.title,
          titleBn: dto.titleBn ?? null,
          summary: sanitizedSummary,
          content: sanitizedContent,
          featuredImage: dto.featuredImage ?? null,
          category: dto.category ?? 'GENERAL',
          status: initialStatus,
          scheduledAt: scheduledDate,
          publishedAt: publishedDate,
          authorId,
          seoTitle: dto.seoTitle ?? null,
          seoDescription: dto.seoDescription ?? null,
        },
      });

      this.cacheService.invalidate(tenantId);
      return news;
    });
  }

  async updateNews(tenantId: string, newsId: string, dto: UpdateNewsDto) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const news = await tx.cmsNews.findFirst({
        where: { id: newsId, tenantId, deletedAt: null },
      });

      if (!news) {
        throw new NotFoundException('News article not found');
      }

      const updated = await tx.cmsNews.update({
        where: { tenantId_id: { tenantId, id: newsId } },
        data: {
          title: dto.title ?? news.title,
          titleBn: dto.titleBn !== undefined ? dto.titleBn : news.titleBn,
          summary: dto.summary !== undefined ? sanitizeCmsRichText(dto.summary) : news.summary,
          content: dto.content !== undefined ? sanitizeCmsRichText(dto.content) : news.content,
          featuredImage: dto.featuredImage !== undefined ? dto.featuredImage : news.featuredImage,
          category: dto.category ?? news.category,
          scheduledAt:
            dto.scheduledAt !== undefined
              ? dto.scheduledAt
                ? new Date(dto.scheduledAt)
                : null
              : news.scheduledAt,
          seoTitle: dto.seoTitle !== undefined ? dto.seoTitle : news.seoTitle,
          seoDescription:
            dto.seoDescription !== undefined ? dto.seoDescription : news.seoDescription,
        },
      });

      this.cacheService.invalidate(tenantId);
      return updated;
    });
  }

  async publishNews(tenantId: string, newsId: string, approverId: string, dto: PublishNewsDto) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const news = await tx.cmsNews.findFirst({
        where: { id: newsId, tenantId, deletedAt: null },
      });

      if (!news) {
        throw new NotFoundException('News article not found');
      }

      const now = new Date();
      const scheduledDate = dto.scheduledAt ? new Date(dto.scheduledAt) : news.scheduledAt;

      let publishedDate = news.publishedAt;
      if (dto.status === CmsContentStatus.PUBLISHED && !publishedDate) {
        publishedDate = now;
      }

      const updated = await tx.cmsNews.update({
        where: { tenantId_id: { tenantId, id: newsId } },
        data: {
          status: dto.status,
          scheduledAt: scheduledDate,
          publishedAt: dto.status === CmsContentStatus.PUBLISHED ? publishedDate : null,
          approvedById: approverId,
          approvedAt: now,
          rejectionReason: dto.rejectionReason ?? null,
        },
      });

      this.cacheService.invalidate(tenantId);
      return updated;
    });
  }

  async incrementViewCount(tenantId: string, newsId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.cmsNews.update({
        where: { tenantId_id: { tenantId, id: newsId } },
        data: { viewCount: { increment: 1 } },
      });
    });
  }

  async listNews(tenantId: string, category?: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.cmsNews.findMany({
        where: {
          tenantId,
          deletedAt: null,
          ...(category ? { category } : {}),
        },
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
      });
    });
  }

  async deleteNews(tenantId: string, newsId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.cmsNews.findFirst({
        where: { id: newsId, tenantId, deletedAt: null },
      });
      if (!existing) {
        throw new NotFoundException('News article not found');
      }
      const deleted = await tx.cmsNews.update({
        where: { tenantId_id: { tenantId, id: newsId } },
        data: { deletedAt: new Date(), status: CmsContentStatus.ARCHIVED },
      });
      this.cacheService.invalidate(tenantId);
      return deleted;
    });
  }
}
