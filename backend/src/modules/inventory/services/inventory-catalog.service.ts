import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { CreateStoreDto, UpdateStoreDto } from '../dto/store.dto.js';
import type { CreateInventoryItemDto, UpdateInventoryItemDto } from '../dto/item.dto.js';
import type { InventoryItemCategory, LowStockAlertItem } from '../inventory.types.js';
import type { Prisma } from '@prisma/client';

@Injectable()
export class InventoryCatalogService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  // ==========================================================================
  // Stores / Warehouses
  // ==========================================================================

  async createStore(tenantId: string, dto: CreateStoreDto, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.inventoryStore.findUnique({
        where: { tenantId_code: { tenantId, code: dto.code } },
      });
      if (existing) {
        throw new BadRequestException(`Store with code "${dto.code}" already exists.`);
      }

      const store = await tx.inventoryStore.create({
        data: {
          tenantId,
          code: dto.code,
          name: dto.name,
          location: dto.location,
          managerUserId: dto.managerUserId,
          isActive: true,
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'inventory.store.created',
        entityType: 'InventoryStore',
        entityId: store.id,
        details: { code: store.code, name: store.name },
      });

      return store;
    });
  }

  async updateStore(
    tenantId: string,
    id: string,
    dto: UpdateStoreDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const store = await tx.inventoryStore.findUnique({
        where: { tenantId_id: { tenantId, id } },
      });
      if (!store) {
        throw new NotFoundException('Inventory store not found');
      }

      const updated = await tx.inventoryStore.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          ...(dto.name ? { name: dto.name } : {}),
          ...(dto.location !== undefined ? { location: dto.location } : {}),
          ...(dto.managerUserId !== undefined ? { managerUserId: dto.managerUserId } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'inventory.store.updated',
        entityType: 'InventoryStore',
        entityId: id,
        details: dto as unknown as Record<string, unknown>,
      });

      return updated;
    });
  }

  async listStores(
    tenantId: string,
    query?: { q?: string | undefined; page?: number | undefined; limit?: number | undefined },
  ) {
    const page = Math.max(1, query?.page ?? 1);
    const limit = Math.min(100, Math.max(1, query?.limit ?? 50));
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.InventoryStoreWhereInput = { tenantId };
      if (query?.q?.trim()) {
        const search = query.q.trim();
        where.OR = [
          { code: { contains: search, mode: 'insensitive' } },
          { name: { contains: search, mode: 'insensitive' } },
          { location: { contains: search, mode: 'insensitive' } },
        ];
      }

      const [data, total] = await Promise.all([
        tx.inventoryStore.findMany({
          where,
          include: { _count: { select: { stocks: true } } },
          orderBy: { name: 'asc' },
          skip,
          take: limit,
        }),
        tx.inventoryStore.count({ where }),
      ]);

      return { data, total, page, limit };
    });
  }

  // ==========================================================================
  // Catalog Items & Low Stock Alerts
  // ==========================================================================

  async createItem(
    tenantId: string,
    dto: CreateInventoryItemDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.inventoryItem.findUnique({
        where: { tenantId_sku: { tenantId, sku: dto.sku } },
      });
      if (existing) {
        throw new BadRequestException(`Item with SKU "${dto.sku}" already exists.`);
      }

      const item = await tx.inventoryItem.create({
        data: {
          tenantId,
          sku: dto.sku,
          name: dto.name,
          nameBn: dto.nameBn,
          category: dto.category ?? 'OFFICE_SUPPLIES',
          unit: dto.unit,
          unitCostMinorUnits: dto.unitCostMinorUnits ? BigInt(dto.unitCostMinorUnits) : 0n,
          reorderThreshold: dto.reorderThreshold ?? 10,
          isActive: true,
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'inventory.item.created',
        entityType: 'InventoryItem',
        entityId: item.id,
        details: { sku: item.sku, name: item.name },
      });

      return item;
    });
  }

  async updateItem(
    tenantId: string,
    id: string,
    dto: UpdateInventoryItemDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const item = await tx.inventoryItem.findUnique({
        where: { tenantId_id: { tenantId, id } },
      });
      if (!item) {
        throw new NotFoundException('Inventory item not found');
      }

      const updated = await tx.inventoryItem.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          ...(dto.name ? { name: dto.name } : {}),
          ...(dto.nameBn !== undefined ? { nameBn: dto.nameBn } : {}),
          ...(dto.category ? { category: dto.category } : {}),
          ...(dto.unit ? { unit: dto.unit } : {}),
          ...(dto.unitCostMinorUnits !== undefined
            ? { unitCostMinorUnits: BigInt(dto.unitCostMinorUnits) }
            : {}),
          ...(dto.reorderThreshold !== undefined ? { reorderThreshold: dto.reorderThreshold } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'inventory.item.updated',
        entityType: 'InventoryItem',
        entityId: id,
        details: dto as unknown as Record<string, unknown>,
      });

      return updated;
    });
  }

  async listItems(
    tenantId: string,
    query?: {
      category?: InventoryItemCategory | undefined;
      q?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    },
  ) {
    const page = Math.max(1, query?.page ?? 1);
    const limit = Math.min(100, Math.max(1, query?.limit ?? 50));
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.InventoryItemWhereInput = { tenantId };
      if (query?.category) where.category = query.category;
      if (query?.q?.trim()) {
        const search = query.q.trim();
        where.OR = [
          { sku: { contains: search, mode: 'insensitive' } },
          { name: { contains: search, mode: 'insensitive' } },
          { nameBn: { contains: search, mode: 'insensitive' } },
        ];
      }

      const [data, total] = await Promise.all([
        tx.inventoryItem.findMany({
          where,
          include: {
            storeStocks: {
              include: { store: { select: { id: true, name: true, code: true } } },
            },
          },
          orderBy: { name: 'asc' },
          skip,
          take: limit,
        }),
        tx.inventoryItem.count({ where }),
      ]);

      return { data, total, page, limit };
    });
  }

  async checkLowStockAlerts(tenantId: string): Promise<LowStockAlertItem[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const items = await tx.inventoryItem.findMany({
        where: { tenantId, isActive: true },
        include: {
          storeStocks: {
            include: { store: true },
          },
        },
      });

      const alerts: LowStockAlertItem[] = [];

      for (const item of items) {
        const totalQty = item.storeStocks.reduce((sum, s) => sum + s.quantityOnHand, 0);

        if (totalQty <= item.reorderThreshold) {
          alerts.push({
            itemId: item.id,
            sku: item.sku,
            name: item.name,
            unit: item.unit,
            reorderThreshold: item.reorderThreshold,
            totalQuantityOnHand: totalQty,
            storesWithStock: item.storeStocks.map((s) => ({
              storeId: s.storeId,
              storeName: s.store.name,
              quantityOnHand: s.quantityOnHand,
            })),
          });
        }
      }

      return alerts;
    });
  }
}
