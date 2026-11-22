import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type {
  CreateCannedReplyDto,
  UpdateCannedReplyDto,
} from '../dto/canned-reply.dto.js';

@Injectable()
export class CannedRepliesService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Lists active canned replies, optionally filtered by category.
   */
  async listCannedReplies(category?: string) {
    return this.tenantDb.runPlatform(
      { reason: 'List active support canned replies', actorId: 'system' },
      async (tx) => {
        return tx.supportCannedReply.findMany({
          where: {
            isActive: true,
            ...(category ? { category } : {}),
          },
          orderBy: { title: 'asc' },
        });
      },
    );
  }

  /**
   * Creates a new canned reply.
   */
  async createCannedReply(dto: CreateCannedReplyDto, actorId: string) {
    return this.tenantDb.runPlatform(
      { reason: 'Create platform support canned reply', actorId },
      async (tx) => {
        return tx.supportCannedReply.create({
          data: {
            title: dto.title,
            content: dto.content,
            category: dto.category ?? null,
            isActive: dto.isActive ?? true,
          },
        });
      },
    );
  }

  /**
   * Updates an existing canned reply.
   */
  async updateCannedReply(id: string, dto: UpdateCannedReplyDto, actorId: string) {
    return this.tenantDb.runPlatform(
      { reason: 'Update platform support canned reply', actorId },
      async (tx) => {
        const existing = await tx.supportCannedReply.findUnique({
          where: { id },
        });

        if (!existing) {
          throw new NotFoundException(`Canned reply '${id}' not found`);
        }

        return tx.supportCannedReply.update({
          where: { id },
          data: {
            ...(dto.title !== undefined ? { title: dto.title } : {}),
            ...(dto.content !== undefined ? { content: dto.content } : {}),
            ...(dto.category !== undefined ? { category: dto.category } : {}),
            ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
            updatedAt: new Date(),
          },
        });
      },
    );
  }

  /**
   * Deletes a canned reply.
   */
  async deleteCannedReply(id: string, actorId: string) {
    return this.tenantDb.runPlatform(
      { reason: 'Delete platform support canned reply', actorId },
      async (tx) => {
        const existing = await tx.supportCannedReply.findUnique({
          where: { id },
        });

        if (!existing) {
          throw new NotFoundException(`Canned reply '${id}' not found`);
        }

        return tx.supportCannedReply.delete({
          where: { id },
        });
      },
    );
  }
}
