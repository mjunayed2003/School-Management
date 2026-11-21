import { Module } from '@nestjs/common';
import { CoreModule } from '../../core/core.module.js';
import { AccountingModule } from '../accounting/accounting.module.js';
import { InventoryModule } from '../inventory/inventory.module.js';
import { TimetableModule } from '../timetable/timetable.module.js';
import { AssetCategoryService } from './services/asset-category.service.js';
import { AssetRegistryService } from './services/asset-registry.service.js';
import { AssetAssignmentService } from './services/asset-assignment.service.js';
import { AssetVerificationService } from './services/asset-verification.service.js';
import { AssetDepreciationService } from './services/asset-depreciation.service.js';
import { AssetDisposalService } from './services/asset-disposal.service.js';
import { AssetMaintenanceService } from './services/asset-maintenance.service.js';
import { FacilityBookingService } from './services/facility-booking.service.js';
import { AssetsPublicService } from './assets.public-api.js';
import { AssetsController } from './assets.controller.js';
import { AssetsPermissionGuard } from './guards/assets-permission.guard.js';

@Module({
  imports: [CoreModule, AccountingModule, InventoryModule, TimetableModule],
  controllers: [AssetsController],
  providers: [
    AssetCategoryService,
    AssetRegistryService,
    AssetAssignmentService,
    AssetVerificationService,
    AssetDepreciationService,
    AssetDisposalService,
    AssetMaintenanceService,
    FacilityBookingService,
    AssetsPublicService,
    AssetsPermissionGuard,
  ],
  exports: [AssetsPublicService],
})
export class AssetsModule {}
