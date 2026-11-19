import { Module } from '@nestjs/common';
import { CoreModule } from '../../core/core.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { CanteenController } from './canteen.controller.js';
import { CanteenMenuService } from './services/canteen-menu.service.js';
import { CanteenWalletService } from './services/canteen-wallet.service.js';
import { CanteenPosService } from './services/canteen-pos.service.js';
import { CanteenRegisterService } from './services/canteen-register.service.js';
import { CanteenPublicServiceImpl } from './canteen.public-api.js';
import { CanteenPermissionGuard } from './guards/canteen-permission.guard.js';

@Module({
  imports: [CoreModule, AuditModule],
  controllers: [CanteenController],
  providers: [
    CanteenMenuService,
    CanteenWalletService,
    CanteenPosService,
    CanteenRegisterService,
    CanteenPermissionGuard,
    {
      provide: 'CanteenPublicService',
      useClass: CanteenPublicServiceImpl,
    },
    CanteenPublicServiceImpl,
  ],
  exports: [
    CanteenMenuService,
    CanteenWalletService,
    CanteenPosService,
    CanteenRegisterService,
    'CanteenPublicService',
    CanteenPublicServiceImpl,
  ],
})
export class CanteenModule {}
