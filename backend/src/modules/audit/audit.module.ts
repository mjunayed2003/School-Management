import { Module } from '@nestjs/common';
import { AuditModule as CoreAuditModule } from '../../core/audit/audit.module.js';
import { DatabaseModule } from '../../core/database/index.js';
import { TenancyModule } from '../../core/tenancy/tenancy.module.js';
import { AuditController } from './controllers/audit.controller.js';
import { AuditQueryService } from './services/audit-query.service.js';

@Module({
  imports: [DatabaseModule, CoreAuditModule, TenancyModule],
  controllers: [AuditController],
  providers: [AuditQueryService],
  exports: [AuditQueryService],
})
export class AuditLogsModule {}
