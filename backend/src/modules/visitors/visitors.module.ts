import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { VisitorsController } from './visitors.controller.js';
import { VisitorsService } from './services/visitors.service.js';
import { VisitorsPermissionGuard } from './guards/visitors-permission.guard.js';
import { VisitorsPublicServiceImpl } from './visitors.public-api.js';

@Module({
  imports: [DatabaseModule, AuditModule, SecurityModule],
  controllers: [VisitorsController],
  providers: [
    VisitorsService,
    VisitorsPermissionGuard,
    {
      provide: 'VisitorsPublicService',
      useClass: VisitorsPublicServiceImpl,
    },
    VisitorsPublicServiceImpl,
  ],
  exports: [VisitorsService, 'VisitorsPublicService', VisitorsPublicServiceImpl],
})
export class VisitorsModule {}
