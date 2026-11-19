import { Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import { InventoryStockService } from './services/inventory-stock.service.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';

export interface InventoryPublicService {
  getItemStockOnHand(tenantId: string, itemId: string, storeId?: string): Promise<number>;

  consumeStock(
    tenantId: string,
    storeId: string,
    itemId: string,
    quantity: number,
    reason: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{ success: boolean; balanceAfter: number }>;
}

@Injectable()
export class InventoryPublicServiceImpl implements InventoryPublicService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(InventoryStockService)
    private readonly stockService: InventoryStockService,
  ) {}

  async getItemStockOnHand(tenantId: string, itemId: string, storeId?: string): Promise<number> {
    return this.tenantDb.run(tenantId, async (tx) => {
      if (storeId) {
        const stock = await tx.inventoryStoreStock.findUnique({
          where: { tenantId_storeId_itemId: { tenantId, storeId, itemId } },
        });
        return stock?.quantityOnHand ?? 0;
      }

      const total = await tx.inventoryStoreStock.aggregate({
        where: { tenantId, itemId },
        _sum: { quantityOnHand: true },
      });

      return total._sum.quantityOnHand ?? 0;
    });
  }

  async consumeStock(
    tenantId: string,
    storeId: string,
    itemId: string,
    quantity: number,
    reason: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{ success: boolean; balanceAfter: number }> {
    const res = await this.stockService.recordStockOut(
      tenantId,
      { storeId, itemId, quantity, reason },
      principal,
    );
    return {
      success: true,
      balanceAfter: res.stock.quantityOnHand,
    };
  }
}
