import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  IssueToDepartmentDto,
  RecordStockInDto,
  RecordStockOutDto,
  StockAdjustmentDto,
} from '../dto/stock-transaction.dto.js';
import type { InventoryTransactionType, Prisma } from '@prisma/client';

@Injectable()
export class InventoryStockService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Records inward stock receipt and atomically increments store quantity.
   */
  async recordStockIn(tenantId: string, dto: RecordStockInDto, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      // Validate store and item
      const store = await tx.inventoryStore.findUnique({
        where: { tenantId_id: { tenantId, id: dto.storeId } },
      });
      if (!store) throw new NotFoundException('Store not found');

      const item = await tx.inventoryItem.findUnique({
        where: { tenantId_id: { tenantId, id: dto.itemId } },
      });
      if (!item) throw new NotFoundException('Item not found');

      // Atomic Upsert on store stock
      const stock = await tx.inventoryStoreStock.upsert({
        where: {
          tenantId_storeId_itemId: {
            tenantId,
            storeId: dto.storeId,
            itemId: dto.itemId,
          },
        },
        update: {
          quantityOnHand: { increment: dto.quantity },
        },
        create: {
          tenantId,
          storeId: dto.storeId,
          itemId: dto.itemId,
          quantityOnHand: dto.quantity,
        },
      });

      const txRecord = await tx.inventoryStockTransaction.create({
        data: {
          tenantId,
          storeId: dto.storeId,
          itemId: dto.itemId,
          type: 'STOCK_IN',
          quantity: dto.quantity,
          balanceAfter: stock.quantityOnHand,
          unitCostMinorUnits: dto.unitCostMinorUnits
            ? BigInt(dto.unitCostMinorUnits)
            : item.unitCostMinorUnits,
          reason: dto.reason,
          performedById: principal.userId,
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'inventory.stock.in',
        entityType: 'InventoryStockTransaction',
        entityId: txRecord.id,
        details: {
          storeId: dto.storeId,
          itemId: dto.itemId,
          quantity: dto.quantity,
          balanceAfter: stock.quantityOnHand,
        },
      });

      return { stock, transaction: txRecord };
    });
  }

  /**
   * Concurrency-safe atomic stock deduction.
   * Uses conditional decrement to strictly guarantee that stock never drops below 0.
   */
  async recordStockOut(
    tenantId: string,
    dto: RecordStockOutDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      // Atomic conditional decrement: matches ONLY if quantityOnHand >= requested quantity
      const updateResult = await tx.inventoryStoreStock.updateMany({
        where: {
          tenantId,
          storeId: dto.storeId,
          itemId: dto.itemId,
          quantityOnHand: { gte: dto.quantity },
        },
        data: {
          quantityOnHand: { decrement: dto.quantity },
        },
      });

      if (updateResult.count === 0) {
        throw new BadRequestException(
          'Insufficient stock on hand: cannot fulfill requested stock deduction.',
        );
      }

      // Read updated stock for balance snapshot
      const updatedStock = await tx.inventoryStoreStock.findUniqueOrThrow({
        where: {
          tenantId_storeId_itemId: {
            tenantId,
            storeId: dto.storeId,
            itemId: dto.itemId,
          },
        },
      });

      const txRecord = await tx.inventoryStockTransaction.create({
        data: {
          tenantId,
          storeId: dto.storeId,
          itemId: dto.itemId,
          type: 'STOCK_OUT',
          quantity: -dto.quantity,
          balanceAfter: updatedStock.quantityOnHand,
          reason: dto.reason,
          performedById: principal.userId,
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'inventory.stock.out',
        entityType: 'InventoryStockTransaction',
        entityId: txRecord.id,
        details: {
          storeId: dto.storeId,
          itemId: dto.itemId,
          quantityDeducted: dto.quantity,
          balanceAfter: updatedStock.quantityOnHand,
        },
      });

      return { stock: updatedStock, transaction: txRecord };
    });
  }

  /**
   * Issues stock to academic or administrative departments.
   * Concurrency-safe atomic deduction with department audit metadata.
   */
  async issueToDepartment(
    tenantId: string,
    dto: IssueToDepartmentDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const updateResult = await tx.inventoryStoreStock.updateMany({
        where: {
          tenantId,
          storeId: dto.storeId,
          itemId: dto.itemId,
          quantityOnHand: { gte: dto.quantity },
        },
        data: {
          quantityOnHand: { decrement: dto.quantity },
        },
      });

      if (updateResult.count === 0) {
        throw new BadRequestException(
          'Insufficient stock on hand: cannot fulfill department issuance.',
        );
      }

      const updatedStock = await tx.inventoryStoreStock.findUniqueOrThrow({
        where: {
          tenantId_storeId_itemId: {
            tenantId,
            storeId: dto.storeId,
            itemId: dto.itemId,
          },
        },
      });

      const txRecord = await tx.inventoryStockTransaction.create({
        data: {
          tenantId,
          storeId: dto.storeId,
          itemId: dto.itemId,
          type: 'ISSUE_DEPARTMENT',
          quantity: -dto.quantity,
          balanceAfter: updatedStock.quantityOnHand,
          departmentId: dto.departmentId,
          recipientName: dto.recipientName,
          reason: dto.reason,
          performedById: principal.userId,
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'inventory.stock.issued_to_department',
        entityType: 'InventoryStockTransaction',
        entityId: txRecord.id,
        details: {
          departmentId: dto.departmentId,
          recipientName: dto.recipientName,
          quantity: dto.quantity,
          balanceAfter: updatedStock.quantityOnHand,
        },
      });

      return { stock: updatedStock, transaction: txRecord };
    });
  }

  /**
   * Records audited stock adjustments (e.g. cycle counts, damage, reconciliation).
   * Requires supervisor approval permissions (inventory.approve).
   */
  async recordStockAdjustment(
    tenantId: string,
    dto: StockAdjustmentDto,
    principal: AuthenticatedPrincipal,
  ) {
    // Requires inventory.approve permission or top-level institutional admin role
    if (
      principal.role !== 'SUPER_ADMIN' &&
      principal.role !== 'OWNER' &&
      principal.role !== 'ADMIN' &&
      principal.role !== 'PRINCIPAL' &&
      principal.role !== 'HEADMASTER' &&
      !principal.permissions?.includes('inventory.approve') &&
      !principal.permissions?.includes('*')
    ) {
      throw new ForbiddenException(
        'Access denied: Stock adjustments require inventory approval privileges.',
      );
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      if (dto.quantityDelta < 0) {
        const requiredAbs = Math.abs(dto.quantityDelta);
        const updateResult = await tx.inventoryStoreStock.updateMany({
          where: {
            tenantId,
            storeId: dto.storeId,
            itemId: dto.itemId,
            quantityOnHand: { gte: requiredAbs },
          },
          data: {
            quantityOnHand: { decrement: requiredAbs },
          },
        });

        if (updateResult.count === 0) {
          throw new BadRequestException(
            'Cannot perform negative adjustment: would result in negative stock balance.',
          );
        }
      } else if (dto.quantityDelta > 0) {
        await tx.inventoryStoreStock.upsert({
          where: {
            tenantId_storeId_itemId: {
              tenantId,
              storeId: dto.storeId,
              itemId: dto.itemId,
            },
          },
          update: {
            quantityOnHand: { increment: dto.quantityDelta },
          },
          create: {
            tenantId,
            storeId: dto.storeId,
            itemId: dto.itemId,
            quantityOnHand: dto.quantityDelta,
          },
        });
      }

      const updatedStock = await tx.inventoryStoreStock.findUniqueOrThrow({
        where: {
          tenantId_storeId_itemId: {
            tenantId,
            storeId: dto.storeId,
            itemId: dto.itemId,
          },
        },
      });

      const txRecord = await tx.inventoryStockTransaction.create({
        data: {
          tenantId,
          storeId: dto.storeId,
          itemId: dto.itemId,
          type: 'ADJUSTMENT',
          quantity: dto.quantityDelta,
          balanceAfter: updatedStock.quantityOnHand,
          reason: dto.reason,
          requiresApproval: true,
          approvedById: principal.userId,
          approvedAt: new Date(),
          performedById: principal.userId,
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'inventory.stock.adjustment',
        entityType: 'InventoryStockTransaction',
        entityId: txRecord.id,
        details: {
          delta: dto.quantityDelta,
          balanceAfter: updatedStock.quantityOnHand,
          reason: dto.reason,
        },
      });

      return { stock: updatedStock, transaction: txRecord };
    });
  }

  async listTransactions(
    tenantId: string,
    filter?: {
      storeId?: string | undefined;
      itemId?: string | undefined;
      type?: InventoryTransactionType | undefined;
      q?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    },
  ) {
    const page = Math.max(1, filter?.page ?? 1);
    const limit = Math.min(100, Math.max(1, filter?.limit ?? 50));
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.InventoryStockTransactionWhereInput = {
        tenantId,
        ...(filter?.storeId ? { storeId: filter.storeId } : {}),
        ...(filter?.itemId ? { itemId: filter.itemId } : {}),
        ...(filter?.type ? { type: filter.type } : {}),
      };

      if (filter?.q?.trim()) {
        const search = filter.q.trim();
        where.OR = [
          { reason: { contains: search, mode: 'insensitive' } },
          { recipientName: { contains: search, mode: 'insensitive' } },
          { item: { name: { contains: search, mode: 'insensitive' } } },
          { item: { sku: { contains: search, mode: 'insensitive' } } },
          { store: { name: { contains: search, mode: 'insensitive' } } },
        ];
      }

      const [data, total] = await Promise.all([
        tx.inventoryStockTransaction.findMany({
          where,
          include: {
            store: { select: { id: true, name: true, code: true } },
            item: { select: { id: true, name: true, sku: true, unit: true } },
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        tx.inventoryStockTransaction.count({ where }),
      ]);

      return { data, total, page, limit };
    });
  }
}
