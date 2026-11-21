import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { DepreciationMethod } from '@prisma/client';
import type {
  CreateAssetCategoryDto,
  UpdateAssetCategoryDto,
} from '../dto/category.dto.js';
import type { AssetCategorySummary } from '../assets.types.js';

@Injectable()
export class AssetCategoryService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  async createCategory(
    tenantId: string,
    dto: CreateAssetCategoryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<AssetCategorySummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.assetCategory.findFirst({
        where: { tenantId, code: dto.code },
      });
      if (existing) {
        throw new BadRequestException(`Asset category with code '${dto.code}' already exists`);
      }

      const category = await tx.assetCategory.create({
        data: {
          tenantId,
          code: dto.code,
          name: dto.name,
          nameBn: dto.nameBn,
          description: dto.description,
          depreciationMethod: dto.depreciationMethod as DepreciationMethod,
          defaultUsefulLifeMonths: dto.defaultUsefulLifeMonths,
          depreciationRateBasisPoints: dto.depreciationRateBasisPoints,
          depreciationExpenseAccountId: dto.depreciationExpenseAccountId,
          accumulatedDepreciationAccountId: dto.accumulatedDepreciationAccountId,
          assetAccountId: dto.assetAccountId,
          isActive: true,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ASSET_CATEGORY_CREATED',
        entityType: 'AssetCategory',
        entityId: category.id,
        newValues: { code: dto.code, name: dto.name },
      });

      return this.mapCategory(category);
    });
  }

  async updateCategory(
    tenantId: string,
    id: string,
    dto: UpdateAssetCategoryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<AssetCategorySummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.assetCategory.findFirst({
        where: { tenantId, id },
      });
      if (!existing) {
        throw new NotFoundException('Asset category not found');
      }

      const updated = await tx.assetCategory.update({
        where: { id },
        data: {
          ...(dto.name ? { name: dto.name } : {}),
          ...(dto.nameBn !== undefined ? { nameBn: dto.nameBn } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.depreciationMethod
            ? { depreciationMethod: dto.depreciationMethod as DepreciationMethod }
            : {}),
          ...(dto.defaultUsefulLifeMonths !== undefined
            ? { defaultUsefulLifeMonths: dto.defaultUsefulLifeMonths }
            : {}),
          ...(dto.depreciationRateBasisPoints !== undefined
            ? { depreciationRateBasisPoints: dto.depreciationRateBasisPoints }
            : {}),
          ...(dto.depreciationExpenseAccountId !== undefined
            ? { depreciationExpenseAccountId: dto.depreciationExpenseAccountId }
            : {}),
          ...(dto.accumulatedDepreciationAccountId !== undefined
            ? { accumulatedDepreciationAccountId: dto.accumulatedDepreciationAccountId }
            : {}),
          ...(dto.assetAccountId !== undefined ? { assetAccountId: dto.assetAccountId } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ASSET_CATEGORY_UPDATED',
        entityType: 'AssetCategory',
        entityId: id,
        oldValues: { name: existing.name, isActive: existing.isActive },
        newValues: { name: updated.name, isActive: updated.isActive },
      });

      return this.mapCategory(updated);
    });
  }

  async getCategory(tenantId: string, id: string): Promise<AssetCategorySummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const cat = await tx.assetCategory.findFirst({
        where: { tenantId, id },
      });
      if (!cat) throw new NotFoundException('Asset category not found');
      return this.mapCategory(cat);
    });
  }

  async listCategories(tenantId: string, isActive?: boolean): Promise<AssetCategorySummary[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const items = await tx.assetCategory.findMany({
        where: {
          tenantId,
          ...(isActive !== undefined ? { isActive } : {}),
        },
        orderBy: { code: 'asc' },
      });
      return items.map(this.mapCategory);
    });
  }

  private mapCategory(c: any): AssetCategorySummary {
    return {
      id: c.id,
      tenantId: c.tenantId,
      code: c.code,
      name: c.name,
      nameBn: c.nameBn,
      description: c.description,
      depreciationMethod: c.depreciationMethod,
      defaultUsefulLifeMonths: c.defaultUsefulLifeMonths,
      depreciationRateBasisPoints: c.depreciationRateBasisPoints,
      depreciationExpenseAccountId: c.depreciationExpenseAccountId,
      accumulatedDepreciationAccountId: c.accumulatedDepreciationAccountId,
      assetAccountId: c.assetAccountId,
      isActive: c.isActive,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    };
  }
}
