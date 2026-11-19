import { Module } from '@nestjs/common';
import { CoreModule } from '../../core/core.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { InventoryController } from './inventory.controller.js';
import { InventoryCatalogService } from './services/inventory-catalog.service.js';
import { InventorySupplierService } from './services/inventory-supplier.service.js';
import { InventoryPurchaseService } from './services/inventory-purchase.service.js';
import { InventoryStockService } from './services/inventory-stock.service.js';
import { InventoryPublicServiceImpl } from './inventory.public-api.js';
import { InventoryPermissionGuard } from './guards/inventory-permission.guard.js';

@Module({
  imports: [CoreModule, AuditModule],
  controllers: [InventoryController],
  providers: [
    InventoryCatalogService,
    InventorySupplierService,
    InventoryPurchaseService,
    InventoryStockService,
    InventoryPermissionGuard,
    {
      provide: 'InventoryPublicService',
      useClass: InventoryPublicServiceImpl,
    },
    InventoryPublicServiceImpl,
  ],
  exports: [
    InventoryCatalogService,
    InventorySupplierService,
    InventoryPurchaseService,
    InventoryStockService,
    'InventoryPublicService',
    InventoryPublicServiceImpl,
  ],
})
export class InventoryModule {}
