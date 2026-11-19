import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { ComplaintsController } from './complaints.controller.js';
import { ComplaintsService } from './services/complaints.service.js';
import { ComplaintsPermissionGuard } from './guards/complaints-permission.guard.js';
import { ComplaintsPublicServiceImpl } from './complaints.public-api.js';

@Module({
  imports: [DatabaseModule, AuditModule, SecurityModule],
  controllers: [ComplaintsController],
  providers: [
    ComplaintsService,
    ComplaintsPermissionGuard,
    {
      provide: 'ComplaintsPublicService',
      useClass: ComplaintsPublicServiceImpl,
    },
    ComplaintsPublicServiceImpl,
  ],
  exports: [ComplaintsService, 'ComplaintsPublicService', ComplaintsPublicServiceImpl],
})
export class ComplaintsModule {}
