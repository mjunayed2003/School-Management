import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { StudentsModule } from '../students/students.module.js';
import { WelfareCommonModule } from '../welfare-common/welfare-common.module.js';
import { HealthRecordsController } from './health-records.controller.js';
import { HealthRecordsService } from './services/health-records.service.js';
import { HealthPermissionGuard } from './guards/health-permission.guard.js';

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    SecurityModule,
    StudentsModule,
    WelfareCommonModule,
  ],
  controllers: [HealthRecordsController],
  providers: [HealthRecordsService, HealthPermissionGuard],
  exports: [HealthRecordsService],
})
export class HealthRecordsModule {}
