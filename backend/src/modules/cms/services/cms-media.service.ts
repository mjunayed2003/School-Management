import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { CmsContentStatus, CmsMediaType } from '../cms.types.js';
import type { CreateGalleryAlbumDto, CreateGalleryItemDto } from '../dto/gallery.dto.js';
import { processAndSaveImageVariants } from '../utils/image-processor.js';
import { CmsCacheService } from './cms-cache.service.js';

@Injectable()
export class CmsMediaService {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(CmsCacheService) private readonly cacheService: CmsCacheService,
  ) {}

  /**
   * Re-encodes uploaded images into WebP format with thumbnail, medium, and large variants.
   */
  async uploadMedia(buffer: Buffer, tenantId: string, category: string) {
    const variants = await processAndSaveImageVariants(buffer, tenantId, category);
    return variants;
  }

  async createAlbum(tenantId: string, dto: CreateGalleryAlbumDto) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const album = await tx.cmsGalleryAlbum.create({
        data: {
          tenantId,
          title: dto.title,
          titleBn: dto.titleBn ?? null,
          description: dto.description ?? null,
          coverImage: dto.coverImage ?? null,
          status: dto.status ?? CmsContentStatus.PUBLISHED,
          orderIndex: dto.orderIndex ?? 0,
          publishedAt: dto.status === CmsContentStatus.PUBLISHED ? new Date() : null,
        },
      });

      this.cacheService.invalidate(tenantId);
      return album;
    });
  }

  async addGalleryItem(tenantId: string, dto: CreateGalleryItemDto) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const album = await tx.cmsGalleryAlbum.findFirst({
        where: { id: dto.albumId, tenantId, deletedAt: null },
      });

      if (!album) {
        throw new NotFoundException('Gallery album not found');
      }

      const item = await tx.cmsGalleryItem.create({
        data: {
          tenantId,
          albumId: dto.albumId,
          caption: dto.caption ?? null,
          captionBn: dto.captionBn ?? null,
          mediaUrl: dto.mediaUrl,
          thumbnailUrl: dto.thumbnailUrl ?? null,
          mediaType: dto.mediaType ?? CmsMediaType.IMAGE,
          orderIndex: dto.orderIndex ?? 0,
        },
      });

      this.cacheService.invalidate(tenantId);
      return item;
    });
  }

  async listAlbums(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.cmsGalleryAlbum.findMany({
        where: { tenantId, deletedAt: null },
        include: {
          items: {
            where: { deletedAt: null },
            orderBy: { orderIndex: 'asc' },
          },
        },
        orderBy: [{ orderIndex: 'asc' }, { createdAt: 'desc' }],
      });
    });
  }

  async deleteAlbum(tenantId: string, albumId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.cmsGalleryAlbum.findFirst({
        where: { id: albumId, tenantId, deletedAt: null },
      });
      if (!existing) {
        throw new NotFoundException('Gallery album not found');
      }
      const deleted = await tx.cmsGalleryAlbum.update({
        where: { tenantId_id: { tenantId, id: albumId } },
        data: { deletedAt: new Date(), status: CmsContentStatus.ARCHIVED },
      });
      this.cacheService.invalidate(tenantId);
      return deleted;
    });
  }

  async deleteGalleryItem(tenantId: string, itemId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.cmsGalleryItem.findFirst({
        where: { id: itemId, tenantId, deletedAt: null },
      });
      if (!existing) {
        throw new NotFoundException('Gallery item not found');
      }
      const deleted = await tx.cmsGalleryItem.update({
        where: { tenantId_id: { tenantId, id: itemId } },
        data: { deletedAt: new Date() },
      });
      this.cacheService.invalidate(tenantId);
      return deleted;
    });
  }
}
