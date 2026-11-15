import { Module } from '@nestjs/common';
import { CoreModule } from '../../core/core.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { FeeStructureController } from './fee-structure.controller.js';
import { FeeStructurePublicApi } from './fee-structure.public-api.js';
import { FeePermissionGuard } from './guards/fee-permission.guard.js';
import { FeeCalculationService } from './services/fee-calculation.service.js';
import { FeeStructureService } from './services/fee-structure.service.js';

@Module({
  imports: [CoreModule, AuthModule],
  controllers: [FeeStructureController],
  providers: [
    FeeStructureService,
    FeeCalculationService,
    FeeStructurePublicApi,
    FeePermissionGuard,
  ],
  exports: [FeeStructurePublicApi, FeeStructureService, FeeCalculationService],
})
export class FeeStructureModule {}
