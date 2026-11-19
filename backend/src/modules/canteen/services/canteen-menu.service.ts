import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { CreateMenuItemDto, UpdateMenuItemDto } from '../dto/menu-item.dto.js';
import type { CanteenItemCategory } from '../canteen.types.js';

@Injectable()
export class CanteenMenuService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  async createMenuItem(
    tenantId: string,
    dto: CreateMenuItemDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.canteenMenuItem.findUnique({
        where: { tenantId_code: { tenantId, code: dto.code } },
      });
      if (existing) {
        throw new BadRequestException(`Menu item code "${dto.code}" already exists.`);
      }

      const item = await tx.canteenMenuItem.create({
        data: {
          tenantId,
          code: dto.code,
          name: dto.name,
          nameBn: dto.nameBn,
          category: dto.category ?? 'SNACK',
          priceMinorUnits: BigInt(dto.priceMinorUnits),
          costMinorUnits: dto.costMinorUnits ? BigInt(dto.costMinorUnits) : 0n,
          allergens: dto.allergens
            ? (dto.allergens as unknown as Prisma.InputJsonValue)
            : Prisma.DbNull,
          isVegetarian: dto.isVegetarian ?? false,
          isAvailable: dto.isAvailable ?? true,
          inventoryItemId: dto.inventoryItemId,
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'canteen.menu_item.created',
        entityType: 'CanteenMenuItem',
        entityId: item.id,
        details: { code: item.code, name: item.name, price: dto.priceMinorUnits },
      });

      return item;
    });
  }

  async updateMenuItem(
    tenantId: string,
    id: string,
    dto: UpdateMenuItemDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const item = await tx.canteenMenuItem.findUnique({
        where: { tenantId_id: { tenantId, id } },
      });
      if (!item) {
        throw new NotFoundException('Menu item not found');
      }

      const updated = await tx.canteenMenuItem.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          ...(dto.name ? { name: dto.name } : {}),
          ...(dto.nameBn !== undefined ? { nameBn: dto.nameBn } : {}),
          ...(dto.category ? { category: dto.category } : {}),
          ...(dto.priceMinorUnits !== undefined
            ? { priceMinorUnits: BigInt(dto.priceMinorUnits) }
            : {}),
          ...(dto.costMinorUnits !== undefined
            ? { costMinorUnits: BigInt(dto.costMinorUnits) }
            : {}),
          ...(dto.allergens !== undefined
            ? { allergens: dto.allergens as unknown as Prisma.InputJsonValue }
            : {}),
          ...(dto.isVegetarian !== undefined ? { isVegetarian: dto.isVegetarian } : {}),
          ...(dto.isAvailable !== undefined ? { isAvailable: dto.isAvailable } : {}),
          ...(dto.inventoryItemId !== undefined ? { inventoryItemId: dto.inventoryItemId } : {}),
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'canteen.menu_item.updated',
        entityType: 'CanteenMenuItem',
        entityId: id,
        details: dto as unknown as Record<string, unknown>,
      });

      return updated;
    });
  }

  async listMenuItems(tenantId: string, category?: CanteenItemCategory, availableOnly?: boolean) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.canteenMenuItem.findMany({
        where: {
          tenantId,
          ...(category ? { category } : {}),
          ...(availableOnly ? { isAvailable: true } : {}),
        },
        orderBy: { name: 'asc' },
      });
    });
  }

  async getMenuItem(tenantId: string, id: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const item = await tx.canteenMenuItem.findUnique({
        where: { tenantId_id: { tenantId, id } },
      });
      if (!item) {
        throw new NotFoundException('Menu item not found');
      }
      return item;
    });
  }
}
